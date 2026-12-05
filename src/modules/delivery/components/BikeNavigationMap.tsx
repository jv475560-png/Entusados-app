import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Bike, Volume2, VolumeX } from 'lucide-react'
import type { GeoPosition, Order } from '@/shared/types'
import { distanceKm } from '@/shared/lib/geocoding'
import { formatNumber } from '@/shared/lib/format'

const VALHALLA_URL = 'https://valhalla1.openstreetmap.de/route'
const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const BIKE_SPEED_KMH = 15

interface ValhallaManeuver {
  instruction: string
  verbal_pre_transition_instruction?: string
  begin_shape_index: number
  end_shape_index: number
}

interface ValhallaResponse {
  trip?: {
    summary?: { length?: number; time?: number }
    legs?: Array<{ shape?: string; maneuvers?: ValhallaManeuver[] }>
  }
  error?: string
}

interface BikeRoute {
  coordinates: Array<[number, number]>
  maneuvers: ValhallaManeuver[]
}

function decodeShape(encoded: string): Array<[number, number]> {
  const coordinates: Array<[number, number]> = []
  let index = 0
  let lat = 0
  let lng = 0

  while (index < encoded.length) {
    let shift = 0
    let result = 0
    let byte: number

    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20)

    lat += result & 1 ? ~(result >> 1) : result >> 1
    shift = 0
    result = 0

    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20)

    lng += result & 1 ? ~(result >> 1) : result >> 1
    coordinates.push([lat / 1e6, lng / 1e6])
  }

  return coordinates
}

async function fetchBikeRoute(
  origin: GeoPosition,
  destination: { lat: number; lng: number },
  signal: AbortSignal,
): Promise<BikeRoute> {
  const response = await fetch(VALHALLA_URL, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      locations: [
        { lat: origin.lat, lon: origin.lng },
        { lat: destination.lat, lon: destination.lng },
      ],
      costing: 'bicycle',
      directions_options: {
        units: 'kilometers',
        language: 'es-ES',
      },
    }),
  })

  if (!response.ok) throw new Error('No se pudo calcular la ruta en bicicleta.')

  const data = (await response.json()) as ValhallaResponse
  const leg = data.trip?.legs?.[0]
  if (!leg?.shape || !leg.maneuvers?.length) {
    throw new Error(data.error ?? 'La ruta no tiene trazado disponible.')
  }

  return {
    coordinates: decodeShape(leg.shape),
    maneuvers: leg.maneuvers,
  }
}

function nearestRouteIndex(coordinates: Array<[number, number]>, position: GeoPosition): number {
  let nearest = 0
  let nearestDistance = Number.POSITIVE_INFINITY

  for (let index = 0; index < coordinates.length; index += 1) {
    const dLat = coordinates[index][0] - position.lat
    const dLng = coordinates[index][1] - position.lng
    const distance = dLat * dLat + dLng * dLng
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearest = index
    }
  }

  return nearest
}

function maneuverIndexAt(maneuvers: ValhallaManeuver[], routeIndex: number): number {
  const found = maneuvers.findIndex(
    (maneuver) =>
      routeIndex >= maneuver.begin_shape_index && routeIndex <= maneuver.end_shape_index,
  )
  return found >= 0 ? found : maneuvers.length - 1
}

function remainingKm(coordinates: Array<[number, number]>, fromIndex: number): number {
  let total = 0
  for (let index = fromIndex; index < coordinates.length - 1; index += 1) {
    total += distanceKm(
      { lat: coordinates[index][0], lng: coordinates[index][1] },
      { lat: coordinates[index + 1][0], lng: coordinates[index + 1][1] },
    )
  }
  return total
}

function bicycleIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    html: '<div style="width:20px;height:20px;border-radius:9999px;background:#f97316;border:3px solid #fff;box-shadow:0 0 0 6px rgba(249,115,22,.28)"></div>',
  })
}

function destinationIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: '<div style="width:18px;height:18px;border-radius:9999px;background:#10b981;border:3px solid #fff;box-shadow:0 0 0 6px rgba(16,185,129,.25)"></div>',
  })
}

export function BikeNavigationMap({
  order,
  position,
  navigating = false,
  className = '',
}: {
  order: Order
  position: GeoPosition | null
  navigating?: boolean
  className?: string
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const routeLineRef = useRef<L.Polyline | null>(null)
  const routeCasingRef = useRef<L.Polyline | null>(null)
  const courierRef = useRef<L.Marker | null>(null)
  const destinationRef = useRef<L.Marker | null>(null)
  const routeRef = useRef<BikeRoute | null>(null)
  const lastSpokenRef = useRef(-1)

  const [route, setRoute] = useState<BikeRoute | null>(null)
  const [instruction, setInstruction] = useState('Calculando ruta en bicicleta…')
  const [remaining, setRemaining] = useState<number | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')

  const destination =
    order.delivery_lat != null && order.delivery_lng != null
      ? { lat: order.delivery_lat, lng: order.delivery_lng }
      : null

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const initialCenter: [number, number] = destination
      ? [destination.lat, destination.lng]
      : [4.5838, -74.1575]
    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: true,
    }).setView(initialCenter, 15)

    L.tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map)

    L.control.zoom({ position: 'bottomright' }).addTo(map)
    mapRef.current = map

    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(containerRef.current)
    window.setTimeout(() => map.invalidateSize(), 80)

    return () => {
      observer.disconnect()
      map.remove()
      mapRef.current = null
      routeLineRef.current = null
      routeCasingRef.current = null
      courierRef.current = null
      destinationRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !destination) return

    if (!destinationRef.current) {
      destinationRef.current = L.marker([destination.lat, destination.lng], {
        icon: destinationIcon(),
      }).addTo(map)
    } else {
      destinationRef.current.setLatLng([destination.lat, destination.lng])
    }

    if (!route) map.setView([destination.lat, destination.lng], 15)
  }, [destination?.lat, destination?.lng, route])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !position) return

    if (!courierRef.current) {
      courierRef.current = L.marker([position.lat, position.lng], {
        icon: bicycleIcon(),
        zIndexOffset: 500,
      }).addTo(map)
    } else {
      courierRef.current.setLatLng([position.lat, position.lng])
    }

    if (navigating) {
      map.setView([position.lat, position.lng], 17, { animate: true })
    }
  }, [position, navigating])

  useEffect(() => {
    const hasOrigin = position?.lat != null && position?.lng != null
    if (!destination || !hasOrigin) {
      setStatus('idle')
      return
    }

    const controller = new AbortController()
    setStatus('loading')
    setInstruction('Calculando ruta en bicicleta…')
    setRemaining(null)
    lastSpokenRef.current = -1

    void fetchBikeRoute(position, destination, controller.signal)
      .then((result) => {
        routeRef.current = result
        setRoute(result)
        setStatus('ready')
        setInstruction(result.maneuvers[0]?.instruction ?? 'Sigue la ruta en el mapa.')
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setStatus('error')
        setInstruction(
          error instanceof Error ? error.message : 'No se pudo calcular la ruta.',
        )
      })

    return () => controller.abort()
  }, [destination?.lat, destination?.lng, position?.lat != null, position?.lng != null])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !route) return

    routeCasingRef.current?.remove()
    routeLineRef.current?.remove()

    const latLngs = route.coordinates.map(
      ([lat, lng]) => [lat, lng] as [number, number],
    )
    routeCasingRef.current = L.polyline(latLngs, {
      color: '#0f172a',
      weight: 10,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(map)
    routeLineRef.current = L.polyline(latLngs, {
      color: '#f97316',
      weight: 6,
      opacity: 1,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(map)

    if (!navigating) {
      map.fitBounds(routeLineRef.current.getBounds(), { padding: [28, 56] })
    }
  }, [route, navigating])

  useEffect(() => {
    if (!route || !position) return

    const nearest = nearestRouteIndex(route.coordinates, position)
    const stepIndex = maneuverIndexAt(route.maneuvers, nearest)
    const maneuver = route.maneuvers[stepIndex]
    const remainingDistance = remainingKm(route.coordinates, nearest)
    setRemaining(remainingDistance)

    if (remainingDistance < 0.03) {
      setInstruction('Llegaste a tu destino.')
    } else if (maneuver?.instruction) {
      setInstruction(maneuver.instruction)
    }

    if (
      navigating &&
      soundEnabled &&
      stepIndex !== lastSpokenRef.current &&
      'speechSynthesis' in window
    ) {
      lastSpokenRef.current = stepIndex
      const utterance = new SpeechSynthesisUtterance(
        remainingDistance < 0.03
          ? 'Llegaste a tu destino.'
          : maneuver?.verbal_pre_transition_instruction ?? maneuver?.instruction ?? '',
      )
      utterance.lang = 'es-CO'
      utterance.rate = 0.95
      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(utterance)
    }
  }, [route, position, navigating, soundEnabled])

  useEffect(
    () => () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    },
    [],
  )

  const eta = remaining != null ? Math.max(1, Math.round((remaining / BIKE_SPEED_KMH) * 60)) : null

  return (
    <div className={`relative h-full w-full overflow-hidden bg-ink-950 ${className}`}>
      <div ref={containerRef} className="absolute inset-0 z-0" />

      <div className="pointer-events-none absolute inset-x-3 top-3 z-[1000]">
        <div className="pointer-events-auto rounded-2xl border border-white/10 bg-ink-950/90 px-3 py-2.5 text-white shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-300">
              <Bike className="h-3.5 w-3.5" />
              {navigating ? 'Navegación en bicicleta' : 'Ruta en bicicleta'}
            </p>
            {navigating && (
              <button
                onClick={() => setSoundEnabled((value) => !value)}
                className="rounded-lg p-1 text-white/50 hover:bg-white/10 hover:text-white"
                aria-label={soundEnabled ? 'Silenciar indicaciones' : 'Activar voz'}
              >
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
            )}
          </div>
          <p className="mt-1 text-sm font-bold leading-snug">
            {!destination
              ? 'Este pedido no tiene coordenadas para navegar.'
              : status === 'loading'
                ? 'Calculando ruta en bicicleta…'
                : position
                  ? instruction
                  : 'Activa el GPS para iniciar la navegación.'}
          </p>
          {remaining != null && (
            <p className="mt-0.5 text-[11px] text-white/50">
              {formatNumber(remaining, 1)} km restantes
              {eta != null ? ` · ${eta} min en bici` : ''}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

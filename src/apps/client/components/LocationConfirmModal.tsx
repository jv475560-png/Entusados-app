import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed, MapPin } from 'lucide-react'
import type { GeoPosition } from '@/shared/types'
import { Button } from '@/shared/ui/Button'
import { Modal } from '@/shared/ui/Modal'

function locationIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    html: '<div style="width:20px;height:20px;border-radius:9999px;background:#f97316;border:3px solid #fff;box-shadow:0 0 0 6px rgba(249,115,22,.25)"></div>',
  })
}

export function LocationConfirmModal({
  open,
  position,
  address,
  loading,
  onRefresh,
  onClose,
  onConfirm,
}: {
  open: boolean
  position: GeoPosition | null
  address: string
  loading: boolean
  onRefresh: () => void
  onClose: () => void
  onConfirm: () => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const accuracyRef = useRef<L.Circle | null>(null)

  useEffect(() => {
    if (!open || !containerRef.current) return

    const initial: [number, number] = position
      ? [position.lat, position.lng]
      : [4.5838, -74.1575]
    const map = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: true,
    }).setView(initial, position ? 17 : 14)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map)

    mapRef.current = map
    const timer = window.setTimeout(() => map.invalidateSize(), 80)

    return () => {
      window.clearTimeout(timer)
      map.remove()
      mapRef.current = null
      markerRef.current = null
      accuracyRef.current = null
    }
  }, [open])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !position) return

    const latLng: [number, number] = [position.lat, position.lng]

    if (!markerRef.current) {
      markerRef.current = L.marker(latLng, { icon: locationIcon() }).addTo(map)
    } else {
      markerRef.current.setLatLng(latLng)
    }

    if (position.accuracy) {
      if (!accuracyRef.current) {
        accuracyRef.current = L.circle(latLng, {
          radius: Math.min(position.accuracy, 150),
          color: '#f97316',
          fillColor: '#f97316',
          fillOpacity: 0.12,
          weight: 1,
        }).addTo(map)
      } else {
        accuracyRef.current.setLatLng(latLng)
        accuracyRef.current.setRadius(Math.min(position.accuracy, 150))
      }
    }

    map.setView(latLng, 17)
  }, [position])

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Confirmar ubicación"
      description="Revisa el punto en el mapa antes de confirmar."
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" loading={loading} onClick={onRefresh}>
            <LocateFixed className="h-4 w-4" />
            Actualizar GPS
          </Button>
          <Button onClick={onConfirm} disabled={!position}>
            <MapPin className="h-4 w-4" />
            Confirmar ubicación
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="overflow-hidden rounded-2xl border border-ink-200 bg-ink-100">
          <div ref={containerRef} className="h-[45vh] min-h-[240px] w-full" />
        </div>
        <div className="rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-600">
          <p className="font-semibold text-ink-800">
            {position ? 'Ubicación actual' : 'Obteniendo ubicación…'}
          </p>
          <p className="mt-0.5">
            {address ||
              (position
                ? `${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}`
                : 'Activa el GPS de tu teléfono para ubicar el punto de entrega.')}
          </p>
        </div>
      </div>
    </Modal>
  )
}

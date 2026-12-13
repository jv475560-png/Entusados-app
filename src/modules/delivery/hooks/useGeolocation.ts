import { useCallback, useEffect, useRef, useState } from 'react'
import { Capacitor, registerPlugin } from '@capacitor/core'
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation'
import type { GeoPosition, ReverseGeocodeResult } from '@/shared/types'
import { reverseGeocode } from '@/shared/lib/geocoding'

const BackgroundGeolocation =
  registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation')

interface UseGeolocationOptions {
  auto?: boolean
  watch?: boolean
}

const ERROR_MESSAGES: Record<number, string> = {
  1: 'Permiso de ubicación denegado. Puedes escribir tu dirección manualmente.',
  2: 'No pudimos obtener tu ubicación. Verifica tu GPS.',
  3: 'La ubicación tardó demasiado. Intenta de nuevo.',
}

export function useGeolocation({ auto = true, watch = false }: UseGeolocationOptions = {}) {
  const [position, setPosition] = useState<GeoPosition | null>(null)
  const [address, setAddress] = useState<ReverseGeocodeResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const mountedRef = useRef(true)
  const autoStartedRef = useRef(false)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      abortRef.current?.abort()
    }
  }, [])

  const detect = useCallback(async () => {
    if (!('geolocation' in navigator)) {
      setError('Este dispositivo no soporta geolocalización.')
      return null
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setError('La ubicación requiere HTTPS.')
      return null
    }

    try {
      const permission = await navigator.permissions.query({ name: 'geolocation' })
      if (permission.state === 'denied') {
        setError('Permiso de ubicación denegado.')
        return null
      }
    } catch {
      // Permissions API no disponible; seguimos con getCurrentPosition.
    }

    setLoading(true)
    setError(null)

    try {
      const geo = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 30000,
        })
      })

      const nextPosition: GeoPosition = {
        lat: geo.coords.latitude,
        lng: geo.coords.longitude,
        accuracy: geo.coords.accuracy,
        timestamp: geo.timestamp,
      }

      if (!mountedRef.current) return null
      setPosition(nextPosition)

      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      try {
        const result = await reverseGeocode(nextPosition.lat, nextPosition.lng, controller.signal)
        if (mountedRef.current) setAddress(result)
      } catch {
        if (mountedRef.current) {
          setAddress({
            address: `${nextPosition.lat.toFixed(5)}, ${nextPosition.lng.toFixed(5)}`,
            city: 'Bogotá',
            neighborhood: '',
          })
          setError('Ubicación capturada, pero no pudimos traducirla a una dirección.')
        }
      }

      return nextPosition
    } catch (err) {
      const geoError = err as GeolocationPositionError
      if (mountedRef.current) {
        setError(ERROR_MESSAGES[geoError?.code ?? 0] ?? 'No pudimos obtener tu ubicación.')
      }
      return null
    } finally {
      if (mountedRef.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (auto && !autoStartedRef.current) {
      autoStartedRef.current = true
      void detect()
    }
  }, [auto, detect])

  useEffect(() => {
    if (!watch) return

    if (Capacitor.isNativePlatform()) {
      let watcherId: string | null = null
      let cancelled = false

      void BackgroundGeolocation.addWatcher(
        {
          backgroundMessage: 'Compartiendo tu ubicación con ENTUSADOS',
          backgroundTitle: 'ENTUSADOS Domiciliario',
          requestPermissions: true,
          stale: false,
          distanceFilter: 10,
        },
        (location, error) => {
          if (!mountedRef.current) return
          if (error) {
            setError(error.message || 'No pudimos seguir tu ubicación.')
            return
          }
          if (!location) return
          setError(null)
          setPosition({
            lat: location.latitude,
            lng: location.longitude,
            accuracy: location.accuracy,
            timestamp: location.time ?? Date.now(),
          })
        },
      )
        .then((id) => {
          if (cancelled) void BackgroundGeolocation.removeWatcher({ id })
          else watcherId = id
        })
        .catch((error: unknown) => {
          if (mountedRef.current) {
            setError(
              error instanceof Error
                ? error.message
                : 'No pudimos activar el GPS en segundo plano.',
            )
          }
        })

      return () => {
        cancelled = true
        if (watcherId) void BackgroundGeolocation.removeWatcher({ id: watcherId })
      }
    }

    if (!('geolocation' in navigator)) return

    const watchId = navigator.geolocation.watchPosition(
      (geo) => {
        if (!mountedRef.current) return
        setPosition({
          lat: geo.coords.latitude,
          lng: geo.coords.longitude,
          accuracy: geo.coords.accuracy,
          timestamp: geo.timestamp,
        })
      },
      (err) => {
        if (mountedRef.current) {
          setError(ERROR_MESSAGES[err.code] ?? 'No pudimos seguir tu ubicación.')
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 20000,
      },
    )

    return () => navigator.geolocation.clearWatch(watchId)
  }, [watch])

  const clear = useCallback(() => {
    setPosition(null)
    setAddress(null)
    setError(null)
  }, [])

  return {
    position,
    address: address?.address ?? '',
    city: address?.city ?? 'Bogotá',
    neighborhood: address?.neighborhood ?? '',
    loading,
    geocoding: loading,
    error,
    detect,
    clear,
  }
}

import { Capacitor } from '@capacitor/core'
import { PushNotifications } from '@capacitor/push-notifications'
import { isSupabaseEnabled, supabase } from '@/shared/services/supabase'
import { useAuthStore } from '@/shared/services/auth'

const TOKEN_KEY = 'entusados-push-token'
let initialized = false

async function saveToken(token: string) {
  if (!token) return
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
    // almacenamiento no disponible
  }

  const userId = useAuthStore.getState().userId
  if (!userId || !isSupabaseEnabled || !supabase) return

  try {
    await supabase.from('push_tokens').upsert(
      {
        user_id: userId,
        token,
        platform: Capacitor.getPlatform(),
      },
      { onConflict: 'user_id,token' },
    )
  } catch {
    // La tabla puede no existir hasta aplicar la migración.
  }
}

export async function saveStoredPushToken() {
  if (!Capacitor.isNativePlatform()) return
  try {
    const token = localStorage.getItem(TOKEN_KEY)
    if (token) await saveToken(token)
  } catch {
    // sin almacenamiento
  }
}

export async function setupPushNotifications() {
  if (!Capacitor.isNativePlatform() || initialized) return
  initialized = true

  try {
    const permission = await PushNotifications.requestPermissions()
    if (permission.receive !== 'granted') return

    await PushNotifications.register()

    await PushNotifications.addListener('registration', (token) => {
      void saveToken(token.value)
    })

    await PushNotifications.addListener('pushNotificationReceived', (notification) => {
      window.dispatchEvent(
        new CustomEvent('entusados:push', { detail: notification }),
      )
    })
  } catch {
    // Firebase aún no está configurado o el usuario negó permisos.
  }
}

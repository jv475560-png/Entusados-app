import { useEffect } from 'react'
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { setupPushNotifications, saveStoredPushToken } from './push'
import { useAuthStore } from '@/shared/services/auth'

export function NativeBootstrap() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return

    void setupPushNotifications()

    const backListener = App.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) window.history.back()
      else void App.exitApp()
    })

    const unsubscribeAuth = useAuthStore.subscribe(() => {
      void saveStoredPushToken()
    })

    return () => {
      void backListener.then((listener) => listener.remove())
      unsubscribeAuth()
    }
  }, [])

  return null
}

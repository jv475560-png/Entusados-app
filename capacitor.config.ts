import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.entusados.staff',
  appName: 'ENTUSADOS Staff',
  webDir: 'dist',
  backgroundColor: '#020617',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    useLegacyBridge: true,
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
}

export default config

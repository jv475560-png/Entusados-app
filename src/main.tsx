import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { AppRouter } from './router'
import { AuthSessionSync } from './shared/components/AuthSessionSync'
import { NativeBootstrap } from './shared/native/NativeBootstrap'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthSessionSync>
      <NativeBootstrap />
      <AppRouter />
    </AuthSessionSync>
  </StrictMode>,
)

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { AppRouter } from './router'
import { AuthSessionSync } from './shared/components/AuthSessionSync'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthSessionSync>
      <AppRouter />
    </AuthSessionSync>
  </StrictMode>,
)

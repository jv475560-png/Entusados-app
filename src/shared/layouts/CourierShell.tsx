import { Link, Outlet } from 'react-router-dom'
import { Truck } from 'lucide-react'
import { Logo } from '@/shared/ui/Brand'
import { Badge } from '@/shared/ui/Badge'
import { useAuthStore } from '@/shared/services/auth'
import { AccountMenu } from './AccountMenu'

export function CourierShell() {
  const fullName = useAuthStore((state) => state.fullName)

  return (
    <div className="min-h-dvh bg-ink-950 text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-ink-950/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/domicilios" className="shrink-0">
              <Logo className="h-9 w-auto" />
            </Link>
            <span className="hidden truncate text-xs font-semibold text-white/50 sm:inline">
              {fullName}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="success">
              <Truck className="h-3 w-3" />
              Domiciliario
            </Badge>
            <AccountMenu compact />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}

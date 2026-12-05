import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChefHat, LayoutDashboard, UtensilsCrossed } from 'lucide-react'
import { Logo } from '@/shared/ui/Brand'
import { cn } from '@/shared/lib/format'
import { AccountMenu } from './AccountMenu'

const MAIN_NAV = [
  { to: '/admin', label: 'Admin', icon: LayoutDashboard, end: true },
  { to: '/admin/kds', label: 'Cocina', icon: ChefHat },
  { to: '/admin/mesa', label: 'Orden', icon: UtensilsCrossed },
]

const OPERATION_PATHS = ['/admin/pos', '/admin/kds', '/admin/mesa']

export function AdminLayout() {
  const location = useLocation()
  const isOperation = OPERATION_PATHS.some((path) => location.pathname.startsWith(path))

  return (
    <div className="admin-dark min-h-dvh bg-ink-950 text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-ink-950/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <NavLink to="/admin" className="shrink-0">
              <Logo className="h-9 w-auto" />
            </NavLink>
            <nav className="no-scrollbar flex items-center gap-1 overflow-x-auto">
              {MAIN_NAV.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition',
                      isActive
                        ? 'bg-brand-500 text-ink-950'
                        : 'text-white/60 hover:bg-white/10 hover:text-white',
                    )
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
          <AccountMenu compact />
        </div>
      </header>

      <main className={isOperation ? 'flex-1' : 'mx-auto w-full max-w-7xl px-4 py-6 sm:px-6'}>
        <Outlet />
      </main>
    </div>
  )
}

import { Link, NavLink, Outlet } from 'react-router-dom'
import { Logo } from '@/shared/ui/Brand'
import { homeForRole, useAuthStore } from '@/shared/services/auth'
import type { UserRole } from '@/shared/types'
import { AccountMenu } from './AccountMenu'
import { cn } from '@/shared/lib/format'

interface PanelLink {
  to: string
  label: string
}

function linksForRole(role: UserRole): PanelLink[] {
  if (role === 'admin') {
    return [
      { to: '/admin', label: 'Admin' },
      { to: '/admin/kds', label: 'Cocina' },
      { to: '/admin/mesa', label: 'Orden' },
    ]
  }

  if (role === 'courier') return [{ to: '/domicilios', label: 'Mis domicilios' }]
  if (role === 'waiter') return [{ to: '/admin/mesa', label: 'Orden' }]
  if (role === 'kitchen') return [{ to: '/admin/kds', label: 'Cocina' }]
  if (role === 'cashier') return [{ to: '/admin/pos', label: 'POS' }]
  return []
}

export function StaffShell({ dark = false }: { dark?: boolean }) {
  const role = useAuthStore((state) => state.role)
  const links = linksForRole(role)

  return (
    <div className={dark ? 'min-h-dvh bg-ink-950 text-white' : 'min-h-dvh bg-ink-100'}>
      <header
        className={
          dark
            ? 'border-b border-white/10 bg-ink-950/90 backdrop-blur'
            : 'border-b border-ink-200 bg-white'
        }
      >
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-3 sm:px-5">
          <div className="flex items-center gap-3">
            <Link to={homeForRole(role)}>
              <Logo className="h-8 w-auto" />
            </Link>
            <nav className="no-scrollbar flex items-center gap-1 overflow-x-auto text-xs font-semibold">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/admin'}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-2.5 py-1.5',
                      isActive
                        ? dark
                          ? 'bg-brand-500 text-ink-950'
                          : 'bg-ink-900 text-white'
                        : dark
                          ? 'text-white/70 hover:bg-white/10 hover:text-white'
                          : 'text-ink-500 hover:bg-ink-100',
                    )
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <AccountMenu compact />
        </div>
      </header>
      <Outlet />
    </div>
  )
}

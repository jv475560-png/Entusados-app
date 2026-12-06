import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseEnabled, supabase } from '@/shared/services/supabase'
import { useAuthStore } from '@/shared/services/auth'
import type { UserRole } from '@/shared/types'

export function AuthSessionSync({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!isSupabaseEnabled)

  useEffect(() => {
    if (!isSupabaseEnabled || !supabase) return

    let cancelled = false

    const applySession = async (session: Session | null) => {
      if (!session?.user) {
        useAuthStore.getState().resetSession()
        return
      }

      const { data: profile } = await supabase!
        .from('profiles')
        .select('role, full_name')
        .eq('id', session.user.id)
        .maybeSingle()

      if (cancelled) return

      if (!profile) {
        useAuthStore.getState().resetSession()
        return
      }

      useAuthStore.getState().hydrateSession({
        userId: session.user.id,
        role: (profile as { role: UserRole }).role,
        fullName: (profile as { full_name: string }).full_name,
      })
    }

    void supabase.auth
      .getSession()
      .then(({ data }) => applySession(data.session))
      .finally(() => {
        if (!cancelled) setReady(true)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void applySession(session)
    })

    return () => {
      cancelled = true
      subscription.unsubscribe()
    }
  }, [])

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink-950 text-white">
        <Loader2 className="h-6 w-6 animate-spin text-brand-400" />
      </div>
    )
  }

  return <>{children}</>
}

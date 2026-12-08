import type { Session } from '@supabase/supabase-js'
import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'

interface AuthState {
  session: Session | null
  loading: boolean
  /** True after the user arrives from a password-reset email link. */
  recovering: boolean
}

const AuthContext = createContext<AuthState>({ session: null, loading: true, recovering: false })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true, recovering: false })

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) =>
      setState((s) => ({ ...s, session: data.session, loading: false })),
    )
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setState((s) => ({
        session,
        loading: false,
        // USER_UPDATED is the new password being saved: recovery is over, go back to the app.
        recovering:
          event === 'PASSWORD_RECOVERY' ? true : event === 'SIGNED_OUT' || event === 'USER_UPDATED' ? false : s.recovering,
      }))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return <AuthContext value={state}>{children}</AuthContext>
}

export function useAuth() {
  return use(AuthContext)
}

import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'

type State = { status: 'loading' } | { status: 'out' } | { status: 'in'; session: Session; profile: Profile }

export function useAuth() {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let alive = true
    const load = async (session: Session | null) => {
      if (!session) { if (alive) setState({ status: 'out' }); return }
      const { data } = await supabase.from('profiles').select('id,name,email,role,phone,reminders').eq('id', session.user.id).single()
      if (!alive) return
      if (data) setState({ status: 'in', session, profile: data as Profile })
      else setState({ status: 'out' })
    }
    supabase.auth.getSession().then(({ data }) => load(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        // fora do callback para não travar o cliente de auth
        setTimeout(() => load(session), 0)
      }
    })
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [])

  const setProfile = (p: Profile) => setState((s) => (s.status === 'in' ? { ...s, profile: p } : s))
  return { state, setProfile }
}

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { demo } from '@backend-demo'

/** Faixa da prévia: alterna entre a visão do cliente e a do barbeiro. */
export function DemoBar() {
  const [role, setRole] = useState(demo.role())
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange(() => setTimeout(() => setRole(demo.role()), 0))
    return () => data.subscription.unsubscribe()
  }, [])
  return (
    <div className="demobar glass" role="group" aria-label="Prévia">
      <span className="demobar__label">Prévia</span>
      <button className={role === 'client' ? 'is-on' : ''} onClick={demo.asClient}>Cliente</button>
      <button className={role === 'barber' ? 'is-on' : ''} onClick={demo.asBarber}>Barbeiro</button>
    </div>
  )
}

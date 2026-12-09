import { LazyMotion, MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Backdrop } from './components/Backdrop'
import { ToastHost } from './components/Toast'
import { useAuth } from './hooks/useAuth'
import { DemoBar } from './demo/DemoBar'
import { configError, DEMO, supabase } from './lib/supabase'
import { Auth, NewPassword } from './screens/Auth'
import { ClientApp } from './screens/client/ClientApp'

// O painel do barbeiro nem é baixado pelo celular dos clientes.
const BarberApp = lazy(() => import('./screens/admin/BarberApp'))

// Recursos de animação carregam depois da primeira pintura: a tela abre mais rápido.
const loadFeatures = () => import('./lib/motion-features').then((r) => r.default)

export default function App() {
  const { state, setProfile } = useAuth()
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((e) => { if (e === 'PASSWORD_RECOVERY') setRecovering(true) })
    return () => data.subscription.unsubscribe()
  }, [])

  let body
  if (configError) body = <main className="auth"><p className="form-msg form-msg--error">{configError}</p></main>
  else if (recovering) body = <NewPassword onDone={() => setRecovering(false)} />
  else if (state.status === 'loading') body = <main className="splash"><h1 className="wordmark">Felipex</h1></main>
  else if (state.status === 'out') body = <Auth />
  else if (state.profile.role === 'barber')
    body = <Suspense fallback={<main className="splash"><h1 className="wordmark">Felipex</h1></main>}><BarberApp profile={state.profile} onProfile={setProfile} /></Suspense>
  else body = <ClientApp profile={state.profile} onProfile={setProfile} />

  return (
    <LazyMotion features={loadFeatures} strict>
    <MotionConfig reducedMotion="user">
      <ToastHost>
        <Backdrop />
        {DEMO && <DemoBar />}
        <div className={DEMO ? 'shell shell--demo' : 'shell'}>{body}</div>
      </ToastHost>
    </MotionConfig>
    </LazyMotion>
  )
}

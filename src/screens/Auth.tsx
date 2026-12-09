import { AnimatePresence, m } from 'motion/react'
import { useState, type FormEvent } from 'react'
import { Press } from '../components/Press'
import { errorText, supabase } from '../lib/supabase'

type Mode = 'in' | 'up' | 'reset'

export function Auth() {
  const [mode, setMode] = useState<Mode>('in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; tone: 'error' | 'ok' } | null>(null)
  const [shake, setShake] = useState(0)

  const fail = (text: string) => { setMsg({ text, tone: 'error' }); setShake((n) => n + 1) }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    const mail = email.trim().toLowerCase()
    if (mode === 'up') {
      if (name.trim().length < 2) return fail('Digite seu nome.')
      if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password))
        return fail('A senha precisa de 8 caracteres, com letras e números.')
    }
    setBusy(true)
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password })
        if (error) throw error
      } else if (mode === 'up') {
        const { data, error } = await supabase.auth.signUp({
          email: mail, password,
          options: { data: { name: name.trim() }, emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        if (!data.session) setMsg({ tone: 'ok', text: `Enviamos um link para ${mail}. Abra para ativar sua conta.` })
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: window.location.origin })
        if (error) throw error
        setMsg({ tone: 'ok', text: 'Se esse e-mail tiver conta, você vai receber um link para criar uma nova senha.' })
      }
    } catch (err) {
      fail(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <m.header className="auth__brand"
        initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
        <h1 className="wordmark">Felipex</h1>
        <p className="auth__tag">Seu horário na cadeira, sem precisar mandar mensagem.</p>
      </m.header>

      <m.form onSubmit={submit} className="auth__card glass glass--deep" noValidate
        initial={{ opacity: 0, y: 40, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28, delay: 0.12 }}>
        {mode !== 'reset' && (
          <div className="segmented" role="tablist">
            {(['in', 'up'] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={mode === k} className={mode === k ? 'is-on' : ''}
                onClick={() => { setMode(k); setMsg(null) }}>
                {mode === k && <m.span layoutId="auth-seg" className="segmented__pill" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
                <span>{k === 'in' ? 'Entrar' : 'Criar conta'}</span>
              </button>
            ))}
          </div>
        )}
        {mode === 'reset' && <h2 className="auth__title">Recuperar senha</h2>}

        <m.div key={shake} animate={shake ? { x: [0, -10, 9, -6, 4, 0] } : undefined} transition={{ duration: 0.4 }} className="fields">
          <AnimatePresence initial={false}>
            {mode === 'up' && (
              <m.label key="name" className="field"
                initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
                <span>Nome</span>
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} placeholder="Como o barbeiro te chama" />
              </m.label>
            )}
          </AnimatePresence>
          <label className="field">
            <span>E-mail</span>
            <input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required placeholder="voce@email.com" />
          </label>
          {mode !== 'reset' && (
            <label className="field">
              <span>Senha</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'up' ? 'new-password' : 'current-password'} required minLength={8} maxLength={72}
                placeholder={mode === 'up' ? 'Mínimo 8, com letras e números' : '••••••••'} />
            </label>
          )}
        </m.div>

        <AnimatePresence mode="wait">
          {msg && (
            <m.p key={msg.text} className={`form-msg form-msg--${msg.tone}`} role="alert"
              initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {msg.text}
            </m.p>
          )}
        </AnimatePresence>

        <Press type="submit" variant="red" className="cta" disabled={busy}>
          {busy ? 'Aguarde…' : mode === 'in' ? 'Entrar' : mode === 'up' ? 'Criar conta' : 'Enviar link'}
        </Press>

        <button type="button" className="link" onClick={() => { setMode(mode === 'reset' ? 'in' : 'reset'); setMsg(null) }}>
          {mode === 'reset' ? 'Voltar para entrar' : 'Esqueci minha senha'}
        </button>
      </m.form>
    </main>
  )
}

/** Tela mostrada quando o usuário volta do link de "esqueci a senha". */
export function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) return setErr('A senha precisa de 8 caracteres, com letras e números.')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setErr(errorText(error)); else onDone()
  }
  return (
    <main className="auth">
      <form className="auth__card glass glass--deep" onSubmit={submit}>
        <h2 className="auth__title">Crie uma nova senha</h2>
        <label className="field"><span>Nova senha</span>
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {err && <p className="form-msg form-msg--error">{err}</p>}
        <Press type="submit" variant="red" className="cta" disabled={busy}>Salvar senha</Press>
      </form>
    </main>
  )
}

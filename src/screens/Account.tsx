import { useState, type ReactNode } from 'react'
import { Press } from '../components/Press'
import { useToast } from '../components/Toast'
import { errorText, supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'

export function Account({ profile, onProfile, children }: {
  profile: Profile; onProfile: (p: Profile) => void; children?: ReactNode
}) {
  const [name, setName] = useState(profile.name)
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  async function save() {
    if (name.trim().length < 2) return toast('Digite seu nome.', 'error')
    setBusy(true)
    const { error } = await supabase.from('profiles').update({ name: name.trim() }).eq('id', profile.id)
    setBusy(false)
    if (error) toast(errorText(error), 'error'); else { onProfile({ ...profile, name: name.trim() }); toast('Nome salvo.') }
  }

  return (
    <div className="page">
      <h1 className="page-title serif">Conta</h1>
      <section className="panel glass">
        <label className="field"><span>Nome</span><input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        <p className="muted small">{profile.email}</p>
        {name.trim() !== profile.name && <Press variant="white" onClick={save} disabled={busy}>Salvar nome</Press>}
      </section>

      {children}


      <Press variant="ghost" className="logout" onClick={() => supabase.auth.signOut()}>Sair da conta</Press>
    </div>
  )
}

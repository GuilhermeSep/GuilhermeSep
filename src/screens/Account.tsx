import { useState, type ReactNode } from 'react'
import { Press } from '../components/Press'
import { useToast } from '../components/Toast'
import { errorText, supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'

export function Account({ profile, onProfile, children }: {
  profile: Profile; onProfile: (p: Profile) => void; children?: ReactNode
}) {
  const [name, setName] = useState(profile.name)
  const [phone, setPhone] = useState(profile.phone ?? '')
  const [reminders, setReminders] = useState(profile.reminders)
  const cleanPhone = phone.trim() ? '+' + (phone.replace(/\D/g, '').startsWith('55') ? '' : '55') + phone.replace(/\D/g, '') : null
  const dirty = name.trim() !== profile.name || cleanPhone !== (profile.phone ?? null) || reminders !== profile.reminders
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  async function save() {
    if (name.trim().length < 2) return toast('Digite seu nome.', 'error')
    if (cleanPhone && !/^\+[0-9]{12,15}$/.test(cleanPhone)) return toast('Confira o telefone, com DDD. Ex.: 11 91234-5678', 'error')
    setBusy(true)
    const row = { name: name.trim(), phone: cleanPhone, reminders }
    const { error } = await supabase.from('profiles').update(row).eq('id', profile.id)
    setBusy(false)
    if (error) toast(errorText(error), 'error'); else { onProfile({ ...profile, ...row }); toast('Dados salvos.') }
  }

  return (
    <div className="page">
      <h1 className="page-title serif">Conta</h1>
      <section className="panel glass">
        <label className="field"><span>Nome</span><input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        {profile.role === 'client' && (
          <>
            <label className="field"><span>WhatsApp (opcional, para o barbeiro falar com você)</span>
              <input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="11 91234-5678" />
            </label>
            <label className="switch">
              <input type="checkbox" checked={reminders} onChange={(e) => setReminders(e.target.checked)} />
              <span className="switch__track"><span className="switch__thumb" /></span>
              Lembrete por e-mail 1 dia e 2 horas antes
            </label>
          </>
        )}
        <p className="muted small">{profile.email}</p>
        {dirty && <Press variant="white" onClick={save} disabled={busy}>Salvar</Press>}
      </section>

      {children}


      <Press variant="ghost" className="logout" onClick={() => supabase.auth.signOut()}>Sair da conta</Press>
    </div>
  )
}

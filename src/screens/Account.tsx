import { useState, type ReactNode } from 'react'
import { IconPin, IconWhats } from '../components/Icons'
import { Press } from '../components/Press'
import { useToast } from '../components/Toast'
import { whatsappLink } from '../lib/format'
import { errorText, supabase } from '../lib/supabase'
import type { Profile, Shop } from '../lib/types'

export function Account({ profile, shop, onProfile, children, hoursText }: {
  profile: Profile; shop: Shop | undefined; onProfile: (p: Profile) => void; children?: ReactNode; hoursText?: string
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

      {shop && profile.role === 'client' && (
        <section className="panel glass contact">
          <h2 className="serif">{shop.name}</h2>
          {shop.address && <p className="contact__row"><IconPin /> {shop.address}</p>}
          {hoursText && <p className="muted small">{hoursText}</p>}
          <div className="contact__links">
            {shop.whatsapp && <a className="pill-link" href={whatsappLink(shop.whatsapp)} target="_blank" rel="noopener noreferrer"><IconWhats /> WhatsApp</a>}
            {shop.instagram && <a className="pill-link" href={`https://instagram.com/${shop.instagram}`} target="_blank" rel="noopener noreferrer">@{shop.instagram}</a>}
          </div>
        </section>
      )}

      <Press variant="ghost" className="logout" onClick={() => supabase.auth.signOut()}>Sair da conta</Press>
    </div>
  )
}

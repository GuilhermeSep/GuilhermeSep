import { useEffect, useState } from 'react'
import { Press } from '../../components/Press'
import { useToast } from '../../components/Toast'
import { api } from '../../lib/api'
import { errorText, supabase } from '../../lib/supabase'
import type { Shop } from '../../lib/types'

/** Dados de contato que o cliente vê (WhatsApp, Instagram, endereço). */
export function ShopAdmin() {
  const [shop, setShop] = useState<Shop>()
  const [orig, setOrig] = useState<Shop>()
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  useEffect(() => { api.shop().then((s) => { setShop(s); setOrig(s) }).catch(() => {}) }, [])
  if (!shop) return null
  const set = (k: keyof Shop, v: string) => setShop({ ...shop, [k]: v })

  async function save() {
    if (!shop) return
    setBusy(true)
    const row = {
      name: shop.name.trim(),
      whatsapp: shop.whatsapp ? '+' + shop.whatsapp.replace(/\D/g, '') : null,
      instagram: shop.instagram?.replace(/^@/, '').trim() || null,
      address: shop.address?.trim() || null,
      about: shop.about?.trim() || null,
    }
    const { error } = await supabase.from('shop_settings').update(row).eq('id', true)
    setBusy(false)
    if (error) toast(/check/i.test(error.message) ? 'Confira o WhatsApp (com DDI e DDD) e o Instagram.' : errorText(error), 'error')
    else { setOrig(row); setShop(row); toast('Dados da barbearia salvos.') }
  }

  return (
    <section className="panel glass">
      <h2 className="serif">Barbearia</h2>
      <label className="field"><span>Nome</span><input value={shop.name} onChange={(e) => set('name', e.target.value)} maxLength={60} /></label>
      <label className="field"><span>WhatsApp</span><input inputMode="tel" value={shop.whatsapp ?? ''} onChange={(e) => set('whatsapp', e.target.value)} placeholder="+55 11 90000-0000" /></label>
      <label className="field"><span>Instagram</span><input value={shop.instagram ?? ''} onChange={(e) => set('instagram', e.target.value)} placeholder="@barbearia" /></label>
      <label className="field"><span>Endereço</span><input value={shop.address ?? ''} onChange={(e) => set('address', e.target.value)} maxLength={160} placeholder="Rua, número, bairro, cidade" /></label>
      <label className="field"><span>Sobre a barbearia (aparece na aba A Barbearia)</span>
        <textarea rows={5} value={shop.about ?? ''} onChange={(e) => set('about', e.target.value)} maxLength={600} placeholder="Conte a história, o estilo de trabalho, o que o cliente encontra aí." />
      </label>
      {JSON.stringify(shop) !== JSON.stringify(orig) && <Press variant="red" disabled={busy} onClick={save}>Salvar dados</Press>}
    </section>
  )
}

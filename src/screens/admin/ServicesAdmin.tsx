import { AnimatePresence, m } from 'motion/react'
import { useEffect, useState } from 'react'
import { Press } from '../../components/Press'
import { useToast } from '../../components/Toast'
import { api } from '../../lib/api'
import { duration, price } from '../../lib/format'
import { errorText, supabase } from '../../lib/supabase'
import type { Service } from '../../lib/types'

type Draft = Omit<Service, 'id'> & { id?: string; priceText: string }
const toDraft = (s: Service): Draft => ({ ...s, priceText: (s.price_cents / 100).toFixed(2).replace('.', ',') })
const DURATIONS = Array.from({ length: 12 }, (_, i) => (i + 1) * 15)

export function ServicesAdmin() {
  const [list, setList] = useState<Draft[]>()
  const reload = () => api.services(true).then((r) => setList(r.map(toDraft))).catch(() => {})
  useEffect(() => { void reload() }, [])

  const add = () => setList((l) => [{ name: '', description: '', duration_min: 30, price_cents: 0, priceText: '', active: true, sort: (l?.length ?? 0) + 1 }, ...(l ?? [])])

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title serif">Preços</h1>
        <Press variant="white" onClick={add}>Novo serviço</Press>
      </div>
      <p className="muted small">O cliente vê as mudanças na hora. Horários já marcados mantêm o preço da reserva.</p>
      <ul className="svc-admin">
        <AnimatePresence initial={false}>
          {(list ?? []).map((d, i) => (
            <ServiceRow key={d.id ?? `new-${i}`} draft={d} onSaved={reload} onDiscard={() => setList((l) => l?.filter((x) => x !== d))} />
          ))}
        </AnimatePresence>
      </ul>
    </div>
  )
}

function ServiceRow({ draft, onSaved, onDiscard }: { draft: Draft; onSaved: () => void; onDiscard: () => void }) {
  const [d, setD] = useState(draft)
  useEffect(() => setD(draft), [draft])
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const isNew = !draft.id
  const dirty = isNew || JSON.stringify(d) !== JSON.stringify(draft)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))

  async function save() {
    const cents = Math.round(Number(d.priceText.replace(/\./g, '').replace(',', '.')) * 100)
    if (d.name.trim().length < 2) return toast('Dê um nome ao serviço.', 'error')
    if (!Number.isFinite(cents) || cents < 0) return toast('Preço inválido. Ex.: 45,00', 'error')
    setBusy(true)
    const row = { name: d.name.trim(), description: d.description?.trim() || null, duration_min: d.duration_min, price_cents: cents, active: d.active, sort: d.sort }
    const { error } = isNew ? await supabase.from('services').insert(row) : await supabase.from('services').update(row).eq('id', draft.id!)
    setBusy(false)
    if (error) toast(errorText(error), 'error'); else { toast(isNew ? 'Serviço criado.' : 'Serviço salvo.'); onSaved() }
  }

  return (
    <m.li layout className={`svc-row glass ${d.active ? '' : 'is-off'}`}
      initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
      <div className="svc-row__grid">
        <label className="field field--wide"><span>Nome</span><input value={d.name} maxLength={60} onChange={(e) => set('name', e.target.value)} /></label>
        <label className="field"><span>Preço (R$)</span>
          <input inputMode="decimal" value={d.priceText} onChange={(e) => set('priceText', e.target.value.replace(/[^\d,.]/g, ''))} placeholder="0,00" />
        </label>
        <label className="field"><span>Duração</span>
          <select value={d.duration_min} onChange={(e) => set('duration_min', Number(e.target.value))}>
            {DURATIONS.map((m) => <option key={m} value={m}>{duration(m)}</option>)}
          </select>
        </label>
        <label className="field field--wide"><span>Descrição</span><input value={d.description ?? ''} maxLength={160} onChange={(e) => set('description', e.target.value)} placeholder="Opcional" /></label>
      </div>
      <div className="svc-row__foot">
        <label className="switch">
          <input type="checkbox" checked={d.active} onChange={(e) => set('active', e.target.checked)} />
          <span className="switch__track"><span className="switch__thumb" /></span>
          {d.active ? 'Visível para clientes' : 'Oculto'}
        </label>
        <div className="svc-row__actions">
          {isNew && <button className="link" onClick={onDiscard}>Descartar</button>}
          {!isNew && !dirty && <span className="muted small">{price(draft.price_cents)}</span>}
          {dirty && <Press variant="red" disabled={busy} onClick={save}>{busy ? 'Salvando…' : 'Salvar'}</Press>}
        </div>
      </div>
    </m.li>
  )
}

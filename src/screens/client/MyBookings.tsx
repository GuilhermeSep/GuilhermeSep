import { AnimatePresence, m } from 'motion/react'
import { useState } from 'react'
import { StatusPill } from '../../components/StatusPill'
import { useToast } from '../../components/Toast'
import { api } from '../../lib/api'
import { price } from '../../lib/format'
import { errorText } from '../../lib/supabase'
import { dayOf, fullDate, timeOf } from '../../lib/time'
import type { Booking } from '../../lib/types'

export function MyBookings({ list, onChanged, onBook }: { list: Booking[] | undefined; onChanged: () => void; onBook: () => void }) {
  const now = Date.now()
  const upcoming = (list ?? []).filter((b) => new Date(b.starts_at).getTime() > now && (b.status === 'pending' || b.status === 'confirmed'))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const past = (list ?? []).filter((b) => !upcoming.includes(b))

  return (
    <div className="page">
      <h1 className="page-title serif">Meus horários</h1>
      {list && upcoming.length === 0 && (
        <div className="empty-card glass">
          <p>Nenhum horário marcado.</p>
          <button className="link" onClick={onBook}>Escolher um serviço</button>
        </div>
      )}
      <ul className="blist">
        <AnimatePresence initial={false}>
          {upcoming.map((b) => <Row key={b.id} b={b} onChanged={onChanged} />)}
        </AnimatePresence>
      </ul>
      {past.length > 0 && (
        <>
          <h2 className="section-title">Anteriores</h2>
          <ul className="blist blist--past">
            {past.slice(0, 15).map((b) => (
              <li key={b.id} className="brow">
                <div><p>{b.service_name}</p><p className="muted">{fullDate(dayOf(b.starts_at))}, {timeOf(b.starts_at)}</p></div>
                <StatusPill status={b.status} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function Row({ b, onChanged }: { b: Booking; onChanged: () => void }) {
  const [arm, setArm] = useState(false)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  async function cancel() {
    if (!arm) { setArm(true); setTimeout(() => setArm(false), 3500); return }
    setBusy(true)
    try { await api.cancelMine(b.id); toast('Horário cancelado.'); onChanged() } catch (e) { toast(errorText(e), 'error') } finally { setBusy(false) }
  }
  return (
    <m.li layout className={`bcard glass ${b.status === 'confirmed' ? 'glass--red' : ''}`}
      initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, x: -40, transition: { duration: 0.2 } }}>
      <div className="bcard__top">
        <span className="serif bcard__when">{fullDate(dayOf(b.starts_at))}</span>
        <m.span key={b.status} initial={{ scale: 1.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 12 }}>
          <StatusPill status={b.status} />
        </m.span>
      </div>
      <p className="bcard__time">{timeOf(b.starts_at)}</p>
      <div className="bcard__foot">
        <span className="muted">{b.service_name}, {price(b.price_cents)}</span>
        <button className={`link link--danger ${arm ? 'is-armed' : ''}`} disabled={busy} onClick={cancel}>
          {arm ? 'Toque de novo para cancelar' : 'Cancelar'}
        </button>
      </div>
    </m.li>
  )
}

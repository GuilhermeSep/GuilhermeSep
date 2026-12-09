import { AnimatePresence, m } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Press } from '../../components/Press'
import { StatusPill } from '../../components/StatusPill'
import { useToast } from '../../components/Toast'
import { api } from '../../lib/api'
import { price } from '../../lib/format'
import { errorText } from '../../lib/supabase'
import { addDays, dayNum, dayOf, fullDate, shortWeekday, timeOf, todaySP } from '../../lib/time'
import type { Booking } from '../../lib/types'

/** Meia-noite de um dia em São Paulo (UTC-3 o ano todo desde 2019), em UTC. */
const spMidnight = (day: string) => new Date(day + 'T03:00:00Z').toISOString()

export function Agenda({ pending, tick, onChanged }: { pending: Booking[] | undefined; tick: number; onChanged: () => void }) {
  const today = todaySP()
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(today, i)), [today])
  const [day, setDay] = useState(today)
  const [list, setList] = useState<Booking[]>()

  useEffect(() => {
    let alive = true
    api.bookingsBetween(spMidnight(day), spMidnight(addDays(day, 1))).then((r) => alive && setList(r)).catch(() => {})
    return () => { alive = false }
  }, [day, tick])

  const confirmed = (list ?? []).filter((b) => b.status === 'confirmed')
  const total = confirmed.reduce((s, b) => s + b.price_cents, 0)

  return (
    <div className="page">
      <h1 className="page-title serif">Agenda</h1>

      <section>
        <h2 className="section-title">
          Pedidos para confirmar {pending && pending.length > 0 && <span className="count">{pending.length}</span>}
        </h2>
        {pending && pending.length === 0 && <p className="muted empty-inline">Nenhum pedido esperando. Os novos aparecem aqui na hora.</p>}
        <ul className="blist">
          <AnimatePresence initial={false}>
            {(pending ?? []).map((b) => <PendingCard key={b.id} b={b} onChanged={onChanged} />)}
          </AnimatePresence>
        </ul>
      </section>

      <section>
        <h2 className="section-title">Dia a dia</h2>
        <div className="days days--compact">
          {days.map((d) => (
            <button key={d} className={`day ${d === day ? 'is-on' : ''}`} onClick={() => setDay(d)}>
              {d === day && <m.span layoutId="agenda-day" className="day__pill" transition={{ type: 'spring', stiffness: 520, damping: 34 }} />}
              <span className="day__wd">{shortWeekday(d)}</span>
              <span className="day__n">{dayNum(d)}</span>
            </button>
          ))}
        </div>
        <p className="flow__date">{fullDate(day)}{confirmed.length > 0 && <span className="muted"> {confirmed.length} confirmados, {price(total)}</span>}</p>
        {list && list.length === 0 && <p className="muted empty-inline">Agenda livre nesse dia.</p>}
        <ol className="timeline">
          {(list ?? []).map((b) => <DayRow key={b.id} b={b} onChanged={onChanged} />)}
        </ol>
      </section>
    </div>
  )
}

function PendingCard({ b, onChanged }: { b: Booking; onChanged: () => void }) {
  const [busy, setBusy] = useState<'confirmed' | 'declined' | null>(null)
  const toast = useToast()
  const act = async (s: 'confirmed' | 'declined') => {
    setBusy(s)
    try { await api.setStatus(b.id, s); toast(s === 'confirmed' ? 'Horário confirmado. O cliente já foi avisado.' : 'Pedido recusado.'); onChanged() }
    catch (e) { toast(errorText(e), 'error'); setBusy(null) }
  }
  return (
    <m.li layout className="bcard glass pending-card"
      initial={{ opacity: 0, y: -12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={busy === 'confirmed' ? { opacity: 0, x: 60, transition: { duration: 0.22 } } : { opacity: 0, x: -60, transition: { duration: 0.22 } }}>
      <div className="bcard__top">
        <span className="serif bcard__when">{fullDate(dayOf(b.starts_at))}, {timeOf(b.starts_at)}</span>
      </div>
      <p className="pending-card__who">{b.profiles?.name ?? 'Cliente'}</p>
      <p className="muted small">{b.service_name}, {price(b.price_cents)}{b.profiles?.email ? `. ${b.profiles.email}` : ''}</p>
      <div className="pending-card__actions">
        <Press variant="ghost" disabled={!!busy} onClick={() => act('declined')}>Recusar</Press>
        <Press variant="red" disabled={!!busy} onClick={() => act('confirmed')}>{busy === 'confirmed' ? 'Confirmando…' : 'Confirmar'}</Press>
      </div>
    </m.li>
  )
}

function DayRow({ b, onChanged }: { b: Booking; onChanged: () => void }) {
  const [arm, setArm] = useState(false)
  const toast = useToast()
  const cancel = async () => {
    if (!arm) { setArm(true); setTimeout(() => setArm(false), 3500); return }
    try { await api.setStatus(b.id, 'cancelled'); toast('Horário cancelado.'); onChanged() } catch (e) { toast(errorText(e), 'error') }
  }
  return (
    <li className={`trow ${b.status}`}>
      <span className="trow__time">{timeOf(b.starts_at)}<small>{timeOf(b.ends_at)}</small></span>
      <div className="trow__body glass">
        <div>
          <p>{b.profiles?.name ?? 'Cliente'}</p>
          <p className="muted small">{b.service_name}, {price(b.price_cents)}</p>
        </div>
        <div className="trow__side">
          <StatusPill status={b.status} />
          <button className={`link link--danger small ${arm ? 'is-armed' : ''}`} onClick={cancel}>{arm ? 'Confirmar cancelamento' : 'Cancelar'}</button>
        </div>
      </div>
    </li>
  )
}

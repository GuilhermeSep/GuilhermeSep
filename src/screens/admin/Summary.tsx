import { m } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { IconWhats } from '../../components/Icons'
import { api } from '../../lib/api'
import { firstName, price, whatsappLink } from '../../lib/format'
import { addDays, dayOf, todaySP, WEEKDAYS, weekday } from '../../lib/time'
import type { Booking } from '../../lib/types'

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const spIso = (day: string) => new Date(day + 'T03:00:00Z').toISOString()
const AWAY_DAYS = 45

/** Resumo do mês: quanto entrou, o que mais sai e quem sumiu. */
export function Summary() {
  const [list, setList] = useState<Booking[]>()
  const today = todaySP()
  const monthStart = today.slice(0, 8) + '01'
  const prevStart = (() => { const [y, mo] = today.split('-').map(Number); return mo === 1 ? `${y - 1}-12-01` : `${y}-${String(mo - 1).padStart(2, '0')}-01` })()
  const nextStart = (() => { const [y, mo] = today.split('-').map(Number); return mo === 12 ? `${y + 1}-01-01` : `${y}-${String(mo + 1).padStart(2, '0')}-01` })()

  useEffect(() => { api.history(spIso(addDays(today, -180))).then(setList).catch(() => setList([])) }, [today])

  const s = useMemo(() => {
    const now = new Date().toISOString()
    const all = list ?? []
    const inRange = (b: Booking, a: string, z: string) => b.starts_at >= spIso(a) && b.starts_at < spIso(z)
    const confirmed = all.filter((b) => b.status === 'confirmed')
    const done = confirmed.filter((b) => inRange(b, monthStart, nextStart) && b.starts_at < now)
    const ahead = all.filter((b) => (b.status === 'confirmed' || b.status === 'pending') && inRange(b, monthStart, nextStart) && b.starts_at >= now)
    const prev = confirmed.filter((b) => inRange(b, prevStart, monthStart))
    const sum = (xs: Booking[]) => xs.reduce((t, b) => t + b.price_cents, 0)

    const bySvc = new Map<string, number>()
    done.forEach((b) => bySvc.set(b.service_name, (bySvc.get(b.service_name) ?? 0) + 1))
    const services = [...bySvc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)

    const byWd = Array(7).fill(0) as number[]
    confirmed.filter((b) => b.starts_at < now && b.starts_at >= spIso(addDays(today, -60))).forEach((b) => byWd[weekday(dayOf(b.starts_at))]++)
    const busiest = byWd.some(Boolean) ? byWd.indexOf(Math.max(...byWd)) : null

    const last = new Map<string, Booking>()
    const future = new Set<string>()
    for (const b of all) {
      if ((b.status === 'confirmed' || b.status === 'pending') && b.starts_at >= now) future.add(b.client_id)
      if (b.status === 'confirmed' && b.starts_at < now && (!last.get(b.client_id) || last.get(b.client_id)!.starts_at < b.starts_at)) last.set(b.client_id, b)
    }
    const away = [...last.values()]
      .filter((b) => !future.has(b.client_id))
      .map((b) => ({ b, days: Math.floor((Date.now() - new Date(b.starts_at).getTime()) / 86400e3) }))
      .filter((x) => x.days >= AWAY_DAYS)
      .sort((a, b) => a.days - b.days)
      .slice(0, 12)

    return { done, ahead, prevTotal: sum(prev), total: sum(done), aheadTotal: sum(ahead), services, busiest, away }
  }, [list, monthStart, nextStart, prevStart, today])

  const month = MONTHS[Number(today.slice(5, 7)) - 1]
  const maxSvc = s.services[0]?.[1] ?? 1

  return (
    <div className="page">
      <h1 className="page-title serif">Resumo</h1>

      <section className="hero-num glass glass--red">
        <p className="muted small">Faturado em {month} até hoje</p>
        <m.p className="hero-num__value" key={s.total} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>{list ? price(s.total) : '…'}</m.p>
        <div className="hero-num__row">
          <span><strong>{s.done.length}</strong> atendimentos</span>
          <span><strong>{s.done.length ? price(Math.round(s.total / s.done.length)) : 'R$ 0'}</strong> por cliente</span>
        </div>
        <div className="hero-num__row muted small">
          <span>Ainda marcados no mês: {price(s.aheadTotal)}</span>
          <span>Mês passado: {price(s.prevTotal)}</span>
        </div>
      </section>

      {s.services.length > 0 && (
        <section className="panel glass">
          <h2 className="serif">Mais pedidos em {month}</h2>
          <ul className="bars">
            {s.services.map(([name, n]) => (
              <li key={name}>
                <span className="bars__label">{name}</span>
                <span className="bars__track"><m.span className="bars__fill" initial={{ width: 0 }} animate={{ width: `${(n / maxSvc) * 100}%` }} transition={{ type: 'spring', stiffness: 160, damping: 24 }} /></span>
                <span className="bars__n">{n}</span>
              </li>
            ))}
          </ul>
          {s.busiest !== null && <p className="muted small">Dia mais cheio nos últimos 60 dias: {WEEKDAYS[s.busiest].toLowerCase()}.</p>}
        </section>
      )}

      <section className="panel glass">
        <h2 className="serif">Clientes sumidos</h2>
        <p className="muted small">Vieram antes, mas não aparecem há mais de {AWAY_DAYS} dias e não têm horário marcado.</p>
        {list && s.away.length === 0 && <p className="muted">Ninguém sumido. Boa!</p>}
        <ul className="away">
          {s.away.map(({ b, days }) => {
            const p = b.profiles
            const name = p?.name ?? 'Cliente'
            const msg = `Oi, ${firstName(name)}! Faz um tempinho que você não aparece na Felipex. Bora marcar? É só escolher o horário no app.`
            return (
              <li key={b.client_id} className="away__row">
                <div>
                  <p>{name}</p>
                  <p className="muted small">Há {days} dias, {b.service_name.toLowerCase()}</p>
                </div>
                {p?.phone ? (
                  <a className="pill-link" href={whatsappLink(p.phone, msg)} target="_blank" rel="noopener noreferrer"><IconWhats /> Chamar</a>
                ) : p?.email ? (
                  <a className="pill-link" href={`mailto:${p.email}?subject=${encodeURIComponent('Saudades na Felipex')}&body=${encodeURIComponent(msg)}`}>E-mail</a>
                ) : null}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

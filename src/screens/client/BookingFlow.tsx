import { AnimatePresence, m } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Press } from '../../components/Press'
import { IconClose } from '../../components/Icons'
import { api } from '../../lib/api'
import { duration, price } from '../../lib/format'
import { errorText } from '../../lib/supabase'
import { addDays, dayNum, fullDate, hourOf, hoursFor, shortWeekday, timeOf, todaySP } from '../../lib/time'
import type { Booking, DayOverride, Service, WaitEntry, WeeklyHour } from '../../lib/types'
import { Ticket } from './Ticket'

const DAYS_AHEAD = 21

export function BookingFlow({ service, weekly, overrides, onClose, onBooked, shopWhatsapp, initialDay, initialSlot, waitlist, onWaitChanged }: {
  service: Service; weekly: WeeklyHour[]; overrides: DayOverride[]
  initialDay?: string; initialSlot?: string; waitlist: WaitEntry[]; onWaitChanged: () => void
  onClose: () => void; onBooked: (b: Booking, from: DOMRect) => void; shopWhatsapp: string | null
}) {
  const days = useMemo(() => {
    const t = todaySP()
    return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(t, i)).map((d) => ({ day: d, hours: hoursFor(d, weekly, overrides) }))
  }, [weekly, overrides])

  const [day, setDay] = useState(() => initialDay ?? days.find((d) => d.hours)?.day ?? days[0].day)
  const [slots, setSlots] = useState<string[] | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState<Booking | null>(null)
  const cache = useRef(new Map<string, string[]>())
  const ctaRef = useRef<HTMLButtonElement>(null)

  const preset = useRef(initialSlot)
  const [joining, setJoining] = useState(false)
  const inWait = waitlist.find((w) => w.day === day)
  async function joinWait() {
    setJoining(true); setErr('')
    try { await api.joinWaitlist(day, service.id); onWaitChanged() } catch (e) { setErr(errorText(e)) } finally { setJoining(false) }
  }

  const load = async (d: string, force = false) => {
    setChosen(null); setErr('')
    const hit = cache.current.get(d)
    setSlots(hit && !force ? hit : null)
    try {
      const list = await api.slots(d, service.id)
      cache.current.set(d, list)
      setSlots((cur) => (d === dayRef.current ? list : cur))
      if (preset.current && list.includes(preset.current) && d === dayRef.current) { setChosen(preset.current); preset.current = undefined }
    } catch (e) { setErr(errorText(e)); setSlots([]) }
  }
  const dayRef = useRef(day)
  useEffect(() => { dayRef.current = day; void load(day) }, [day]) // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    const s = slots ?? []
    return [
      { label: 'Manhã', list: s.filter((x) => hourOf(x) < 12) },
      { label: 'Tarde', list: s.filter((x) => hourOf(x) >= 12) },
    ].filter((g) => g.list.length)
  }, [slots])

  async function confirm() {
    if (!chosen) return
    setBusy(true); setErr('')
    try {
      const b = await api.request(service.id, chosen)
      cache.current.delete(day)
      setDone(b)
      onBooked(b, ctaRef.current!.getBoundingClientRect())
    } catch (e) {
      setErr(errorText(e))
      void load(day, true)
    } finally { setBusy(false) }
  }

  const sel = days.find((d) => d.day === day)

  return (
    <div className="flow">
      <header className="flow__head">
        <m.div layoutId={`svc-${service.id}`} className="flow__svc">
          <h2 className="serif">{service.name}</h2>
          <p className="muted">{duration(service.duration_min)} <span className="sep" /> {price(service.price_cents)}</p>
        </m.div>
        <button className="icon-btn glass" onClick={onClose} aria-label="Fechar"><IconClose /></button>
      </header>

      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <m.div key="ticket" className="flow__done" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Ticket booking={done} whatsapp={shopWhatsapp} />
            <Press variant="glass" className="cta" onClick={onClose}>Pronto</Press>
          </m.div>
        ) : (
          <m.div key="pick" className="flow__pick" exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.15 } }}>
            <div className="days" role="listbox" aria-label="Dia">
              {days.map(({ day: d, hours }) => {
                const on = d === day
                return (
                  <m.button key={d} role="option" aria-selected={on} disabled={!hours}
                    className={`day ${on ? 'is-on' : ''} ${hours ? '' : 'is-closed'}`}
                    whileTap={{ scale: 0.92 }} onClick={() => setDay(d)}>
                    {on && <m.span layoutId="day-pill" className="day__pill" transition={{ type: 'spring', stiffness: 520, damping: 32 }} />}
                    <span className="day__wd">{shortWeekday(d)}</span>
                    <span className="day__n">{dayNum(d)}</span>
                    {hours?.special && <span className="day__dot" title="Horário especial" />}
                  </m.button>
                )
              })}
            </div>

            <p className="flow__date">
              {fullDate(day)}
              {sel?.hours && <span className="muted"> das {sel.hours.open} às {sel.hours.close}</span>}
            </p>

            <div className="slots">
              {slots === null ? (
                <div className="slots__skeleton">{Array.from({ length: 8 }, (_, i) => <span key={i} style={{ animationDelay: `${i * 60}ms` }} />)}</div>
              ) : groups.length === 0 ? (
                sel?.hours ? (
                  <div className="full-day">
                    <p>Esse dia está cheio.</p>
                    {inWait ? (
                      <p className="muted small">Você está na lista de espera. Se alguém desmarcar, você é avisado.</p>
                    ) : (
                      <>
                        <p className="muted small">Entre na lista de espera e seja avisado se um horário vagar.</p>
                        <Press variant="white" disabled={joining} onClick={joinWait}>{joining ? 'Entrando…' : 'Me avise se vagar'}</Press>
                      </>
                    )}
                  </div>
                ) : <p className="empty">A barbearia não abre nesse dia.</p>
              ) : (
                groups.map((g, gi) => (
                  <section key={g.label + day} className="slots__group">
                    <h3>{g.label}</h3>
                    <div className="slots__grid">
                      {g.list.map((s, i) => {
                        const on = s === chosen
                        const first = gi === 0 && i === 0
                        return (
                          <m.button key={s} className={`slot ${on ? 'is-on' : ''} ${first ? 'is-first' : ''}`}
                            initial={{ opacity: 0, y: 8 }} animate={on ? { opacity: 1, y: 0, scaleX: [1, 1.12, 0.96, 1], scaleY: [1, 0.86, 1.04, 1] } : { opacity: 1, y: 0, scaleX: 1, scaleY: 1 }}
                            transition={on ? { duration: 0.42, ease: 'easeOut' } : { delay: Math.min(i, 12) * 0.025 + gi * 0.06, type: 'spring', stiffness: 500, damping: 34 }}
                            onClick={() => setChosen(on ? null : s)} aria-pressed={on}>
                            {timeOf(s)}
                            {first && !on && <span className="slot__hint">mais cedo</span>}
                          </m.button>
                        )
                      })}
                    </div>
                  </section>
                ))
              )}
            </div>

            {err && <p className="form-msg form-msg--error" role="alert">{err}</p>}

            <div className="flow__bar">
              <Press ref={ctaRef} variant="red" className="cta" disabled={!chosen || busy} onClick={confirm}>
                {busy ? 'Enviando…' : chosen ? `Pedir horário das ${timeOf(chosen)}` : 'Escolha um horário'}
              </Press>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

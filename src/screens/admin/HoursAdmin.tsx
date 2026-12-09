import { AnimatePresence, m } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Press } from '../../components/Press'
import { useToast } from '../../components/Toast'
import { api } from '../../lib/api'
import { errorText, supabase } from '../../lib/supabase'
import { addDays, fullDate, hhmm, hoursFor, timeOf, todaySP, WEEKDAYS } from '../../lib/time'
import type { Booking, DayOverride, WeeklyHour } from '../../lib/types'

type Mode = 'closed' | 'early' | 'custom'

export function HoursAdmin() {
  const today = todaySP()
  const [weekly, setWeekly] = useState<WeeklyHour[]>()
  const [overrides, setOverrides] = useState<DayOverride[]>()
  const loadO = () => api.overrides(today).then(setOverrides).catch(() => {})
  useEffect(() => { api.weekly().then(setWeekly).catch(() => {}); void loadO() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="page">
      <h1 className="page-title serif">Horários</h1>
      {weekly && overrides && <ExceptionForm weekly={weekly} overrides={overrides} onSaved={loadO} />}

      <h2 className="section-title">Dias com horário especial</h2>
      {overrides && overrides.length === 0 && <p className="muted empty-inline">Nenhum. A semana segue o expediente normal.</p>}
      <ul className="olist">
        <AnimatePresence initial={false}>
          {(overrides ?? []).map((o) => <OverrideRow key={o.day} o={o} onRemoved={loadO} />)}
        </AnimatePresence>
      </ul>

      <h2 className="section-title">Expediente da semana</h2>
      {weekly && <WeeklyEditor weekly={weekly} onSaved={setWeekly} />}
    </div>
  )
}

function ExceptionForm({ weekly, overrides, onSaved }: { weekly: WeeklyHour[]; overrides: DayOverride[]; onSaved: () => void }) {
  const today = todaySP()
  const [day, setDay] = useState(today)
  const [mode, setMode] = useState<Mode>('early')
  const normal = useMemo(() => hoursFor(day, weekly, []), [day, weekly])
  const [open, setOpen] = useState('09:00')
  const [close, setClose] = useState('15:00')
  const [note, setNote] = useState('')
  const [conflicts, setConflicts] = useState<Booking[] | null>(null)
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  useEffect(() => {
    const ex = overrides.find((o) => o.day === day)
    const base = normal ?? { open: '09:00', close: '18:00' }
    setOpen(ex?.open_time ? hhmm(ex.open_time) : base.open)
    setClose(ex?.close_time ? hhmm(ex.close_time) : addHours(base.close, -3))
    setConflicts(null)
  }, [day, normal, overrides])

  const effOpen = mode === 'early' ? (normal?.open ?? open) : open

  async function save(force = false) {
    if (mode !== 'closed' && close <= effOpen) return toast('O fechamento precisa ser depois da abertura.', 'error')
    setBusy(true)
    try {
      if (!force) {
        // Avisa se já existem clientes marcados fora do novo horário.
        const list = await api.bookingsBetween(new Date(day + 'T03:00:00Z').toISOString(), new Date(addDays(day, 1) + 'T03:00:00Z').toISOString())
        const out = list.filter((b) => mode === 'closed' || timeOf(b.starts_at) < effOpen || timeOf(b.ends_at) > close)
        if (out.length) { setConflicts(out); setBusy(false); return }
      }
      const row: DayOverride = mode === 'closed'
        ? { day, is_closed: true, open_time: null, close_time: null, note: note.trim() || null }
        : { day, is_closed: false, open_time: effOpen, close_time: close, note: note.trim() || null }
      const { error } = await supabase.from('day_overrides').upsert(row)
      if (error) throw error
      toast(mode === 'closed' ? `${fullDate(day)}: fechado.` : `${fullDate(day)}: ${effOpen} às ${close}.`)
      setConflicts(null); setNote(''); onSaved()
    } catch (e) { toast(errorText(e), 'error') } finally { setBusy(false) }
  }

  return (
    <section className="panel glass glass--deep exception">
      <h2 className="serif">Imprevisto num dia?</h2>
      <label className="field"><span>Dia</span>
        <input type="date" min={today} max={addDays(today, 120)} value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
      </label>
      <p className="muted small">{fullDate(day)}. Normalmente: {normal ? `${normal.open} às ${normal.close}` : 'fechado'}.</p>

      <div className="segmented segmented--3" role="tablist">
        {([['early', 'Fechar cedo'], ['closed', 'Não abrir'], ['custom', 'Outro horário']] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={mode === k} className={mode === k ? 'is-on' : ''} onClick={() => { setMode(k); setConflicts(null) }}>
            {mode === k && <m.span layoutId="exc-seg" className="segmented__pill" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
            <span>{l}</span>
          </button>
        ))}
      </div>

      <AnimatePresence initial={false} mode="popLayout">
        {mode !== 'closed' && (
          <m.div key="times" className="time-pair" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            {mode === 'custom' && <label className="field"><span>Abre</span><input type="time" step={1800} value={open} onChange={(e) => setOpen(e.target.value)} /></label>}
            <label className="field"><span>Fecha às</span><input type="time" step={1800} value={close} onChange={(e) => setClose(e.target.value)} /></label>
          </m.div>
        )}
      </AnimatePresence>
      <label className="field"><span>Motivo (aparece para o cliente)</span><input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="Opcional" /></label>

      <AnimatePresence>
        {conflicts && (
          <m.div className="warn" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <p>{conflicts.length === 1 ? 'Um cliente está marcado' : `${conflicts.length} clientes estão marcados`} fora desse horário:</p>
            <ul>{conflicts.map((b) => <li key={b.id}>{timeOf(b.starts_at)}, {b.profiles?.name ?? 'Cliente'} ({b.service_name})</li>)}</ul>
            <p className="muted small">Os horários continuam marcados. Cancele na Agenda ou avise os clientes.</p>
          </m.div>
        )}
      </AnimatePresence>

      <Press variant="red" className="cta" disabled={busy} onClick={() => save(!!conflicts)}>
        {busy ? 'Salvando…' : conflicts ? 'Salvar mesmo assim' : 'Salvar'}
      </Press>
    </section>
  )
}

function OverrideRow({ o, onRemoved }: { o: DayOverride; onRemoved: () => void }) {
  const toast = useToast()
  const remove = async () => {
    const { error } = await supabase.from('day_overrides').delete().eq('day', o.day)
    if (error) toast(errorText(error), 'error'); else { toast('Voltou ao horário normal.'); onRemoved() }
  }
  return (
    <m.li layout className="orow glass" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, x: -40 }}>
      <div>
        <p>{fullDate(o.day)}</p>
        <p className={o.is_closed ? 'orow__closed small' : 'muted small'}>
          {o.is_closed ? 'Fechado' : `${hhmm(o.open_time)} às ${hhmm(o.close_time)}`}{o.note ? `. ${o.note}` : ''}
        </p>
      </div>
      <button className="link small" onClick={remove}>Desfazer</button>
    </m.li>
  )
}

function WeeklyEditor({ weekly, onSaved }: { weekly: WeeklyHour[]; onSaved: (w: WeeklyHour[]) => void }) {
  const [rows, setRows] = useState(weekly.map((w) => ({ ...w, open_time: hhmm(w.open_time), close_time: hhmm(w.close_time) })))
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const order = [2, 3, 4, 5, 6, 0, 1]
  const set = (wd: number, patch: Partial<WeeklyHour>) => setRows((rs) => rs.map((r) => (r.weekday === wd ? { ...r, ...patch } : r)))
  const dirty = JSON.stringify(rows) !== JSON.stringify(weekly.map((w) => ({ ...w, open_time: hhmm(w.open_time), close_time: hhmm(w.close_time) })))

  async function save() {
    if (rows.some((r) => r.is_open && r.close_time <= r.open_time)) return toast('Confira os horários: fechamento antes da abertura.', 'error')
    setBusy(true)
    try {
      for (const r of rows) {
        const { error } = await supabase.from('weekly_hours').update({ is_open: r.is_open, open_time: r.open_time, close_time: r.close_time }).eq('weekday', r.weekday)
        if (error) throw error
      }
      onSaved(rows); toast('Expediente salvo.')
    } catch (e) { toast(errorText(e), 'error') } finally { setBusy(false) }
  }

  return (
    <section className="panel glass weekly">
      {order.map((wd) => {
        const r = rows.find((x) => x.weekday === wd)!
        return (
          <div key={wd} className={`weekly__row ${r.is_open ? '' : 'is-off'}`}>
            <label className="switch">
              <input type="checkbox" checked={r.is_open} onChange={(e) => set(wd, { is_open: e.target.checked })} />
              <span className="switch__track"><span className="switch__thumb" /></span>
              {WEEKDAYS[wd]}
            </label>
            {r.is_open ? (
              <div className="weekly__times">
                <input type="time" step={1800} value={r.open_time} onChange={(e) => set(wd, { open_time: e.target.value })} aria-label={`${WEEKDAYS[wd]} abre`} />
                <span className="muted">às</span>
                <input type="time" step={1800} value={r.close_time} onChange={(e) => set(wd, { close_time: e.target.value })} aria-label={`${WEEKDAYS[wd]} fecha`} />
              </div>
            ) : <span className="muted small">Fechado</span>}
          </div>
        )
      })}
      {dirty && <Press variant="red" disabled={busy} onClick={save}>{busy ? 'Salvando…' : 'Salvar expediente'}</Press>}
    </section>
  )
}

function addHours(t: string, h: number) {
  const [hh, mm] = t.split(':').map(Number)
  const v = Math.max(0, Math.min(23, hh + h))
  return `${String(v).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

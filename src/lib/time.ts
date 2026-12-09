import type { DayOverride, WeeklyHour } from './types'

export const TZ = 'America/Sao_Paulo'

const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
const hm = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
const wdShort = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'short' })
const wdLong = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long' })
const dayMonth = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: 'numeric', month: 'long' })

/** Data de hoje (YYYY-MM-DD) no fuso da barbearia. */
export const todaySP = () => ymd.format(new Date())
export const dayOf = (iso: string) => ymd.format(new Date(iso))
export const timeOf = (iso: string) => hm.format(new Date(iso))
export const hourOf = (iso: string) => Number(timeOf(iso).slice(0, 2))

const asUTC = (day: string) => new Date(day + 'T12:00:00Z')
export const addDays = (day: string, n: number) => {
  const d = asUTC(day); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10)
}
export const weekday = (day: string) => asUTC(day).getUTCDay()
export const dayNum = (day: string) => asUTC(day).getUTCDate()
export const shortWeekday = (day: string) => wdShort.format(asUTC(day)).replace('.', '')
export const longDay = (day: string) => {
  const t = todaySP()
  if (day === t) return 'Hoje'
  if (day === addDays(t, 1)) return 'Amanhã'
  const w = wdLong.format(asUTC(day))
  return w.charAt(0).toUpperCase() + w.slice(1)
}
export const fullDate = (day: string) => `${longDay(day)}, ${dayMonth.format(asUTC(day))}`

export const hhmm = (t: string | null) => (t ?? '').slice(0, 5)

/** Expediente efetivo de um dia, ou null se fechado. */
export function hoursFor(day: string, weekly: WeeklyHour[], overrides: DayOverride[]) {
  const o = overrides.find((x) => x.day === day)
  const w = weekly.find((x) => x.weekday === weekday(day))
  if (o) return o.is_closed ? null : { open: hhmm(o.open_time), close: hhmm(o.close_time), special: true }
  if (!w || !w.is_open) return null
  return { open: hhmm(w.open_time), close: hhmm(w.close_time), special: false }
}

export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

/** Resumo do expediente semanal, ex.: "Terça a sábado, 09:00 às 18:00". */
export function weeklySummary(weekly: WeeklyHour[]) {
  const open = weekly.filter((w) => w.is_open).sort((a, b) => a.weekday - b.weekday)
  if (!open.length) return 'Fechado no momento.'
  const same = open.every((w) => w.open_time === open[0].open_time && w.close_time === open[0].close_time)
  const contiguous = open.every((w, i) => i === 0 || w.weekday === open[i - 1].weekday + 1)
  const hours = `${hhmm(open[0].open_time)} às ${hhmm(open[0].close_time)}`
  if (same && contiguous && open.length > 1)
    return `${WEEKDAYS[open[0].weekday]} a ${WEEKDAYS[open[open.length - 1].weekday].toLowerCase()}, ${hours}`
  return open.map((w) => `${WEEKDAYS[w.weekday]} ${hhmm(w.open_time)}–${hhmm(w.close_time)}`).join('; ')
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Backend falso, só para a PRÉVIA (npm run build:demo). Imita o pedaço do
 * Supabase que o app usa, com dados de exemplo em memória, e aplica as
 * mesmas regras do banco (expediente, conflito, limite de 3 horários).
 * Nunca é usado na versão real.
 */
type Row = Record<string, any>
type Listener = (p: { eventType: string; new: Row }) => void

const SP = -3 // São Paulo, UTC-3
const ymd = (d: Date) => new Date(d.getTime() + SP * 3600e3).toISOString().slice(0, 10)
const addDays = (day: string, n: number) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const at = (day: string, hm: string) => new Date(`${day}T${hm.slice(0, 5)}:00-03:00`).toISOString()
const dow = (day: string) => new Date(day + 'T12:00:00Z').getUTCDay()
const uid = () => Math.random().toString(16).slice(2, 10) + '-demo-' + Date.now().toString(16)
const plus = (iso: string, min: number) => new Date(new Date(iso).getTime() + min * 60e3).toISOString()

function seed() {
  const today = ymd(new Date())
  const services = [
    ['Corte', 'Tesoura ou máquina, finalizado com pomada.', 45, 4000],
    ['Barba', 'Toalha quente, navalha e balm.', 30, 3000],
    ['Corte + Barba', 'O combo completo.', 75, 6500],
    ['Pezinho', 'Acabamento do contorno.', 15, 1500],
    ['Sobrancelha', 'Limpeza na navalha.', 15, 1500],
  ].map(([name, description, duration_min, price_cents], i) => ({ id: 'svc' + i, name, description, duration_min, price_cents, active: true, sort: i + 1 }))
  const weekly = [0, 1, 2, 3, 4, 5, 6].map((w) => ({ weekday: w, is_open: w >= 2, open_time: '10:00:00', close_time: '18:00:00' }))
  const people: [string, string, string | null][] = [
    ['c-rafael', 'Rafael Souza', '+5511987650001'], ['c-diego', 'Diego Lima', '+5511987650002'],
    ['c-marcos', 'Marcos Prado', null], ['c-thiago', 'Thiago Reis', '+5511987650004'],
    ['c-joao', 'João Pedro Alves', '+5511987650005'], ['c-bruno', 'Bruno Costa', '+5511987650006'],
    ['c-vitor', 'Vitor Hugo', '+5511987650007'], ['c-caio', 'Caio Martins', null],
    ['c-henrique', 'Henrique Dias', '+5511987650009'], ['c-lucas', 'Lucas Andrade', '+5511987650010'],
  ]
  const profiles: Row[] = [
    { id: 'barber', name: 'Felipe', email: 'barbeiro@felipex.app', role: 'barber', phone: null, reminders: false },
    ...people.map(([id, name, phone]) => ({ id, name, email: id.slice(2) + '@email.com', role: 'client', phone, reminders: true })),
  ]
  const bk = (client: string, svc: number, day: string, hm: string, status: string) => {
    const s = services[svc]; const starts = at(day, hm)
    return { id: uid(), client_id: client, service_id: s.id, service_name: s.name, price_cents: s.price_cents, starts_at: starts, ends_at: plus(starts, s.duration_min as number), status, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }
  }
  // histórico: ~70 dias de atendimentos (pseudoaleatório, sempre igual)
  let seedN = 7
  const rnd = () => { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647 }
  const bookings: Row[] = []
  const regulars = ['c-rafael', 'c-diego', 'c-thiago', 'c-joao', 'c-bruno', 'c-vitor', 'c-henrique', 'c-lucas']
  for (let i = -70; i < 0; i++) {
    const d = addDays(today, i)
    if (dow(d) < 2) continue
    const times = ['10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'].filter(() => rnd() < 0.6)
    for (const hm of times) {
      const pool = i < -50 ? [...regulars, 'c-marcos', 'c-caio'] : regulars
      const svc = [0, 0, 0, 1, 2, 2, 3, 4][Math.floor(rnd() * 8)]
      bookings.push(bk(pool[Math.floor(rnd() * pool.length)], svc, d, hm, rnd() < 0.08 ? 'cancelled' : 'confirmed'))
    }
  }
  // Lucas (cliente da prévia): último corte há 3 semanas, nenhum marcado.
  bookings.push(bk('c-lucas', 0, addDays(today, -21) , '15:00', 'confirmed'))
  // próximos dias abertos
  const open: string[] = []
  for (let i = 0; open.length < 4 && i < 14; i++) { const d = addDays(today, i); if (dow(d) >= 2) open.push(d) }
  bookings.push(
    bk('c-thiago', 0, open[0], '10:00', 'confirmed'),
    bk('c-rafael', 2, open[0], '15:00', 'pending'),
    bk('c-diego', 1, open[1], '11:30', 'pending'),
    bk('c-bruno', 1, open[1], '14:00', 'confirmed'),
  )
  // um dia lotado, para mostrar a lista de espera
  const full = open[2]
  ;['10:00', '11:30', '13:00', '14:30', '16:00'].forEach((hm, i) => bookings.push(bk(regulars[i], 2, full, hm, 'confirmed')))
  bookings.push(bk('c-vitor', 1, full, '17:30', 'confirmed'))
  const live = bookings.filter((b) => b.status !== 'pending' || new Date(b.starts_at).getTime() > Date.now() + 30 * 60e3)
  return {
    services, weekly_hours: weekly, profiles, bookings: live,
    waitlist: [{ id: uid(), client_id: 'c-lucas', day: full, service_id: 'svc0', notified_at: null, created_at: new Date().toISOString() }],
    gallery: [],
    day_overrides: [{ day: open[3], is_closed: false, open_time: '10:00:00', close_time: '14:00:00', note: 'Fecha mais cedo' }],
    shop_settings: [{ id: true, name: 'Felipex', whatsapp: '+5511949188441', instagram: 'felipexxcorts_', address: 'Av. Paulista, 1000, Bela Vista, São Paulo', about: 'Barbearia de um barbeiro só: quem te atende é sempre o mesmo profissional, do começo ao fim. Corte clássico ou degradê, barba na toalha quente e navalha, sem pressa e com hora marcada, para você não esperar.' }],
  } as Record<string, Row[]>
}

const db = seed()
let session: Row | null = null
const authListeners = new Set<(e: string, s: Row | null) => void>()
const rt = new Set<Listener>()
const emit = (eventType: string, row: Row) => rt.forEach((l) => setTimeout(() => l({ eventType, new: { ...row } }), 120))
const delay = <T,>(v: T, ms = 160) => new Promise<T>((r) => setTimeout(() => r(v), ms))
const err = (message: string) => ({ data: null, error: { message } })
const me = () => (session ? db.profiles.find((p) => p.id === session!.user.id) : null)

function hoursFor(day: string) {
  const o = db.day_overrides.find((x) => x.day === day)
  const w = db.weekly_hours.find((x) => x.weekday === dow(day))!
  if (o) return o.is_closed ? null : [o.open_time, o.close_time]
  return w.is_open ? [w.open_time, w.close_time] : null
}
const active = (b: Row) => b.status === 'pending' || b.status === 'confirmed'
const overlaps = (a0: string, a1: string, b0: string, b1: string) => a0 < b1 && b0 < a1

function slots(day: string, serviceId: string) {
  const s = db.services.find((x) => x.id === serviceId && x.active)
  const h = hoursFor(day); const today = ymd(new Date())
  if (!s || !h || day < today || day > addDays(today, 45)) return []
  const out: string[] = []
  for (let t = at(day, h[0]); plus(t, s.duration_min) <= at(day, h[1]); t = plus(t, 30)) {
    const end = plus(t, s.duration_min)
    if (new Date(t).getTime() <= Date.now() + 20 * 60e3) continue
    if (db.bookings.some((b) => active(b) && overlaps(b.starts_at, b.ends_at, t, end))) continue
    out.push(t)
  }
  return out
}

function setStatus(b: Row, status: string) { b.status = status; b.updated_at = new Date().toISOString(); emit('UPDATE', b) }

const rpc = async (name: string, a: Row) => {
  const u = me()
  switch (name) {
    case 'get_available_slots': return delay({ data: slots(a.p_day, a.p_service_id).map((slot) => ({ slot })), error: null })
    case 'request_booking': {
      if (!u) return err('Entre na sua conta para reservar.')
      const s = db.services.find((x) => x.id === a.p_service_id && x.active)
      if (!s) return err('Esse serviço não está mais disponível.')
      if (db.bookings.filter((b) => b.client_id === u.id && active(b) && b.starts_at > new Date().toISOString()).length >= 3)
        return err('Você já tem 3 horários marcados. Cancele um para marcar outro.')
      const iso = new Date(a.p_starts_at).toISOString()
      if (!slots(ymd(new Date(iso)), s.id).includes(iso)) return err('Esse horário acabou de ser ocupado. Escolha outro.')
      const b = { id: uid(), client_id: u.id, service_id: s.id, service_name: s.name, price_cents: s.price_cents, starts_at: iso, ends_at: plus(iso, s.duration_min), status: 'pending', created_at: new Date().toISOString(), updated_at: new Date().toISOString() }
      db.bookings.push(b); emit('INSERT', b)
      // Na prévia, o "barbeiro" confirma sozinho alguns segundos depois.
      setTimeout(() => { if (b.status === 'pending' && me()?.role === 'client') setStatus(b, 'confirmed') }, 7000)
      return delay({ data: { ...b }, error: null }, 450)
    }
    case 'cancel_my_booking': {
      const b = db.bookings.find((x) => x.id === a.p_id && x.client_id === u?.id && active(x))
      if (!b) return err('Não foi possível cancelar esse horário.')
      setStatus(b, 'cancelled'); return delay({ data: { ...b }, error: null })
    }
    case 'set_booking_status': {
      if (u?.role !== 'barber') return err('Acesso negado.')
      const b = db.bookings.find((x) => x.id === a.p_id && active(x))
      if (!b) return err('Esse horário já foi atualizado.')
      setStatus(b, a.p_status); return delay({ data: { ...b }, error: null })
    }
  }
  return err('Função desconhecida.')
}

class Query implements PromiseLike<any> {
  private filters: ((r: Row) => boolean)[] = []
  private sorts: [string, boolean][] = []
  private max = Infinity
  private one = false
  private embed = false
  private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select'
  private payload: Row | null = null
  constructor(private table: string) {}
  select(cols = '*') { this.embed = cols.includes('profiles('); return this }
  eq(c: string, v: any) { this.filters.push((r) => r[c] === v); return this }
  gte(c: string, v: any) { this.filters.push((r) => r[c] >= v); return this }
  lt(c: string, v: any) { this.filters.push((r) => r[c] < v); return this }
  in(c: string, v: any[]) { this.filters.push((r) => v.includes(r[c])); return this }
  order(c: string, o?: { ascending?: boolean }) { this.sorts.push([c, o?.ascending !== false]); return this }
  limit(n: number) { this.max = n; return this }
  single() { this.one = true; return this }
  insert(r: Row) { this.op = 'insert'; this.payload = r; return this }
  update(r: Row) { this.op = 'update'; this.payload = r; return this }
  upsert(r: Row) { this.op = 'upsert'; this.payload = r; return this }
  delete() { this.op = 'delete'; return this }

  private allowed(r: Row) {
    const u = me()
    if (this.table === 'bookings' || this.table === 'waitlist') return !!u && (u.role === 'barber' || r.client_id === u.id)
    if (this.table === 'profiles') return !!u && (u.role === 'barber' || r.id === u.id)
    if (this.table === 'services') return r.active || u?.role === 'barber'
    return true
  }
  private run() {
    const rows = db[this.table] ?? []
    const isBarber = me()?.role === 'barber'
    if (this.op === 'select') {
      let out = rows.filter((r) => this.allowed(r) && this.filters.every((f) => f(r))).map((r) => ({ ...r }))
      for (const [c, asc] of [...this.sorts].reverse()) out.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1))
      out = out.slice(0, this.max)
      if (this.embed) out.forEach((r) => { const p = db.profiles.find((x) => x.id === r.client_id); r.profiles = p ? { name: p.name, email: p.email, phone: p.phone } : null })
      if (this.one) return out[0] ? { data: out[0], error: null } : err('not found')
      return { data: out, error: null }
    }
    // escrita: só o barbeiro, exceto o próprio nome no perfil
    if (this.table === 'profiles' && this.op === 'update') {
      const u = me(); if (!u) return err('Acesso negado.')
      for (const k of ['name', 'phone', 'reminders']) if (k in this.payload!) u[k] = this.payload![k]
      return { data: null, error: null }
    }
    if (this.table === 'waitlist') {
      const u = me(); if (!u) return err('Acesso negado.')
      if (this.op === 'insert') {
        if (db.waitlist.some((w) => w.client_id === u.id && w.day === this.payload!.day)) return err('Você já está na lista desse dia.')
        db.waitlist.push({ id: uid(), client_id: u.id, notified_at: null, created_at: new Date().toISOString(), ...this.payload })
      }
      if (this.op === 'delete') db.waitlist = db.waitlist.filter((r) => !(r.client_id === u.id && this.filters.every((f) => f(r))))
      return { data: null, error: null }
    }
    if (!isBarber) return err('Acesso negado.')
    const p = this.payload ?? {}
    if (this.table === 'weekly_hours' || this.table === 'day_overrides') {
      for (const k of ['open_time', 'close_time']) if (typeof p[k] === 'string' && p[k].length === 5) p[k] += ':00'
    }
    if (this.op === 'insert') rows.push({ id: uid(), ...p })
    if (this.op === 'upsert') { const i = rows.findIndex((r) => r.day === p.day); if (i >= 0) rows[i] = { ...rows[i], ...p }; else rows.push({ ...p }) }
    if (this.op === 'update') rows.filter((r) => this.filters.every((f) => f(r))).forEach((r) => Object.assign(r, p))
    if (this.op === 'delete') db[this.table] = rows.filter((r) => !this.filters.every((f) => f(r)))
    return { data: null, error: null }
  }
  then<A, B>(ok?: ((v: any) => A | PromiseLike<A>) | null, bad?: ((e: any) => B | PromiseLike<B>) | null) {
    return delay(this.run(), 140).then(ok, bad)
  }
}

function signInAs(profile: Row) {
  session = { access_token: 'demo', user: { id: profile.id, email: profile.email } }
  authListeners.forEach((l) => l('SIGNED_IN', session))
}

const photos = new Map<string, string>()

export const demoClient = {
  from: (t: string) => new Query(t),
  storage: {
    from: () => ({
      upload: async (path: string, file: Blob) => {
        if (me()?.role !== 'barber') return err('Acesso negado.')
        photos.set(path, URL.createObjectURL(file)); return delay({ data: { path }, error: null }, 300)
      },
      remove: async (paths: string[]) => { paths.forEach((x) => photos.delete(x)); return { data: null, error: null } },
      getPublicUrl: (path: string) => ({ data: { publicUrl: photos.get(path) ?? '' } }),
    }),
  },
  rpc,
  auth: {
    getSession: async () => ({ data: { session } }),
    onAuthStateChange: (cb: (e: string, s: Row | null) => void) => {
      authListeners.add(cb)
      return { data: { subscription: { unsubscribe: () => authListeners.delete(cb) } } }
    },
    signInWithPassword: async ({ email }: { email: string }) => {
      let p = db.profiles.find((x) => x.email === email)
      if (!p) { p = { id: uid(), name: email.split('@')[0], email, role: 'client', phone: null, reminders: true }; db.profiles.push(p) }
      await delay(0, 400); signInAs(p); return { data: { session }, error: null }
    },
    signUp: async ({ email, options }: { email: string; options?: { data?: { name?: string } } }) => {
      const p = { id: uid(), name: options?.data?.name || 'Cliente', email, role: 'client', phone: null, reminders: true }
      db.profiles.push(p); await delay(0, 500); signInAs(p); return { data: { session }, error: null }
    },
    signInWithOAuth: async () => {
      await delay(0, 500); signInAs(db.profiles.find((p) => p.id === 'c-lucas')!); return { data: {}, error: null }
    },
    signOut: async () => { session = null; authListeners.forEach((l) => l('SIGNED_OUT', null)); return { error: null } },
    resetPasswordForEmail: async () => delay({ data: {}, error: null }, 400),
    updateUser: async () => ({ data: {}, error: null }),
  },
  channel: () => {
    const ls: Listener[] = []
    const ch = { on: (_t: string, _f: unknown, cb: Listener) => { ls.push(cb); return ch }, subscribe: () => { ls.forEach((l) => rt.add(l)); return ch }, _ls: ls }
    return ch
  },
  removeChannel: async (ch: { _ls: Listener[] }) => { ch._ls.forEach((l) => rt.delete(l)) },
}

/** Troca rápida de papel na prévia. */
export const demo = {
  asClient: () => signInAs(db.profiles.find((p) => p.id === 'c-lucas')!),
  asBarber: () => signInAs(db.profiles.find((p) => p.id === 'barber')!),
  role: () => me()?.role ?? null,
}

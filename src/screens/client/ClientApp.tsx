import { AnimatePresence, m } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { IconCalendar, IconScissors, IconShop, IconUser } from '../../components/Icons'
import { Sheet } from '../../components/Sheet'
import { TabBar } from '../../components/TabBar'
import { useToast } from '../../components/Toast'
import { api } from '../../lib/api'
import { useCached } from '../../lib/cache'
import { supabase } from '../../lib/supabase'
import { addDays, dayOf, fullDate, hoursFor, timeOf, todaySP } from '../../lib/time'
import type { Booking, Profile, Service, WaitEntry } from '../../lib/types'
import { Account } from '../Account'
import { About } from './About'
import { BookingFlow } from './BookingFlow'
import { Home } from './Home'
import { MyBookings } from './MyBookings'

type Tab = 'home' | 'bookings' | 'shop' | 'account'
type Pick = { service: Service; day?: string; slot?: string }
export type Suggestion = { service: Service; day: string; slot: string }

export function ClientApp({ profile, onProfile }: { profile: Profile; onProfile: (p: Profile) => void }) {
  const [tab, setTab] = useState<Tab>('home')
  const [picked, setPicked] = useState<Pick | null>(null)
  const [flyer, setFlyer] = useState<{ from: DOMRect; to: DOMRect } | null>(null)
  const toast = useToast()

  const services = useCached('services', () => api.services())
  const weekly = useCached('weekly', api.weekly)
  const overrides = useCached('overrides', () => api.overrides(todaySP()))
  const shop = useCached('shop', api.shop)

  const [mine, setMine] = useState<Booking[]>()
  const loadMine = useCallback(() => api.myBookings().then(setMine).catch(() => {}), [])
  useEffect(() => { void loadMine() }, [loadMine])

  // Aviso em tempo real quando o barbeiro responde.
  const mineRef = useRef(mine); mineRef.current = mine
  useEffect(() => {
    const ch = supabase.channel('my-bookings')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings', filter: `client_id=eq.${profile.id}` }, (p) => {
        const b = p.new as Booking
        const when = `${fullDate(dayOf(b.starts_at)).toLowerCase()}, ${timeOf(b.starts_at)}`
        if (b.status === 'confirmed') toast(`Confirmado: ${when}. Até lá!`)
        if (b.status === 'declined') toast(`O barbeiro não pode atender ${when}. Escolha outro horário.`, 'error')
        if (b.status === 'cancelled' && mineRef.current?.find((x) => x.id === b.id)?.status !== 'cancelled')
          toast(`Seu horário de ${when} foi cancelado.`, 'error')
        void loadMine()
      })
      .subscribe()
    return () => { void supabase.removeChannel(ch) }
  }, [profile.id, loadMine, toast])

  // Lista de espera e "de novo?": procuram o próximo horário livre.
  const [wait, setWait] = useState<WaitEntry[]>()
  const loadWait = useCallback(() => api.myWaitlist().then(setWait).catch(() => {}), [])
  useEffect(() => { void loadWait() }, [loadWait])
  const [freed, setFreed] = useState<Suggestion[]>([])
  const [repeat, setRepeat] = useState<Suggestion | null>(null)

  const next = useMemo(() => (mine ?? [])
    .filter((b) => (b.status === 'pending' || b.status === 'confirmed') && new Date(b.starts_at).getTime() > Date.now())
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0], [mine])

  useEffect(() => {
    if (!services.data || !wait) return
    let alive = true
    Promise.all(wait.map(async (w) => {
      const s = services.data!.find((x) => x.id === w.service_id)
      if (!s) return null
      const list = await api.slots(w.day, s.id).catch(() => [])
      return list[0] ? { service: s, day: w.day, slot: list[0] } : null
    })).then((r) => alive && setFreed(r.filter(Boolean) as Suggestion[]))
    return () => { alive = false }
  }, [wait, services.data, mine])

  const lastDone = useMemo(() => (mine ?? [])
    .filter((b) => b.status === 'confirmed' && new Date(b.starts_at).getTime() < Date.now())
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0], [mine])

  useEffect(() => {
    const s = lastDone && services.data?.find((x) => x.id === lastDone.service_id)
    if (!s || next || !weekly.data) { setRepeat(null); return }
    let alive = true
    ;(async () => {
      const t = todaySP()
      for (let i = 0; i < 14 && alive; i++) {
        const d = addDays(t, i)
        if (!hoursFor(d, weekly.data!, overrides.data ?? [])) continue
        const list = await api.slots(d, s.id).catch(() => [])
        if (list[0]) { if (alive) setRepeat({ service: s, day: d, slot: list[0] }); return }
      }
    })()
    return () => { alive = false }
  }, [lastDone, next, services.data, weekly.data, overrides.data])

  const pendingCount = (mine ?? []).filter((b) => b.status === 'pending' && new Date(b.starts_at).getTime() > Date.now()).length

  const onBooked = (b: Booking, from: DOMRect) => {
    void loadMine()
    // se estava na lista de espera desse dia, sai dela
    const w = wait?.find((x) => x.day === dayOf(b.starts_at))
    if (w) void api.leaveWaitlist(w.id).then(loadWait)
    const target = document.querySelector('.tabbar__item:nth-child(2)')
    if (target) setFlyer({ from, to: target.getBoundingClientRect() })
  }

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <m.main key={tab} className="screen"
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
          {tab === 'home' && <Home name={profile.name} services={services.data} next={next} shop={shop.data}
            repeat={repeat} freed={freed}
            onPick={(s) => setPicked({ service: s })} onSuggestion={(x) => setPicked(x)}
            onOpenBookings={() => setTab('bookings')} onOpenShop={() => setTab('shop')} />}
          {tab === 'bookings' && <MyBookings list={mine} onChanged={loadMine} onBook={() => setTab('home')}
            wait={wait} services={services.data} onWaitChanged={loadWait} />}
          {tab === 'shop' && <About shop={shop.data} weekly={weekly.data} overrides={overrides.data} />}
          {tab === 'account' && <Account profile={profile} onProfile={onProfile} />}
        </m.main>
      </AnimatePresence>

      <TabBar value={tab} onChange={setTab} tabs={[
        { key: 'home', label: 'Início', icon: <IconScissors /> },
        { key: 'bookings', label: 'Horários', icon: <IconCalendar />, badge: pendingCount },
        { key: 'shop', label: 'Barbearia', icon: <IconShop /> },
        { key: 'account', label: 'Conta', icon: <IconUser /> },
      ]} />

      <AnimatePresence>
        {picked && (
          <Sheet key="flow" label={`Agendar ${picked.service.name}`} onClose={() => { setPicked(null); void overrides.reload() }}>
            <BookingFlow service={picked.service} initialDay={picked.day} initialSlot={picked.slot}
              weekly={weekly.data ?? []} overrides={overrides.data ?? []}
              waitlist={wait ?? []} onWaitChanged={loadWait}
              shopWhatsapp={shop.data?.whatsapp ?? null}
              onClose={() => setPicked(null)} onBooked={onBooked} />
          </Sheet>
        )}
      </AnimatePresence>

      {flyer && <Flyer {...flyer} onDone={() => setFlyer(null)} />}
    </>
  )
}

/**
 * Movimento em curva: uma gota vermelha sai do botão e voa em arco até a
 * aba "Horários", mostrando para onde o pedido foi.
 */
function Flyer({ from, to, onDone }: { from: DOMRect; to: DOMRect; onDone: () => void }) {
  const x0 = from.left + from.width / 2, y0 = from.top + from.height / 2
  const x1 = to.left + to.width / 2, y1 = to.top + to.height / 2
  return (
    <m.span className="flyer" aria-hidden
      style={{ left: 0, top: 0 }}
      initial={{ x: x0, y: y0, scale: 1, opacity: 1 }}
      animate={{ x: x1, y: [y0, Math.min(y0, y1) - 160, y1], scale: [1, 1.5, 0.5], opacity: [1, 1, 0.9] }}
      transition={{ duration: 0.9, delay: 0.5, x: { duration: 0.9, delay: 0.5, ease: [0.4, 0, 0.6, 1] }, y: { duration: 0.9, delay: 0.5, ease: ['easeOut', 'easeIn'] } }}
      onAnimationComplete={onDone} />
  )
}

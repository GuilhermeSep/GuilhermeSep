import { AnimatePresence, m } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { IconCalendar, IconScissors, IconShop, IconUser } from '../../components/Icons'
import { Sheet } from '../../components/Sheet'
import { TabBar } from '../../components/TabBar'
import { useToast } from '../../components/Toast'
import { api } from '../../lib/api'
import { useCached } from '../../lib/cache'
import { supabase } from '../../lib/supabase'
import { dayOf, fullDate, timeOf, todaySP } from '../../lib/time'
import type { Booking, Profile, Service } from '../../lib/types'
import { Account } from '../Account'
import { About } from './About'
import { BookingFlow } from './BookingFlow'
import { Home } from './Home'
import { MyBookings } from './MyBookings'

type Tab = 'home' | 'bookings' | 'shop' | 'account'

export function ClientApp({ profile, onProfile }: { profile: Profile; onProfile: (p: Profile) => void }) {
  const [tab, setTab] = useState<Tab>('home')
  const [picked, setPicked] = useState<Service | null>(null)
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

  const next = useMemo(() => (mine ?? [])
    .filter((b) => (b.status === 'pending' || b.status === 'confirmed') && new Date(b.starts_at).getTime() > Date.now())
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0], [mine])

  const pendingCount = (mine ?? []).filter((b) => b.status === 'pending' && new Date(b.starts_at).getTime() > Date.now()).length

  const onBooked = (_b: Booking, from: DOMRect) => {
    void loadMine()
    const target = document.querySelector('.tabbar__item:nth-child(2)')
    if (target) setFlyer({ from, to: target.getBoundingClientRect() })
  }

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <m.main key={tab} className="screen"
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
          {tab === 'home' && <Home name={profile.name} services={services.data} next={next} shop={shop.data} onPick={setPicked} onOpenBookings={() => setTab('bookings')} onOpenShop={() => setTab('shop')} />}
          {tab === 'bookings' && <MyBookings list={mine} onChanged={loadMine} onBook={() => setTab('home')} />}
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
          <Sheet key="flow" label={`Agendar ${picked.name}`} onClose={() => { setPicked(null); void overrides.reload() }}>
            <BookingFlow service={picked} weekly={weekly.data ?? []} overrides={overrides.data ?? []}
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

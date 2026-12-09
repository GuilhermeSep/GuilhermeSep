import { AnimatePresence, m } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { IconCalendar, IconChart, IconSliders, IconTag, IconUser } from '../../components/Icons'
import { TabBar } from '../../components/TabBar'
import { useToast } from '../../components/Toast'
import { api } from '../../lib/api'
import { supabase } from '../../lib/supabase'
import type { Booking, Profile } from '../../lib/types'
import { Account } from '../Account'
import { Agenda } from './Agenda'
import { ServicesAdmin } from './ServicesAdmin'
import { HoursAdmin } from './HoursAdmin'
import { ShopAdmin } from './ShopAdmin'
import { GalleryAdmin } from './GalleryAdmin'
import { Summary } from './Summary'

type Tab = 'agenda' | 'summary' | 'services' | 'hours' | 'account'

/** Painel do barbeiro. Carregado só para quem tem papel de barbeiro. */
export default function BarberApp({ profile, onProfile }: { profile: Profile; onProfile: (p: Profile) => void }) {
  const [tab, setTab] = useState<Tab>('agenda')
  const [pending, setPending] = useState<Booking[]>()
  const [tick, setTick] = useState(0) // força recarregar a agenda do dia
  const toast = useToast()

  const loadPending = useCallback(() => api.pending().then(setPending).catch(() => {}), [])
  useEffect(() => { void loadPending() }, [loadPending])

  useEffect(() => {
    const ch = supabase.channel('all-bookings')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, (p) => {
        if (p.eventType === 'INSERT') {
          toast('Novo pedido de horário chegou.')
          navigator.vibrate?.(40)
        }
        void loadPending(); setTick((t) => t + 1)
      })
      .subscribe()
    return () => { void supabase.removeChannel(ch) }
  }, [loadPending, toast])

  const refresh = () => { void loadPending(); setTick((t) => t + 1) }

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <m.main key={tab} className="screen"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
          {tab === 'agenda' && <Agenda pending={pending} tick={tick} onChanged={refresh} />}
          {tab === 'summary' && <Summary />}
          {tab === 'services' && <ServicesAdmin />}
          {tab === 'hours' && <HoursAdmin />}
          {tab === 'account' && <Account profile={profile} onProfile={onProfile}><ShopAdmin /><GalleryAdmin /></Account>}
        </m.main>
      </AnimatePresence>
      <TabBar value={tab} onChange={setTab} tabs={[
        { key: 'agenda', label: 'Agenda', icon: <IconCalendar />, badge: pending?.length },
        { key: 'summary', label: 'Resumo', icon: <IconChart /> },
        { key: 'services', label: 'Preços', icon: <IconTag /> },
        { key: 'hours', label: 'Horários', icon: <IconSliders /> },
        { key: 'account', label: 'Conta', icon: <IconUser /> },
      ]} />
    </>
  )
}

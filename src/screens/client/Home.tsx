import { m } from 'motion/react'
import { IconPin, IconWhats } from '../../components/Icons'
import { StatusPill } from '../../components/StatusPill'
import { duration, firstName, mapsLink, price, whatsappLink } from '../../lib/format'
import { dayOf, fullDate, timeOf } from '../../lib/time'
import type { Booking, Service, Shop } from '../../lib/types'

export function Home({ name, services, next, shop, onPick, onOpenBookings, onOpenShop }: {
  name: string; services: Service[] | undefined; next: Booking | undefined; shop: Shop | undefined
  onPick: (s: Service) => void; onOpenBookings: () => void; onOpenShop: () => void
}) {
  return (
    <div className="page">
      <header className="hello">
        <div>
          <p className="muted">Olá,</p>
          <h1 className="serif hello__name">{firstName(name)}</h1>
        </div>
        {shop?.whatsapp && (
          <a className="icon-btn glass" href={whatsappLink(shop.whatsapp)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp da barbearia">
            <IconWhats />
          </a>
        )}
      </header>

      {next && (
        <m.button className="next glass glass--red" onClick={onOpenBookings}
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} whileTap={{ scale: 0.98 }}>
          <span className="next__label">Seu próximo horário</span>
          <span className="next__when serif">{fullDate(dayOf(next.starts_at))}, {timeOf(next.starts_at)}</span>
          <span className="next__meta">{next.service_name} <StatusPill status={next.status} /></span>
        </m.button>
      )}

      <h2 className="section-title">Escolha o serviço</h2>
      <ul className="services">
        {(services ?? Array.from({ length: 4 }, () => null)).map((s, i) =>
          s ? (
            <m.li key={s.id}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, type: 'spring', stiffness: 380, damping: 30 }}>
              <m.button className="service glass" onClick={() => onPick(s)} whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 700, damping: 30 }}>
                <m.div layoutId={`svc-${s.id}`} className="service__main">
                  <h3 className="service__name">{s.name}</h3>
                  {s.description && <p className="muted service__desc">{s.description}</p>}
                </m.div>
                <div className="service__side">
                  <span className="service__price">{price(s.price_cents)}</span>
                  <span className="muted service__dur">{duration(s.duration_min)}</span>
                </div>
              </m.button>
            </m.li>
          ) : (
            <li key={i} className="service glass skeleton" aria-hidden />
          ),
        )}
      </ul>
      {services && services.length === 0 && <p className="empty">Nenhum serviço disponível agora.</p>}

      {shop?.address && (
        <div className="addr-strip glass">
          <button className="addr-strip__text" onClick={onOpenShop}><IconPin /><span>{shop.address}</span></button>
          <a className="addr-strip__go" href={mapsLink(shop.address)} target="_blank" rel="noopener noreferrer">Como chegar</a>
        </div>
      )}
    </div>
  )
}

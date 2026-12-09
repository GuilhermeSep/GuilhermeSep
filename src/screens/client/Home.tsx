import { m } from 'motion/react'
import { IconPin, IconWhats } from '../../components/Icons'
import { StatusPill } from '../../components/StatusPill'
import { duration, firstName, mapsLink, price, whatsappLink } from '../../lib/format'
import { dayOf, fullDate, longDay, timeOf } from '../../lib/time'
import type { Booking, Service, Shop } from '../../lib/types'
import type { Suggestion } from './ClientApp'

export function Home({ name, services, next, shop, onPick, onOpenBookings, onOpenShop, repeat, freed, onSuggestion }: {
  name: string; services: Service[] | undefined; next: Booking | undefined; shop: Shop | undefined
  onPick: (s: Service) => void; onOpenBookings: () => void; onOpenShop: () => void
  repeat: Suggestion | null; freed: Suggestion[]; onSuggestion: (x: Suggestion) => void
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

      {freed.map((f) => (
        <m.button key={f.day} className="freed glass glass--red" onClick={() => onSuggestion(f)}
          initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}
          whileTap={{ scale: 0.98 }}>
          <span className="freed__tag">Vagou um horário</span>
          <span className="serif freed__when">{longDay(f.day)}, {timeOf(f.slot)}</span>
          <span className="muted small">{f.service.name}. Toque para reservar antes que alguém pegue.</span>
        </m.button>
      ))}

      {repeat && (
        <m.div className="again glass" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="again__text">
            <p className="serif again__title">{repeat.service.name} de novo?</p>
            <p className="muted small">Próximo horário livre: {longDay(repeat.day).toLowerCase()}, {timeOf(repeat.slot)}</p>
          </div>
          <m.button className="again__go" whileTap={{ scale: 0.94 }} onClick={() => onSuggestion(repeat)}>Reservar</m.button>
        </m.div>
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

import { m } from 'motion/react'
import { IconWhats } from '../../components/Icons'
import { price, whatsappLink } from '../../lib/format'
import { dayOf, fullDate, timeOf } from '../../lib/time'
import type { Booking } from '../../lib/types'

/** O momento final do fluxo (regra do pico e do fim): um ticket que "imprime". */
export function Ticket({ booking, whatsapp }: { booking: Booking; whatsapp: string | null }) {
  const code = booking.id.slice(0, 6).toUpperCase()
  const when = `${fullDate(dayOf(booking.starts_at))} às ${timeOf(booking.starts_at)}`
  return (
    <m.article className="ticket"
      initial={{ y: 60, rotate: -4, opacity: 0, scale: 0.9 }}
      animate={{ y: 0, rotate: 0, opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 240, damping: 18, mass: 0.9 }}>
      <div className="ticket__top">
        <m.h2 className="serif" initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.25, type: 'spring', stiffness: 380, damping: 14 }}>
          Pedido enviado
        </m.h2>
        <p>O barbeiro confirma em breve. Você recebe o aviso aqui no app.</p>
      </div>
      <div className="ticket__cut" aria-hidden />
      <dl className="ticket__body">
        <div><dt>Quando</dt><dd>{when}</dd></div>
        <div className="ticket__row">
          <div><dt>Serviço</dt><dd>{booking.service_name}</dd></div>
          <div><dt>Valor, pago na barbearia</dt><dd>{price(booking.price_cents)}</dd></div>
        </div>
        <div><dt>Código</dt><dd className="mono-num">#{code}</dd></div>
      </dl>
      {whatsapp && (
        <a className="ticket__whats" href={whatsappLink(whatsapp, `Oi! Acabei de pedir um horário pelo app: ${when}, ${booking.service_name} (#${code}).`)} target="_blank" rel="noopener noreferrer">
          <IconWhats /> Falar com a barbearia
        </a>
      )}
    </m.article>
  )
}

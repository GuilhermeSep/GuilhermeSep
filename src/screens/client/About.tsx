import { m } from 'motion/react'
import { useEffect, useState } from 'react'
import { Gallery } from '../../components/Gallery'
import { api } from '../../lib/api'
import { IconInsta, IconPin, IconRoute, IconWhats } from '../../components/Icons'
import { mapsLink, wazeLink, whatsappLink } from '../../lib/format'
import { hhmm, hoursFor, todaySP, weekday, WEEKDAYS } from '../../lib/time'
import type { DayOverride, GalleryItem, Shop, WeeklyHour } from '../../lib/types'

/** Parte institucional: quem é a barbearia, onde fica, quando abre, como falar. */
export function About({ shop, weekly, overrides }: { shop: Shop | undefined; weekly: WeeklyHour[] | undefined; overrides: DayOverride[] | undefined }) {
  const today = todaySP()
  const todayHours = weekly ? hoursFor(today, weekly, overrides ?? []) : undefined
  const todayNote = overrides?.find((o) => o.day === today)
  const order = [2, 3, 4, 5, 6, 0, 1]
  const special = (overrides ?? []).filter((o) => o.day >= today).slice(0, 3)
  const [photos, setPhotos] = useState<GalleryItem[]>()
  useEffect(() => { api.gallery().then(setPhotos).catch(() => setPhotos([])) }, [])

  return (
    <div className="page about">
      <header className="about__head">
        <h1 className="wordmark wordmark--sm">{shop?.name ?? 'Felipex'}</h1>
        {todayHours !== undefined && (
          <p className={`open-now ${todayHours ? 'is-open' : ''}`}>
            <span className="open-now__dot" />
            {todayHours ? `Aberto hoje, das ${todayHours.open} às ${todayHours.close}` : 'Fechado hoje'}
            {todayNote?.note ? `. ${todayNote.note}` : ''}
          </p>
        )}
      </header>

      {shop?.about && <p className="about__text">{shop.about}</p>}

      {photos && photos.length > 0 && (
        <section>
          <h2 className="section-title">Trabalhos</h2>
          <Gallery items={photos} />
        </section>
      )}

      {shop?.address && (
        <section className="where glass">
          <a className="where__map" href={mapsLink(shop.address)} target="_blank" rel="noopener noreferrer" aria-label="Abrir no Google Maps">
            <MiniMap />
          </a>
          <div className="where__body">
            <p className="where__addr"><IconPin /> {shop.address}</p>
            <div className="where__actions">
              <a className="press press--red" href={mapsLink(shop.address)} target="_blank" rel="noopener noreferrer">
                <span className="press__label"><IconRoute /> Como chegar</span>
              </a>
              <a className="press press--glass" href={wazeLink(shop.address)} target="_blank" rel="noopener noreferrer">
                <span className="press__label">Abrir no Waze</span>
              </a>
            </div>
          </div>
        </section>
      )}

      {weekly && (
        <section className="panel glass hours-list">
          <h2 className="serif">Horários</h2>
          <ul>
            {order.map((wd) => {
              const w = weekly.find((x) => x.weekday === wd)
              const isToday = weekday(today) === wd
              return (
                <li key={wd} className={isToday ? 'is-today' : ''}>
                  <span>{WEEKDAYS[wd]}{isToday && <small> hoje</small>}</span>
                  <span className={w?.is_open ? '' : 'muted'}>{w?.is_open ? `${hhmm(w.open_time)} às ${hhmm(w.close_time)}` : 'Fechado'}</span>
                </li>
              )
            })}
          </ul>
          {special.length > 0 && (
            <div className="hours-list__special">
              {special.map((o) => (
                <p key={o.day} className="small">
                  <strong>{new Date(o.day + 'T12:00:00Z').toLocaleDateString('pt-BR', { timeZone: 'UTC', day: 'numeric', month: 'short' })}:</strong>{' '}
                  {o.is_closed ? 'fechado' : `${hhmm(o.open_time)} às ${hhmm(o.close_time)}`}{o.note ? `, ${o.note.toLowerCase()}` : ''}
                </p>
              ))}
            </div>
          )}
        </section>
      )}

      {(shop?.whatsapp || shop?.instagram) && (
        <section className="talk">
          {shop.whatsapp && (
            <a className="talk__item glass" href={whatsappLink(shop.whatsapp)} target="_blank" rel="noopener noreferrer">
              <IconWhats /><span>WhatsApp</span>
            </a>
          )}
          {shop.instagram && (
            <a className="talk__item glass" href={`https://instagram.com/${shop.instagram}`} target="_blank" rel="noopener noreferrer">
              <IconInsta /><span>@{shop.instagram}</span>
            </a>
          )}
        </section>
      )}
    </div>
  )
}

/** Mapa ilustrado (não depende de serviço externo): ruas, quarteirões e o pino. */
function MiniMap() {
  return (
    <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="360" height="150" fill="#1b1818" />
      <g stroke="rgba(255,255,255,.07)" strokeWidth="14" fill="none" strokeLinecap="round">
        <path d="M-10 110 L370 40" /><path d="M60 -10 L120 170" /><path d="M250 -10 L210 170" /><path d="M-10 30 L180 70 L370 110" />
      </g>
      <g stroke="rgba(255,255,255,.12)" strokeWidth="1" fill="none" strokeDasharray="4 6">
        <path d="M-10 110 L370 40" /><path d="M-10 30 L180 70 L370 110" />
      </g>
      <path d="M90 140 C 140 110, 150 90, 178 78" stroke="#c11d27" strokeWidth="4" fill="none" strokeLinecap="round" strokeDasharray="1 9" />
      <m.g initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 12, delay: 0.25 }}>
        <ellipse cx="180" cy="76" rx="9" ry="3" fill="rgba(0,0,0,.5)" />
        <path d="M180 74 C 170 60, 166 54, 166 47 a14 14 0 0 1 28 0 c0 7 -4 13 -14 27z" fill="#d6262f" />
        <circle cx="180" cy="47" r="5" fill="#f6f1ef" />
      </m.g>
    </svg>
  )
}

import { m } from 'motion/react'
import type { ReactNode } from 'react'

export type Tab<K extends string> = { key: K; label: string; icon: ReactNode; badge?: number }

/** Barra flutuante em vidro; a pílula vermelha desliza até a aba tocada. */
export function TabBar<K extends string>({ tabs, value, onChange }: { tabs: Tab<K>[]; value: K; onChange: (k: K) => void }) {
  return (
    <nav className="tabbar glass" aria-label="Navegação">
      {tabs.map((t) => {
        const on = t.key === value
        return (
          <button key={t.key} className={`tabbar__item ${on ? 'is-on' : ''}`} onClick={() => onChange(t.key)} aria-current={on ? 'page' : undefined}>
            {on && <m.span layoutId="tab-pill" className="tabbar__pill" transition={{ type: 'spring', stiffness: 520, damping: 34 }} />}
            <span className="tabbar__icon">{t.icon}</span>
            <m.span className="tabbar__label" initial={false} animate={{ width: on ? 'auto' : 0, opacity: on ? 1 : 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 38 }}>
              {t.label}
            </m.span>
            {!!t.badge && <span className="tabbar__badge">{t.badge}</span>}
          </button>
        )
      })}
    </nav>
  )
}

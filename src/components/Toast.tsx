import { AnimatePresence, m } from 'motion/react'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

type T = { id: number; text: string; tone: 'ok' | 'error' }
const Ctx = createContext<(text: string, tone?: T['tone']) => void>(() => {})
export const useToast = () => useContext(Ctx)

export function ToastHost({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([])
  const push = useCallback((text: string, tone: T['tone'] = 'ok') => {
    const id = Date.now() + Math.random()
    setItems((xs) => [...xs.slice(-1), { id, text, tone }])
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 3800)
  }, [])
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        <AnimatePresence>
          {items.map((t) => (
            <m.div key={t.id} layout className={`toast glass toast--${t.tone}`}
              initial={{ y: -24, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -16, opacity: 0, transition: { duration: 0.18 } }}
              transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              onClick={() => setItems((xs) => xs.filter((x) => x.id !== t.id))}>
              {t.text}
            </m.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

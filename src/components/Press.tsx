import { m, type HTMLMotionProps } from 'motion/react'
import { useState, type PointerEvent } from 'react'

type Ripple = { id: number; x: number; y: number; size: number }

/**
 * Botão com resposta imediata ao toque (encolhe na hora) e onda que nasce
 * exatamente do ponto tocado (origem do toque).
 */
export function Press({ children, className = '', onPointerDown, variant = 'glass', ...rest }:
  HTMLMotionProps<'button'> & { variant?: 'glass' | 'red' | 'white' | 'ghost' }) {
  const [ripples, setRipples] = useState<Ripple[]>([])
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const size = Math.hypot(r.width, r.height) * 2
    const id = performance.now()
    setRipples((rs) => [...rs.slice(-2), { id, x: e.clientX - r.left, y: e.clientY - r.top, size }])
    onPointerDown?.(e)
  }
  return (
    <m.button
      type="button"
      whileTap={rest.disabled ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 700, damping: 30 }}
      className={`press press--${variant} ${className}`}
      onPointerDown={down}
      {...rest}
    >
      <span className="press__ripples" aria-hidden>
        {ripples.map((r) => (
          <m.span
            key={r.id}
            className="press__ripple"
            style={{ left: r.x - r.size / 2, top: r.y - r.size / 2, width: r.size, height: r.size }}
            initial={{ scale: 0, opacity: 0.35 }}
            animate={{ scale: 1, opacity: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            onAnimationComplete={() => setRipples((rs) => rs.filter((x) => x.id !== r.id))}
          />
        ))}
      </span>
      <span className="press__label">{children as React.ReactNode}</span>
    </m.button>
  )
}

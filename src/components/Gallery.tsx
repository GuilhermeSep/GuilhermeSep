import { AnimatePresence, m } from 'motion/react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { GalleryItem } from '../lib/types'

/** Grade de fotos dos cortes; a foto tocada abre grande a partir do próprio quadrado. */
export function Gallery({ items }: { items: GalleryItem[] }) {
  const [open, setOpen] = useState<GalleryItem | null>(null)
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [open])
  return (
    <>
      <ul className="gallery">
        {items.map((g, i) => (
          <m.li key={g.id} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: Math.min(i, 8) * 0.04 }}>
            <button className="gallery__tile" onClick={() => setOpen(g)} aria-label={g.caption ?? 'Ver foto'}>
              <m.img layoutId={`ph-${g.id}`} src={api.photoUrl(g.path)} alt={g.caption ?? 'Corte feito na barbearia'} loading="lazy" decoding="async" />
            </button>
          </m.li>
        ))}
      </ul>
      <AnimatePresence>
        {open && (
          <m.div className="lightbox" onClick={() => setOpen(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true">
            <m.img layoutId={`ph-${open.id}`} src={api.photoUrl(open.path)} alt={open.caption ?? ''} transition={{ type: 'spring', stiffness: 380, damping: 34 }} />
            {open.caption && <p className="lightbox__cap">{open.caption}</p>}
          </m.div>
        )}
      </AnimatePresence>
    </>
  )
}

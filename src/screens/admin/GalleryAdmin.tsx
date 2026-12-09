import { useEffect, useRef, useState } from 'react'
import { Press } from '../../components/Press'
import { useToast } from '../../components/Toast'
import { api } from '../../lib/api'
import { shrinkImage } from '../../lib/image'
import { errorText } from '../../lib/supabase'
import type { GalleryItem } from '../../lib/types'

/** O barbeiro envia fotos dos cortes direto do celular. */
export function GalleryAdmin() {
  const [items, setItems] = useState<GalleryItem[]>()
  const [busy, setBusy] = useState(false)
  const [caption, setCaption] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const toast = useToast()
  const load = () => api.gallery().then(setItems).catch(() => {})
  useEffect(() => { void load() }, [])

  async function onFiles(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    try {
      for (const f of Array.from(files).slice(0, 10)) {
        if (!/^image\//.test(f.type)) continue
        await api.addPhoto(await shrinkImage(f), caption.trim() || null)
      }
      setCaption(''); toast('Fotos publicadas na aba Barbearia.'); void load()
    } catch (e) { toast(errorText(e), 'error') } finally { setBusy(false); if (input.current) input.current.value = '' }
  }

  async function remove(g: GalleryItem) {
    try { await api.removePhoto(g); setItems((xs) => xs?.filter((x) => x.id !== g.id)) } catch (e) { toast(errorText(e), 'error') }
  }

  return (
    <section className="panel glass">
      <h2 className="serif">Fotos dos cortes</h2>
      <p className="muted small">Aparecem para os clientes na aba Barbearia. As fotos são reduzidas no celular antes de enviar.</p>
      <label className="field"><span>Legenda (opcional)</span><input value={caption} maxLength={80} onChange={(e) => setCaption(e.target.value)} placeholder="Ex.: Degradê com risco" /></label>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      <Press variant="white" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Enviando…' : 'Adicionar fotos'}</Press>
      {items && items.length > 0 && (
        <ul className="gallery gallery--admin">
          {items.map((g) => (
            <li key={g.id} className="gallery__tile">
              <img src={api.photoUrl(g.path)} alt={g.caption ?? ''} loading="lazy" />
              <button className="gallery__del" onClick={() => remove(g)} aria-label="Apagar foto">Apagar</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

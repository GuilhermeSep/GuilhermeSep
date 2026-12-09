import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Busca com cache local (stale-while-revalidate): a tela aparece na hora
 * com o último dado conhecido e atualiza em segundo plano.
 * Só use para dados públicos (serviços, horários, contato) — nada pessoal.
 */
export function useCached<T>(key: string, fetcher: () => Promise<T>) {
  const storageKey = 'fx:' + key
  const [data, setData] = useState<T | undefined>(() => {
    try { const raw = localStorage.getItem(storageKey); return raw ? (JSON.parse(raw) as T) : undefined } catch { return undefined }
  })
  const [error, setError] = useState<unknown>(null)
  const fetchRef = useRef(fetcher)
  fetchRef.current = fetcher

  const reload = useCallback(async () => {
    try {
      const fresh = await fetchRef.current()
      setData(fresh); setError(null)
      try { localStorage.setItem(storageKey, JSON.stringify(fresh)) } catch { /* cheio */ }
    } catch (e) { setError(e) }
  }, [storageKey])

  useEffect(() => { void reload() }, [reload])
  return { data, error, reload, setData }
}

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { demoClient } from '@backend-demo'

export const DEMO = import.meta.env.VITE_DEMO === '1'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const configError = DEMO ? null : !url || !key
  ? 'Configuração ausente: defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY.'
  : looksSecret(key)
    ? 'A chave configurada é secreta (service_role). Use a chave publishable.'
    : null

/** Trava de segurança: o app se recusa a rodar com uma chave secreta no navegador. */
function looksSecret(k: string) {
  if (k.startsWith('sb_secret_')) return true
  try {
    const payload = JSON.parse(atob(k.split('.')[1] ?? ''))
    return payload?.role === 'service_role'
  } catch {
    return false
  }
}

export const supabase: SupabaseClient = DEMO
  ? (demoClient as unknown as SupabaseClient)
  : createClient(configError ? 'https://invalid.local' : url, configError ? 'x' : key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    })

/** Mensagem legível para o usuário a partir de um erro do Supabase. */
export function errorText(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? ''
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.'
  if (/Email not confirmed/i.test(msg)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  if (/already registered|already exists/i.test(msg)) return 'Esse e-mail já tem conta. Entre com sua senha.'
  if (/Password should be|weak password/i.test(msg)) return 'Senha fraca. Use pelo menos 8 caracteres com letras e números.'
  if (/rate limit|too many/i.test(msg)) return 'Muitas tentativas. Aguarde um minuto e tente de novo.'
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Sem conexão. Verifique sua internet.'
  if (msg && /[áéíóúãõç]/i.test(msg)) return msg // mensagens já em português vindas do banco
  return 'Algo deu errado. Tente de novo.'
}

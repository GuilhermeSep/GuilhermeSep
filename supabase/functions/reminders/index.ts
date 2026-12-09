// Supabase Edge Function: envia lembretes de horário e avisos da lista de espera.
//
// Roda no servidor do Supabase, chamada a cada 15 minutos pelo pg_cron.
// Segredos (configurados com `supabase secrets set`, nunca no código):
//   RESEND_API_KEY   chave do Resend para enviar e-mails
//   REMINDER_FROM    remetente, ex.: "Felipex <agenda@seudominio.com>"
//   CRON_SECRET      senha que o pg_cron manda no cabeçalho x-cron-secret
//   APP_URL          endereço do app, ex.: https://felipex-agenda.netlify.app
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem no ambiente da função.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const TZ = 'America/Sao_Paulo'
const env = (k: string) => Deno.env.get(k) ?? ''
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })

const when = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

async function send(to: string, subject: string, text: string) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env('REMINDER_FROM'), to, subject, html: `<p style="font:16px/1.5 sans-serif">${esc(text).replace(/\n/g, '<br>')}</p>` }),
  })
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`)
}

async function reminders(kind: '24h' | '2h') {
  const now = Date.now()
  const [from, to] = kind === '24h' ? [now + 2 * 3600e3, now + 24 * 3600e3] : [now, now + 2 * 3600e3]
  const flag = kind === '24h' ? 'reminded_24h' : 'reminded_2h'
  const { data, error } = await db.from('bookings')
    .select('id, starts_at, service_name, profiles!inner(name, email, reminders)')
    .eq('status', 'confirmed').eq(flag, false)
    .gt('starts_at', new Date(from).toISOString()).lte('starts_at', new Date(to).toISOString())
  if (error) throw error
  let sent = 0
  for (const b of data ?? []) {
    const p = b.profiles as unknown as { name: string; email: string; reminders: boolean }
    if (p.reminders && p.email) {
      const text = kind === '24h'
        ? `Oi, ${p.name}! Amanhã tem ${b.service_name}: ${when(b.starts_at)}.\nSe não puder ir, cancele pelo app para liberar o horário: ${env('APP_URL')}`
        : `${p.name}, seu horário é daqui a pouco: ${when(b.starts_at)} (${b.service_name}). Até já!`
      await send(p.email, kind === '24h' ? 'Lembrete: seu horário é amanhã' : 'Seu horário é daqui a pouco', text)
      sent++
    }
    await db.from('bookings').update({ [flag]: true }).eq('id', b.id)
  }
  return sent
}

async function waitlist() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date())
  const { data, error } = await db.from('waitlist')
    .select('id, day, service_id, profiles!inner(name, email)').is('notified_at', null).gte('day', today)
  if (error) throw error
  let sent = 0
  for (const w of data ?? []) {
    const { data: slots } = await db.rpc('get_available_slots', { p_day: w.day, p_service_id: w.service_id })
    if (!slots?.length) continue
    const p = w.profiles as unknown as { name: string; email: string }
    await send(p.email, 'Vagou um horário!', `${p.name}, abriu horário no dia que você queria (${w.day.split('-').reverse().join('/')}).\nCorre para reservar: ${env('APP_URL')}`)
    await db.from('waitlist').update({ notified_at: new Date().toISOString() }).eq('id', w.id)
    sent++
  }
  return sent
}

Deno.serve(async (req) => {
  if (!env('CRON_SECRET') || req.headers.get('x-cron-secret') !== env('CRON_SECRET')) return new Response('forbidden', { status: 403 })
  try {
    const result = { day: await reminders('24h'), soon: await reminders('2h'), waitlist: await waitlist() }
    return Response.json(result)
  } catch (e) {
    console.error(e)
    return new Response('error', { status: 500 })
  }
})

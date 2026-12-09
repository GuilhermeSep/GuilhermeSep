import { supabase } from './supabase'
import type { Booking, DayOverride, GalleryItem, Service, Shop, WaitEntry, WeeklyHour } from './types'

const must = <T,>(r: { data: T | null; error: unknown }): T => { if (r.error) throw r.error; return r.data as T }

export const api = {
  services: async (all = false) => {
    let q = supabase.from('services').select('id,name,description,duration_min,price_cents,active,sort').order('sort').order('name')
    if (!all) q = q.eq('active', true)
    return must(await q) as Service[]
  },
  weekly: async () => must(await supabase.from('weekly_hours').select('*').order('weekday')) as WeeklyHour[],
  overrides: async (from: string) =>
    must(await supabase.from('day_overrides').select('day,is_closed,open_time,close_time,note').gte('day', from).order('day')) as DayOverride[],
  shop: async () => must(await supabase.from('shop_settings').select('name,whatsapp,instagram,address,about').single()) as Shop,

  slots: async (day: string, serviceId: string) =>
    (must(await supabase.rpc('get_available_slots', { p_day: day, p_service_id: serviceId })) as { slot: string }[]).map((r) => r.slot),
  request: async (serviceId: string, startsAt: string) =>
    must(await supabase.rpc('request_booking', { p_service_id: serviceId, p_starts_at: startsAt })) as Booking,
  cancelMine: async (id: string) => must(await supabase.rpc('cancel_my_booking', { p_id: id })) as Booking,

  myBookings: async () =>
    must(await supabase.from('bookings').select('*').order('starts_at', { ascending: false }).limit(40)) as Booking[],

  // barbeiro
  bookingsBetween: async (fromIso: string, toIso: string) =>
    must(await supabase.from('bookings').select('*, profiles(name,email)').gte('starts_at', fromIso).lt('starts_at', toIso)
      .in('status', ['pending', 'confirmed']).order('starts_at')) as Booking[],
  pending: async () =>
    must(await supabase.from('bookings').select('*, profiles(name,email)').eq('status', 'pending')
      .gte('starts_at', new Date().toISOString()).order('starts_at')) as Booking[],
  setStatus: async (id: string, status: 'confirmed' | 'declined' | 'cancelled') =>
    must(await supabase.rpc('set_booking_status', { p_id: id, p_status: status })) as Booking,

  history: async (fromIso: string) =>
    must(await supabase.from('bookings').select('*, profiles(name,email,phone)').gte('starts_at', fromIso).order('starts_at')) as Booking[],

  // lista de espera
  myWaitlist: async () => must(await supabase.from('waitlist').select('id,day,service_id,notified_at').order('day')) as WaitEntry[],
  joinWaitlist: async (day: string, serviceId: string) => { must(await supabase.from('waitlist').insert({ day, service_id: serviceId })) },
  leaveWaitlist: async (id: string) => { must(await supabase.from('waitlist').delete().eq('id', id)) },

  // galeria
  gallery: async () => must(await supabase.from('gallery').select('id,path,caption,sort,created_at').order('sort').order('created_at', { ascending: false })) as GalleryItem[],
  photoUrl: (path: string) => supabase.storage.from('gallery').getPublicUrl(path).data.publicUrl,
  addPhoto: async (file: Blob, caption: string | null) => {
    const path = `cortes/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
    const up = await supabase.storage.from('gallery').upload(path, file, { contentType: 'image/jpeg', cacheControl: '31536000' })
    if (up.error) throw up.error
    must(await supabase.from('gallery').insert({ path, caption }))
  },
  removePhoto: async (item: GalleryItem) => {
    await supabase.storage.from('gallery').remove([item.path])
    must(await supabase.from('gallery').delete().eq('id', item.id))
  },
}

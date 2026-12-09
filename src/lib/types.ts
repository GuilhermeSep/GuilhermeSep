export type Role = 'client' | 'barber'
export type Status = 'pending' | 'confirmed' | 'declined' | 'cancelled'

export interface Profile { id: string; name: string; email: string | null; role: Role; phone: string | null; reminders: boolean }
export interface WaitEntry { id: string; day: string; service_id: string; notified_at: string | null }
export interface GalleryItem { id: string; path: string; caption: string | null; sort: number; created_at: string }
export interface Service {
  id: string; name: string; description: string | null
  duration_min: number; price_cents: number; active: boolean; sort: number
}
export interface Booking {
  id: string; client_id: string; service_id: string | null; service_name: string
  price_cents: number; starts_at: string; ends_at: string; status: Status; created_at: string
  profiles?: { name: string; email: string | null; phone?: string | null } | null
}
export interface WeeklyHour { weekday: number; is_open: boolean; open_time: string; close_time: string }
export interface DayOverride {
  day: string; is_closed: boolean; open_time: string | null; close_time: string | null; note: string | null
}
export interface Shop { name: string; whatsapp: string | null; instagram: string | null; address: string | null; about: string | null }

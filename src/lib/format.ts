const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const price = (cents: number) => brl.format(cents / 100)
export const duration = (min: number) =>
  min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`
export const whatsappLink = (num: string, text?: string) =>
  `https://wa.me/${num.replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`
export const firstName = (name: string) => name.trim().split(/\s+/)[0]

/** Reduz a foto no próprio celular antes de enviar (envio rápido, galeria leve). */
export async function shrinkImage(file: File, max = 1400, quality = 0.82): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('Não foi possível ler a foto.'))), 'image/jpeg', quality))
}

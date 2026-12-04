/** Link publik halaman cek antrean untuk dibagikan ke pembeli (WhatsApp / QR). */
export function buyerLink(orderId: string): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  return `${origin}/antrean?order=${encodeURIComponent(orderId)}`
}

import { SITE_URL } from './api/client'

/** Link publik yang dibagikan ke pembeli untuk memantau antrean. */
export function orderLink(orderId: string): string {
  return `${SITE_URL}/antrean?order=${encodeURIComponent(orderId)}`
}

/** Link QR meja yang dicetak/ditempel di meja. */
export function qrLink(qrToken: string): string {
  return `${SITE_URL}/qr/${qrToken}`
}

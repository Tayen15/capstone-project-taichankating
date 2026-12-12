const GUEST_KEY = 'taichan.guest-token'

/** ID perangkat pembeli (pengganti login di alur QR meja), disimpan di localStorage. */
export function guestToken(): string {
  if (typeof localStorage === 'undefined') return crypto.randomUUID()
  const existing = localStorage.getItem(GUEST_KEY)
  if (existing) return existing
  const token = crypto.randomUUID()
  localStorage.setItem(GUEST_KEY, token)
  return token
}

/** UUID baru per klik "Pesan" — kirim ulang dengan nilai sama = pesanan yang sama. */
export const idempotencyKey = () => crypto.randomUUID()

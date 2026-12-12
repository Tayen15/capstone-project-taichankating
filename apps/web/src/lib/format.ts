import type { OrderSource, OrderStatus, OrderType } from './api/types'

export const num = (v: string | number | null | undefined): number => (v == null ? 0 : Number(v))

export const rupiah = (v: string | number | null | undefined): string =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(num(v))

export const number = (v: string | number | null | undefined): string =>
  new Intl.NumberFormat('id-ID').format(num(v))

export const percent = (v: number | null | undefined): string =>
  v == null ? '—' : `${v.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`

export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: 'Belum bayar',
  queued: 'Antre',
  processing: 'Diproses',
  ready: 'Siap',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
}

export const STATUS_BADGE: Record<OrderStatus, 'muted' | 'antre' | 'diproses' | 'siap' | 'selesai' | 'dibatalkan'> = {
  awaiting_payment: 'muted',
  queued: 'antre',
  processing: 'diproses',
  ready: 'siap',
  completed: 'selesai',
  cancelled: 'dibatalkan',
}

export const SOURCE_LABEL: Record<OrderSource, string> = {
  cashier: 'Kasir',
  whatsapp: 'WhatsApp',
  qr_table: 'QR Meja',
}

export const TYPE_LABEL: Record<OrderType, string> = {
  dine_in: 'Makan di sini',
  takeaway: 'Bungkus',
  gojek_pickup: 'Gojek pickup',
}

export const METHOD_LABEL = {
  cash: 'Tunai',
  qris_manual: 'QRIS kasir',
  gateway: 'QRIS online',
} as const

export const PAYMENT_STATUS_LABEL = {
  pending: 'Menunggu',
  paid: 'Lunas',
  failed: 'Gagal',
  expired: 'Kedaluwarsa',
  cancelled: 'Dibatalkan',
  refund_required: 'Perlu refund',
  refunded: 'Sudah refund',
} as const

const DATE_FMT = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const TIME_FMT = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
})

/** `2026-11-21` → `21 Nov 2026` (tanggal bisnis, tanpa konversi zona). */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return DATE_FMT.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`))
}

/** Waktu ISO UTC → jam WIB. */
export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return TIME_FMT.format(new Date(iso))
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return `${formatDate(iso)} ${formatTime(iso)}`
}

/** Tanggal bisnis hari ini (WIB) sebagai YYYY-MM-DD. */
export function todayWib(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
}

/** Geser tanggal bisnis; aman dari pergeseran zona waktu. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function minutesAgo(iso: string | null | undefined): string {
  if (!iso) return '—'
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (mins < 1) return 'baru saja'
  if (mins < 60) return `${mins} menit lalu`
  return `${Math.floor(mins / 60)} jam lalu`
}

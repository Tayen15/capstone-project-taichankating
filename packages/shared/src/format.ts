import { BUSINESS_TIMEZONE } from './domain.ts'

/** Pemisah ribuan titik, ditulis manual supaya hasilnya sama di semua runtime (ICU berbeda-beda). */
function groupThousands(value: number): string {
  return String(Math.abs(Math.round(value))).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** 25000 -> "Rp 25.000", -5000 -> "-Rp 5.000" */
export function formatRupiah(value: number): string {
  return `${value < 0 ? '-' : ''}Rp ${groupThousands(value)}`
}

/** Ringkas untuk sumbu grafik: 1250000 -> "1,3 jt" */
export function formatRupiahShort(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace('.', ',')} jt`
  if (Math.abs(value) >= 1_000) return `${Math.round(value / 1_000)} rb`
  return String(value)
}

/** Nomor antrean tampil 3 digit: 7 -> "#007". */
export function formatQueueNumber(value: number): string {
  return `#${String(value).padStart(3, '0')}`
}

const dateFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Tanggal bisnis (YYYY-MM-DD, WIB) dari sebuah waktu. */
export function toBusinessDate(at: Date = new Date()): string {
  return dateFmt.format(at)
}

const timeFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: BUSINESS_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** "21:14" dalam WIB. */
export function formatTime(at: Date | string): string {
  return timeFmt.format(typeof at === 'string' ? new Date(at) : at)
}

const longDateFmt = new Intl.DateTimeFormat('id-ID', {
  timeZone: BUSINESS_TIMEZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** "Jumat, 4 Desember 2026" */
export function formatLongDate(date: string | Date): string {
  const at = typeof date === 'string' ? new Date(`${date}T12:00:00+07:00`) : date
  return longDateFmt.format(at)
}

const shortDateFmt = new Intl.DateTimeFormat('id-ID', {
  timeZone: BUSINESS_TIMEZONE,
  day: 'numeric',
  month: 'short',
})

/** "4 Des" */
export function formatShortDate(date: string): string {
  return shortDateFmt.format(new Date(`${date}T12:00:00+07:00`))
}

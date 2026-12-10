/**
 * Nilai enum domain Taichan Kating. Satu sumber kebenaran untuk API (validasi, enum DB)
 * dan web (label UI). Nilai mengikuti apps/api/seed/DATA_DICTIONARY.md.
 */

export const MENU_CATEGORIES = ['sate', 'minuman', 'pelengkap', 'add_on'] as const
export type MenuCategory = (typeof MENU_CATEGORIES)[number]

export const ORDER_SOURCES = ['kasir', 'whatsapp', 'telegram'] as const
export type OrderSource = (typeof ORDER_SOURCES)[number]

export const ORDER_TYPES = ['makan_di_tempat', 'bungkus', 'pickup_gojek'] as const
export type OrderType = (typeof ORDER_TYPES)[number]

/** Alur status: antre -> diproses -> siap -> selesai. `dibatalkan` hanya dari antre/diproses. */
export const ORDER_STATUSES = ['antre', 'diproses', 'siap', 'selesai', 'dibatalkan'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

/** Status yang dihitung sebagai antrean aktif (untuk posisi antrean pembeli). */
export const ACTIVE_QUEUE_STATUSES = ['antre', 'diproses'] as const satisfies readonly OrderStatus[]

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  antre: ['diproses', 'dibatalkan'],
  diproses: ['siap', 'dibatalkan'],
  siap: ['selesai'],
  selesai: [],
  dibatalkan: [],
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_STATUS_TRANSITIONS[from].includes(to)
}

export const PAYMENT_METHODS = ['tunai', 'qris'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const PAYMENT_STATUSES = ['belum_bayar', 'lunas'] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export const SPICE_LEVELS = ['tidak_pedas', 'sedang', 'pedas', 'extra_pedas'] as const
export type SpiceLevel = (typeof SPICE_LEVELS)[number]

/** Checklist bumbu untuk pesanan bungkus / pickup. */
export const TAKEAWAY_CONDIMENTS = ['sambal', 'jeruk_nipis', 'bumbu_asin', 'bawang_goreng'] as const
export type TakeawayCondiment = (typeof TAKEAWAY_CONDIMENTS)[number]

export function isTakeaway(type: OrderType): boolean {
  return type === 'bungkus' || type === 'pickup_gojek'
}

/** Zona waktu bisnis. Jam buka 18.00-23.59 WIB, jadi satu hari bisnis = satu tanggal WIB. */
export const BUSINESS_TIMEZONE = 'Asia/Jakarta'

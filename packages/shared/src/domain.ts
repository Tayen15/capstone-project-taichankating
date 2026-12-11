/**
 * Nilai domain Taichan Kating. Satu sumber kebenaran untuk API (validasi, OpenAPI) dan web.
 *
 * Nilai kode mengikuti CHECK constraint di skema SQL (`apps/api/drizzle/0000_taichan_schema.sql`,
 * asal: `taichan_kating_full.sql`). Kode berbahasa Inggris; label Indonesia ada di `labels.ts`.
 */

export const ORDER_SOURCES = ['cashier', 'whatsapp', 'qr_table'] as const
export type OrderSource = (typeof ORDER_SOURCES)[number]

/** Kanal yang boleh membuat pesanan lewat `POST /v1/orders` (QR meja punya endpoint sendiri). */
export const STAFF_ORDER_SOURCES = ['cashier', 'whatsapp'] as const satisfies readonly OrderSource[]
export type StaffOrderSource = (typeof STAFF_ORDER_SOURCES)[number]

export const ORDER_TYPES = ['dine_in', 'takeaway', 'gojek_pickup'] as const
export type OrderType = (typeof ORDER_TYPES)[number]

/**
 * Status pesanan. Database tidak menyimpan status; status diturunkan dari kolom tahapan:
 * `cancelled_at` → `completed_at` → `ready_at` → `processing_at` → `queued_at` → belum ada.
 */
export const ORDER_STATUSES = [
  'awaiting_payment',
  'queued',
  'processing',
  'ready',
  'completed',
  'cancelled',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

/** Tahap yang boleh diatur manual oleh karyawan (`set_order_stage`). */
export const ORDER_STAGES = ['processing', 'ready', 'completed', 'cancelled'] as const
export type OrderStage = (typeof ORDER_STAGES)[number]

/** Status yang masih tampil di papan antrean. */
export const ACTIVE_QUEUE_STATUSES = [
  'queued',
  'processing',
  'ready',
] as const satisfies readonly OrderStatus[]

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStage[]> = {
  awaiting_payment: ['cancelled'],
  queued: ['processing', 'cancelled'],
  processing: ['ready', 'cancelled'],
  ready: ['completed'],
  completed: [],
  cancelled: [],
}

export function canTransition(from: OrderStatus, to: OrderStage): boolean {
  return ORDER_STATUS_TRANSITIONS[from].includes(to)
}

export interface OrderStageTimestamps {
  queuedAt: string | Date | null
  processingAt: string | Date | null
  readyAt: string | Date | null
  completedAt: string | Date | null
  cancelledAt: string | Date | null
}

/** Turunkan status dari kolom `*_at` (aturan sama dengan fungsi SQL `set_order_stage`). */
export function deriveOrderStatus(o: OrderStageTimestamps): OrderStatus {
  if (o.cancelledAt) return 'cancelled'
  if (o.completedAt) return 'completed'
  if (o.readyAt) return 'ready'
  if (o.processingAt) return 'processing'
  if (o.queuedAt) return 'queued'
  return 'awaiting_payment'
}

export const PAYMENT_METHODS = ['cash', 'qris_manual', 'gateway'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

/** Metode yang dikonfirmasi langsung oleh kasir (langsung lunas). */
export const MANUAL_PAYMENT_METHODS = [
  'cash',
  'qris_manual',
] as const satisfies readonly PaymentMethod[]

/** Status satu percobaan pembayaran, diturunkan dari kolom `*_at` tabel `payments`. */
export const PAYMENT_STATUSES = [
  'pending',
  'paid',
  'failed',
  'expired',
  'cancelled',
  'refund_required',
  'refunded',
] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export interface PaymentStageTimestamps {
  paidAt: string | Date | null
  failedAt: string | Date | null
  expiredAt: string | Date | null
  cancelledAt: string | Date | null
  refundRequiredAt: string | Date | null
  refundedAt: string | Date | null
}

export function derivePaymentStatus(p: PaymentStageTimestamps): PaymentStatus {
  if (p.refundedAt) return 'refunded'
  if (p.refundRequiredAt) return 'refund_required'
  if (p.paidAt) return 'paid'
  if (p.failedAt) return 'failed'
  if (p.expiredAt) return 'expired'
  if (p.cancelledAt) return 'cancelled'
  return 'pending'
}

export const USER_ROLES = ['owner', 'cashier'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const PAYMENT_EVENT_SOURCES = ['webhook', 'status_check', 'system', 'manual'] as const
export type PaymentEventSource = (typeof PAYMENT_EVENT_SOURCES)[number]

export const PAYMENT_EVENT_OUTCOMES = ['pending', 'paid', 'failed', 'expired', 'cancelled'] as const
export type PaymentEventOutcome = (typeof PAYMENT_EVENT_OUTCOMES)[number]

export const PAYMENT_EVENT_RESULTS = [
  'applied',
  'applied_late',
  'refund_required',
  'no_change',
  'ignored_stale',
  'ignored_final',
  'amount_mismatch',
  'invalid_signature',
  'unknown_payment',
] as const
export type PaymentEventResult = (typeof PAYMENT_EVENT_RESULTS)[number]

export const PAYMENT_ISSUE_TYPES = [
  'refund_required',
  'amount_mismatch',
  'invalid_signature',
  'unknown_payment',
] as const
export type PaymentIssueType = (typeof PAYMENT_ISSUE_TYPES)[number]

export const WA_DIRECTIONS = ['inbound', 'outbound'] as const
export type WaDirection = (typeof WA_DIRECTIONS)[number]

/** Intent hasil model AI untuk pesan WhatsApp masuk (CHECK `ck_wa_intent`). */
export const WA_INTENTS = ['ask_menu', 'place_order', 'check_queue', 'other'] as const
export type WaIntent = (typeof WA_INTENTS)[number]

export function isTakeaway(type: OrderType): boolean {
  return type === 'takeaway' || type === 'gojek_pickup'
}

/** Zona waktu bisnis. Jam buka 18.00–23.59 WIB, jadi satu hari bisnis = satu tanggal WIB. */
export const BUSINESS_TIMEZONE = 'Asia/Jakarta'

import type {
  OrderSource,
  OrderStatus,
  OrderType,
  PaymentEventResult,
  PaymentEventSource,
  PaymentIssueType,
  PaymentMethod,
  PaymentStatus,
  UserRole,
  WaDirection,
  WaIntent,
} from './domain.ts'

export const ORDER_SOURCE_LABEL: Record<OrderSource, string> = {
  cashier: 'Kasir',
  whatsapp: 'WhatsApp',
  qr_table: 'QR Meja',
}

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  dine_in: 'Makan di Tempat',
  takeaway: 'Bungkus',
  gojek_pickup: 'Pick-up Gojek',
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: 'Menunggu Bayar',
  queued: 'Antre',
  processing: 'Diproses',
  ready: 'Siap',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
}

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: 'Tunai',
  qris_manual: 'QRIS (kasir)',
  gateway: 'QRIS Online',
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: 'Menunggu',
  paid: 'Lunas',
  failed: 'Gagal',
  expired: 'Kedaluwarsa',
  cancelled: 'Dibatalkan',
  refund_required: 'Perlu Refund',
  refunded: 'Sudah Refund',
}

export const USER_ROLE_LABEL: Record<UserRole, string> = {
  owner: 'Owner',
  cashier: 'Kasir',
}

export const PAYMENT_EVENT_SOURCE_LABEL: Record<PaymentEventSource, string> = {
  webhook: 'Webhook',
  status_check: 'Cek Status',
  system: 'Sistem',
  manual: 'Manual',
}

export const PAYMENT_EVENT_RESULT_LABEL: Record<PaymentEventResult, string> = {
  applied: 'Diterapkan',
  applied_late: 'Diterapkan Terlambat',
  refund_required: 'Perlu Refund',
  no_change: 'Tidak Berubah',
  ignored_stale: 'Diabaikan (Kedaluwarsa)',
  ignored_final: 'Diabaikan (Sudah Final)',
  amount_mismatch: 'Nominal Tidak Cocok',
  invalid_signature: 'Signature Tidak Valid',
  unknown_payment: 'Pembayaran Tidak Dikenal',
}

export const PAYMENT_ISSUE_LABEL: Record<PaymentIssueType, string> = {
  refund_required: 'Perlu Refund',
  amount_mismatch: 'Nominal Tidak Cocok',
  invalid_signature: 'Signature Tidak Valid',
  unknown_payment: 'Pembayaran Tidak Dikenal',
}

export const WA_DIRECTION_LABEL: Record<WaDirection, string> = {
  inbound: 'Masuk',
  outbound: 'Keluar',
}

export const WA_INTENT_LABEL: Record<WaIntent, string> = {
  ask_menu: 'Tanya Menu',
  place_order: 'Pesan',
  check_queue: 'Cek Antrean',
  other: 'Lainnya',
}

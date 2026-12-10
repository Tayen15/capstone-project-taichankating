import type {
  ChatIntent,
  CheckoutStatus,
  GatewayPaymentStatus,
  MenuCategory,
  OrderSource,
  OrderStatus,
  OrderType,
  PaymentEventResult,
  PaymentEventSource,
  PaymentMethod,
  PaymentStatus,
  SpiceLevel,
  TakeawayCondiment,
  UserRole,
  WaDirection,
} from './domain.ts'

export const MENU_CATEGORY_LABEL: Record<MenuCategory, string> = {
  sate: 'Sate Taichan',
  minuman: 'Minuman',
  pelengkap: 'Pelengkap',
  add_on: 'Tambahan',
}

export const ORDER_SOURCE_LABEL: Record<OrderSource, string> = {
  kasir: 'Kasir',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  qr_meja: 'QR Meja',
}

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  makan_di_tempat: 'Makan di Tempat',
  bungkus: 'Bungkus',
  pickup_gojek: 'Pick-up Gojek',
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  antre: 'Antre',
  diproses: 'Diproses',
  siap: 'Siap',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
}

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  tunai: 'Tunai',
  qris: 'QRIS',
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  belum_bayar: 'Belum Bayar',
  lunas: 'Lunas',
}

export const SPICE_LEVEL_LABEL: Record<SpiceLevel, string> = {
  tidak_pedas: 'Tidak Pedas',
  sedang: 'Sedang',
  pedas: 'Pedas',
  extra_pedas: 'Extra Pedas',
}

export const TAKEAWAY_CONDIMENT_LABEL: Record<TakeawayCondiment, string> = {
  sambal: 'Sambal Taichan',
  jeruk_nipis: 'Jeruk Nipis',
  bumbu_asin: 'Bumbu Asin',
  bawang_goreng: 'Bawang Goreng',
}

export const USER_ROLE_LABEL: Record<UserRole, string> = {
  owner: 'Owner',
  kasir: 'Kasir',
}

export const CHECKOUT_STATUS_LABEL: Record<CheckoutStatus, string> = {
  menunggu_bayar: 'Menunggu Bayar',
  lunas: 'Lunas',
  kedaluwarsa: 'Kedaluwarsa',
  dibatalkan: 'Dibatalkan',
}

export const GATEWAY_PAYMENT_STATUS_LABEL: Record<GatewayPaymentStatus, string> = {
  pending: 'Menunggu',
  paid: 'Lunas',
  failed: 'Gagal',
  expired: 'Kedaluwarsa',
  cancelled: 'Dibatalkan',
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

export const WA_DIRECTION_LABEL: Record<WaDirection, string> = {
  inbound: 'Masuk',
  outbound: 'Keluar',
}

export const CHAT_INTENT_LABEL: Record<ChatIntent, string> = {
  pesan: 'Pesan',
  tanya_menu: 'Tanya Menu',
  tanya_harga: 'Tanya Harga',
  tanya_jam_buka: 'Tanya Jam Buka',
  cek_antrean: 'Cek Antrean',
  sapaan: 'Sapaan',
  di_luar_konteks: 'Di Luar Konteks',
}

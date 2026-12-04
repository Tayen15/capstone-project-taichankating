import type {
  MenuCategory,
  OrderSource,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  SpiceLevel,
  TakeawayCondiment,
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

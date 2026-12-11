import {
  MANUAL_PAYMENT_METHODS,
  ORDER_SOURCES,
  ORDER_STAGES,
  ORDER_STATUSES,
  ORDER_TYPES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  STAFF_ORDER_SOURCES,
} from '@taichan/shared'
import { Elysia, t } from 'elysia'
import {
  IsoDate,
  IsoDateTime,
  NullableDateTime,
  Paginated,
  PaginationQuery,
  Rupiah,
  tEnum,
  Uuid,
  WhatsappNumber,
} from '../../lib/schema.ts'

export const OrderSource = tEnum(ORDER_SOURCES, 'Kanal pesanan')
export const OrderType = tEnum(ORDER_TYPES, 'Jenis pesanan')
export const OrderStatus = tEnum(
  ORDER_STATUSES,
  'Diturunkan dari kolom tahapan: awaiting_payment (QR belum bayar) → queued → processing → ready → completed; atau cancelled',
)
export const OrderStage = tEnum(ORDER_STAGES, 'Tahap yang boleh diatur karyawan')
export const PaymentMethod = tEnum(
  PAYMENT_METHODS,
  'cash, qris_manual (dikonfirmasi kasir), gateway (QRIS online)',
)
export const PaymentStatus = tEnum(PAYMENT_STATUSES)

export const OrderItem = t.Object({
  id: Uuid(),
  menuId: Uuid(),
  menuName: t.String({ examples: ['Taichan Crispy'] }),
  category: t.String({ examples: ['Taichan'] }),
  quantity: t.Integer({ minimum: 1, maximum: 99 }),
  unitPrice: Rupiah,
  subtotal: Rupiah,
  note: t.Nullable(t.String()),
})

export const Payment = t.Object({
  id: Uuid(),
  method: PaymentMethod,
  status: PaymentStatus,
  amount: Rupiah,
  paymentUrl: t.Nullable(t.String({ description: 'Halaman bayar gateway (kalau ada)' })),
  qrContent: t.Nullable(t.String({ description: 'Isi QRIS untuk dirender jadi gambar QR' })),
  expiresAt: NullableDateTime,
  createdAt: IsoDateTime,
  paidAt: NullableDateTime,
})

export const CondimentCheck = t.Object({
  condimentId: Uuid(),
  name: t.String({ examples: ['Sambal'] }),
  packedAt: NullableDateTime,
})

export const Order = t.Object(
  {
    id: Uuid(),
    businessDate: IsoDate,
    queueNumber: t.Nullable(t.Integer({ minimum: 1, description: 'Null sampai QR meja dibayar' })),
    status: OrderStatus,
    customerName: t.String(),
    customerWa: t.Nullable(WhatsappNumber),
    source: OrderSource,
    type: OrderType,
    totalAmount: Rupiah,
    notes: t.Nullable(t.String()),
    table: t.Nullable(t.Object({ id: Uuid(), code: t.String({ examples: ['M03'] }) })),
    createdBy: t.Nullable(Uuid('User kasir yang membuat (null untuk bot/QR)')),
    createdAt: IsoDateTime,
    queuedAt: NullableDateTime,
    processingAt: NullableDateTime,
    readyAt: NullableDateTime,
    completedAt: NullableDateTime,
    cancelledAt: NullableDateTime,
    cancelReason: t.Nullable(t.String()),
    paid: t.Boolean({ description: 'Ada pembayaran lunas yang sah (bukan refund)' }),
    items: t.Array(OrderItem),
    payments: t.Array(Payment, { description: 'Semua percobaan bayar, terbaru dulu' }),
    condiments: t.Array(CondimentCheck, { description: 'Checklist pelengkap (bungkus / pick-up)' }),
  },
  { description: 'Pesanan lengkap dengan item, pembayaran, dan checklist pelengkap' },
)

export const OrderItemInput = t.Object(
  {
    menuId: t.Optional(Uuid('ID menu. Isi ini ATAU menuName')),
    menuName: t.Optional(
      t.String({ minLength: 1, maxLength: 60, description: 'Nama menu persis (dipakai bot)' }),
    ),
    quantity: t.Integer({ minimum: 1, maximum: 99 }),
    note: t.Optional(t.String({ maxLength: 100, examples: ['pedas, sambal pisah'] })),
  },
  { description: 'Harga selalu diambil dari database, tidak pernah dari klien' },
)

export const OrderCreate = t.Object({
  customerName: t.String({ minLength: 1, maxLength: 50, examples: ['Budi'] }),
  source: tEnum(STAFF_ORDER_SOURCES, 'cashier atau whatsapp. Pesanan QR meja lewat /v1/qr'),
  type: OrderType,
  items: t.Array(OrderItemInput, { minItems: 1, maxItems: 30 }),
  customerWa: t.Optional(WhatsappNumber),
  notes: t.Optional(t.String({ maxLength: 200 })),
  payment: t.Optional(
    t.Object(
      { method: tEnum(MANUAL_PAYMENT_METHODS) },
      { description: 'Langsung catat pembayaran tunai/QRIS kasir saat pesanan dibuat' },
    ),
  ),
})

export const OrderListQuery = t.Object({
  date: t.Optional(IsoDate),
  status: t.Optional(OrderStatus),
  source: t.Optional(OrderSource),
  type: t.Optional(OrderType),
  q: t.Optional(t.String({ maxLength: 50, description: 'Cari nama pembeli atau nomor antrean' })),
  ...PaginationQuery,
})

export const StageInput = t.Object({
  stage: OrderStage,
  expectedStatus: t.Optional(
    tEnum(
      ORDER_STATUSES,
      'Status terakhir yang terlihat di layar. Kalau sudah diubah orang lain, ditolak 409 STALE_STATE',
    ),
  ),
  reason: t.Optional(t.String({ maxLength: 200, description: 'Alasan batal' })),
})

export const PaymentCreate = t.Object({
  method: PaymentMethod,
})

export const CondimentToggle = t.Object({ packed: t.Boolean() })

export const QueueBoardItem = t.Object({
  id: Uuid(),
  queueNumber: t.Integer({ minimum: 1 }),
  displayName: t.String({ description: 'Nama depan pembeli saja (privasi)' }),
  type: OrderType,
  status: tEnum(['queued', 'processing', 'ready'] as const),
  tableCode: t.Nullable(t.String()),
})

export const QueueBoard = t.Object({
  date: IsoDate,
  nowServing: t.Nullable(t.Integer({ description: 'Nomor terkecil yang sedang diproses' })),
  data: t.Array(QueueBoardItem),
})

export const QueuePosition = t.Object({
  id: Uuid(),
  businessDate: IsoDate,
  queueNumber: t.Nullable(t.Integer()),
  status: OrderStatus,
  ordersAhead: t.Nullable(
    t.Integer({ description: 'Pesanan aktif di depan (null kalau sudah siap/batal)' }),
  ),
  paid: t.Boolean(),
  type: OrderType,
  items: t.Array(t.Object({ menuName: t.String(), quantity: t.Integer(), subtotal: Rupiah })),
  totalAmount: Rupiah,
  createdAt: IsoDateTime,
  readyAt: NullableDateTime,
})

export const orderModel = new Elysia({ name: 'model.order' }).model({
  Order,
  Payment,
  OrderList: Paginated(Order),
  OrderCreate,
  QueueBoard,
  QueuePosition,
})

export type OrderDto = typeof Order.static
export type PaymentDto = typeof Payment.static
export type OrderCreateDto = typeof OrderCreate.static
export type OrderListQueryDto = typeof OrderListQuery.static

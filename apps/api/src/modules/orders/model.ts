import {
  ORDER_SOURCES,
  ORDER_STATUSES,
  ORDER_TYPES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  SPICE_LEVELS,
  TAKEAWAY_CONDIMENTS,
} from '@taichan/shared'
import { Elysia, t } from 'elysia'
import { IsoDate, IsoDateTime, Rupiah, tEnum } from '../../lib/schema.ts'

export const OrderSource = tEnum(ORDER_SOURCES, 'Kanal pesanan masuk')
export const OrderType = tEnum(ORDER_TYPES, 'Jenis pesanan')
export const OrderStatus = tEnum(ORDER_STATUSES, 'antre -> diproses -> siap -> selesai')
export const PaymentMethod = tEnum(PAYMENT_METHODS)
export const PaymentStatus = tEnum(PAYMENT_STATUSES)
export const SpiceLevel = tEnum(SPICE_LEVELS)

export const TakeawayChecklist = t.Partial(
  t.Object(
    Object.fromEntries(TAKEAWAY_CONDIMENTS.map((key) => [key, t.Boolean()])) as Record<
      (typeof TAKEAWAY_CONDIMENTS)[number],
      ReturnType<typeof t.Boolean>
    >,
  ),
  { description: 'Checklist bumbu bungkus. Hanya untuk bungkus / pickup_gojek.' },
)

export const OrderItem = t.Object({
  menuId: t.String({ examples: ['M04'] }),
  menuName: t.String({ examples: ['Taichan Crispy'] }),
  quantity: t.Integer({ minimum: 1 }),
  price: Rupiah,
  subtotal: Rupiah,
  spiceLevel: t.Nullable(SpiceLevel),
  sambalDipisah: t.Boolean(),
  note: t.Nullable(t.String()),
})

export const Payment = t.Object({
  method: PaymentMethod,
  amount: Rupiah,
  reference: t.Nullable(t.String()),
  paidAt: IsoDateTime,
})

export const Order = t.Object({
  id: t.String({ format: 'uuid' }),
  code: t.String({ examples: ['TK-20261204-007'] }),
  businessDate: IsoDate,
  queueNumber: t.Integer({ minimum: 1, examples: [7] }),
  customerName: t.Nullable(t.String()),
  source: OrderSource,
  type: OrderType,
  status: OrderStatus,
  paymentStatus: PaymentStatus,
  totalPrice: Rupiah,
  note: t.Nullable(t.String()),
  takeawayChecklist: t.Nullable(TakeawayChecklist),
  items: t.Array(OrderItem),
  payment: t.Nullable(Payment),
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
})

export const OrderItemInput = t.Object({
  menuId: t.String({ examples: ['M04'] }),
  quantity: t.Integer({ minimum: 1, maximum: 100 }),
  spiceLevel: t.Optional(SpiceLevel),
  sambalDipisah: t.Optional(t.Boolean({ default: false })),
  note: t.Optional(t.String({ maxLength: 200 })),
})

export const OrderCreate = t.Object({
  customerName: t.Optional(t.String({ maxLength: 60, examples: ['Raka / Meja 04'] })),
  source: t.Optional(OrderSource),
  type: OrderType,
  items: t.Array(OrderItemInput, { minItems: 1, maxItems: 30 }),
  note: t.Optional(t.String({ maxLength: 300 })),
  takeawayChecklist: t.Optional(TakeawayChecklist),
  payment: t.Optional(
    t.Object(
      { method: PaymentMethod, reference: t.Optional(t.String({ maxLength: 120 })) },
      { description: 'Isi kalau pembeli langsung bayar. Kosong = belum bayar.' },
    ),
  ),
})

export const OrderListQuery = t.Object({
  date: t.Optional(IsoDate),
  status: t.Optional(
    t.Union([OrderStatus, t.Array(OrderStatus)], {
      description: 'Satu status atau beberapa (`?status=antre&status=diproses`)',
    }),
  ),
})

export const OrderStatusUpdate = t.Object({ status: OrderStatus })

export const PaymentCreate = t.Object({
  method: PaymentMethod,
  reference: t.Optional(t.String({ maxLength: 120 })),
})

export const QueueTicket = t.Object(
  {
    id: t.String({ format: 'uuid' }),
    code: t.String(),
    businessDate: IsoDate,
    queueNumber: t.Integer(),
    customerName: t.Nullable(t.String()),
    type: OrderType,
    status: OrderStatus,
    paymentStatus: PaymentStatus,
    totalPrice: Rupiah,
    ordersAhead: t.Integer({
      minimum: 0,
      description: 'Jumlah pesanan aktif (antre/diproses) dengan nomor lebih kecil',
    }),
    items: t.Array(t.Pick(OrderItem, ['menuName', 'quantity', 'subtotal'])),
    createdAt: IsoDateTime,
  },
  { description: 'Data publik untuk halaman cek antrean pembeli (`/antrean/:id`)' },
)

export const QueueBoard = t.Object(
  {
    businessDate: IsoDate,
    waiting: t.Array(t.Integer(), { description: 'Nomor antrean berstatus antre' }),
    inProgress: t.Array(t.Integer(), { description: 'Nomor antrean berstatus diproses' }),
    ready: t.Array(t.Integer(), { description: 'Nomor antrean siap diambil' }),
  },
  { description: 'Layar antrean publik (TV / tablet di warung)' },
)

export const orderModel = new Elysia({ name: 'model.order' }).model({
  Order,
  OrderList: t.Array(Order),
  OrderCreate,
  OrderStatusUpdate,
  PaymentCreate,
  TakeawayChecklist,
  QueueTicket,
  QueueBoard,
})

export type OrderDto = typeof Order.static
export type OrderCreateInput = typeof OrderCreate.static

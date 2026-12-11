import { ORDER_STATUSES } from '@taichan/shared'
import { Elysia, t } from 'elysia'
import { IsoDateTime, List, Rupiah, tEnum, Uuid } from '../../lib/schema.ts'
import { Payment } from '../orders/model.ts'

export const GuestHeaders = t.Object({
  'x-guest-token': t.String({
    format: 'uuid',
    description:
      'ID perangkat pembeli (crypto.randomUUID() disimpan di localStorage). Pengganti login.',
  }),
})

export const GuestOrderHeaders = t.Object({
  'x-guest-token': t.String({ format: 'uuid', description: 'ID perangkat pembeli' }),
  'idempotency-key': t.String({
    format: 'uuid',
    description: 'UUID baru per tombol "Pesan". Kirim ulang dengan nilai sama = pesanan yang sama.',
  }),
})

export const QrMenu = t.Object({
  table: t.Object({ code: t.String({ examples: ['M03'] }), seats: t.Integer() }),
  categories: t.Array(
    t.Object({
      id: Uuid(),
      name: t.String({ examples: ['Taichan'] }),
      menus: t.Array(t.Object({ id: Uuid(), name: t.String(), price: Rupiah })),
    }),
  ),
})

export const QrOrderCreate = t.Object({
  customerName: t.Optional(t.String({ maxLength: 50, description: 'Kosong = "Meja M03"' })),
  notes: t.Optional(t.String({ maxLength: 200 })),
  items: t.Array(
    t.Object({
      menuId: Uuid(),
      quantity: t.Integer({ minimum: 1, maximum: 99 }),
      note: t.Optional(t.String({ maxLength: 100 })),
    }),
    { minItems: 1, maxItems: 30 },
  ),
})

export const GuestOrder = t.Object({
  id: Uuid('Simpan untuk cek antrean: GET /v1/queue/orders/{id}'),
  tableCode: t.Nullable(t.String()),
  queueNumber: t.Nullable(t.Integer({ description: 'Terisi setelah lunas' })),
  status: tEnum(ORDER_STATUSES),
  paid: t.Boolean(),
  totalAmount: Rupiah,
  items: t.Array(
    t.Object({ menuName: t.String(), quantity: t.Integer(), unitPrice: Rupiah, subtotal: Rupiah }),
  ),
  createdAt: IsoDateTime,
  payment: t.Nullable(Payment, {
    description: 'Pembayaran QRIS terbaru (scan qrContent untuk bayar)',
  }),
})

export const qrModel = new Elysia({ name: 'model.qr' }).model({
  QrMenu,
  QrOrderCreate,
  GuestOrder,
  GuestOrderList: List(GuestOrder),
})

export type GuestOrderDto = typeof GuestOrder.static

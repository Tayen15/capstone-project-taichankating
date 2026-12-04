import { Elysia, t } from 'elysia'
import type { Database } from '../../db/client.ts'
import { errorModel } from '../../lib/errors.ts'
import { IsoDate } from '../../lib/schema.ts'
import { OrderListQuery, orderModel } from './model.ts'
import {
  createOrder,
  getOrder,
  getQueueBoard,
  getQueueTicket,
  listOrders,
  recordPayment,
  updateOrderStatus,
  updateTakeawayChecklist,
} from './service.ts'

const OrderParams = t.Object({ id: t.String({ format: 'uuid' }) })

export const ordersModule = (db: Database) =>
  new Elysia({ name: 'module.orders', prefix: '/orders', detail: { tags: ['Pesanan'] } })
    .use(errorModel)
    .use(orderModel)
    .get('', ({ query }) => listOrders(db, query), {
      query: OrderListQuery,
      response: { 200: 'OrderList' },
      detail: {
        operationId: 'listOrders',
        summary: 'Daftar pesanan per tanggal (FIFO)',
        description:
          'Default tanggal bisnis hari ini (WIB). Urut nomor antrean naik. Dipakai layar antrean karyawan.',
      },
    })
    .post(
      '',
      async ({ body, set }) => {
        set.status = 201
        return createOrder(db, body)
      },
      {
        body: 'OrderCreate',
        parse: 'json',
        response: { 201: 'Order', 422: 'ApiError' },
        detail: {
          operationId: 'createOrder',
          summary: 'Buat pesanan dan ambil nomor antrean',
          description:
            'Total dihitung server dari harga menu aktif. Dipakai kasir (source=kasir) dan bot (source=telegram/whatsapp).',
        },
      },
    )
    .get('/:id', ({ params }) => getOrder(db, params.id), {
      params: OrderParams,
      response: { 200: 'Order', 404: 'ApiError' },
      detail: { operationId: 'getOrder', summary: 'Detail pesanan' },
    })
    .patch('/:id/status', ({ params, body }) => updateOrderStatus(db, params.id, body.status), {
      params: OrderParams,
      body: 'OrderStatusUpdate',
      parse: 'json',
      response: { 200: 'Order', 404: 'ApiError', 409: 'ApiError' },
      detail: {
        operationId: 'updateOrderStatus',
        summary: 'Ubah status pesanan',
        description:
          'Transisi valid: antre->diproses->siap->selesai, antre/diproses->dibatalkan. `selesai` butuh status bayar lunas.',
      },
    })
    .post(
      '/:id/payments',
      async ({ params, body, set }) => {
        set.status = 201
        return recordPayment(db, params.id, body)
      },
      {
        params: OrderParams,
        body: 'PaymentCreate',
        parse: 'json',
        response: { 201: 'Order', 404: 'ApiError', 409: 'ApiError' },
        detail: {
          operationId: 'recordPayment',
          summary: 'Catat pembayaran',
          description: 'Nominal = total pesanan. Satu pesanan satu pembayaran.',
        },
      },
    )
    .patch('/:id/checklist', ({ params, body }) => updateTakeawayChecklist(db, params.id, body), {
      params: OrderParams,
      body: 'TakeawayChecklist',
      parse: 'json',
      response: { 200: 'Order', 404: 'ApiError', 409: 'ApiError' },
      detail: { operationId: 'updateTakeawayChecklist', summary: 'Centang bumbu pesanan bungkus' },
    })

export const queueModule = (db: Database) =>
  new Elysia({ name: 'module.queue', prefix: '/queue', detail: { tags: ['Antrean'] } })
    .use(errorModel)
    .use(orderModel)
    .get('/board', ({ query }) => getQueueBoard(db, query.date), {
      query: t.Object({ date: t.Optional(IsoDate) }),
      response: { 200: 'QueueBoard' },
      detail: { operationId: 'getQueueBoard', summary: 'Layar antrean publik' },
    })
    .get('/:id', ({ params }) => getQueueTicket(db, params.id), {
      params: OrderParams,
      response: { 200: 'QueueTicket', 404: 'ApiError' },
      detail: {
        operationId: 'getQueueTicket',
        summary: 'Cek posisi antrean pembeli',
        description: 'Publik. ID pesanan (UUID) dibagikan lewat link `?order=` / QR.',
      },
    })

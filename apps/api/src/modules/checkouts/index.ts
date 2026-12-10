import { Elysia, t } from 'elysia'
import type { Database } from '../../db/client.ts'
import type { AuthHelper } from '../../lib/auth.ts'
import { errorModel } from '../../lib/errors.ts'
import type { PaymentGateway } from '../../lib/payment-gateway.ts'
import { CheckoutListQuery, checkoutModel } from './model.ts'
import {
  type CheckoutConfig,
  createCheckout,
  getCheckout,
  listGuestCheckouts,
  payCheckoutAtCashier,
} from './service.ts'

const CheckoutParams = t.Object({ id: t.String({ format: 'uuid' }) })

export const checkoutsModule = (
  db: Database,
  auth: AuthHelper,
  gateway: PaymentGateway,
  config: CheckoutConfig,
) =>
  new Elysia({ name: 'module.checkouts', prefix: '/checkouts', detail: { tags: ['Checkout QR'] } })
    .use(errorModel)
    .use(checkoutModel)
    .post(
      '',
      async ({ body, set }) => {
        const res = await createCheckout(db, gateway, config, body)
        set.status = res.created ? 201 : 200
        return res.checkout
      },
      {
        body: 'CheckoutCreate',
        parse: 'json',
        response: {
          200: 'Checkout',
          201: 'Checkout',
          404: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
          502: 'ApiError',
        },
        detail: {
          operationId: 'createCheckout',
          summary: 'Buat checkout pesanan QR meja (publik, belum masuk antrean)',
          description:
            'Idempoten berdasarkan clientRequestId. Pesanan masuk antrean setelah pembayaran lunas.',
        },
      },
    )
    .get('', ({ query }) => listGuestCheckouts(db, query.guestToken), {
      query: CheckoutListQuery,
      response: { 200: 'CheckoutList', 422: 'ApiError' },
      detail: {
        operationId: 'listGuestCheckouts',
        summary: 'Daftar checkout perangkat hari ini (publik)',
      },
    })
    .get('/:id', ({ params }) => getCheckout(db, params.id), {
      params: CheckoutParams,
      response: { 200: 'Checkout', 404: 'ApiError' },
      detail: {
        operationId: 'getCheckout',
        summary: 'Detail checkout QR meja (publik)',
      },
    })
    .post('/:id/pay', ({ params, body }) => payCheckoutAtCashier(db, params.id, body), {
      beforeHandle: auth.guard(['kasir', 'owner']),
      params: CheckoutParams,
      body: 'CheckoutPay',
      parse: 'json',
      response: {
        200: 'Checkout',
        401: 'ApiError',
        403: 'ApiError',
        404: 'ApiError',
        409: 'ApiError',
        422: 'ApiError',
      },
      detail: {
        operationId: 'payCheckoutAtCashier',
        summary: 'Bayar checkout QR secara tunai/QRIS di kasir',
      },
    })

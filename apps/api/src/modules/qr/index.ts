import { Elysia, t } from 'elysia'
import type { AppContext } from '../../context.ts'
import { errorModel } from '../../lib/errors.ts'
import { clientIp, enforceRateLimit, RateLimiter } from '../../lib/security.ts'
import { Uuid } from '../../lib/schema.ts'
import { GuestHeaders, GuestOrderHeaders, qrModel } from './model.ts'
import { createGuestOrder, guestOrders, qrMenu, renewGuestPayment } from './service.ts'

const QrParam = t.Object({
  qrToken: t.String({ pattern: '^[a-f0-9]{32}$', description: 'Token dari URL QR meja' }),
})

export const qrModule = (ctx: AppContext) => {
  const perIp = new RateLimiter(20, 60_000)
  const perTable = new RateLimiter(60, 60 * 60_000)
  const readIp = new RateLimiter(120, 60_000)

  return new Elysia({ name: 'module.qr', prefix: '/qr', detail: { tags: ['QR Meja'] } })
    .use(errorModel)
    .use(qrModel)
    .get(
      '/:qrToken',
      ({ params, request, server, set }) => {
        enforceRateLimit(readIp, clientIp(request, server, ctx.config.trustProxy), set)
        return qrMenu(ctx, params.qrToken)
      },
      {
        params: QrParam,
        response: { 200: 'QrMenu', 404: 'ApiError', 422: 'ApiError', 429: 'ApiError' },
        detail: {
          operationId: 'getQrMenu',
          summary: 'Buka QR meja: info meja + menu aktif',
          description: 'Publik. Token tidak valid / meja nonaktif → 404 TABLE_NOT_FOUND.',
        },
      },
    )
    .post(
      '/:qrToken/orders',
      async ({ params, body, headers, request, server, set }) => {
        enforceRateLimit(perIp, clientIp(request, server, ctx.config.trustProxy), set)
        enforceRateLimit(
          perTable,
          params.qrToken,
          set,
          'Terlalu banyak pesanan dari meja ini, panggil kasir',
        )
        const result = await createGuestOrder(
          ctx,
          params.qrToken,
          body,
          headers['x-guest-token'],
          headers['idempotency-key'],
        )
        set.status = result.created ? 201 : 200
        return result.order
      },
      {
        params: QrParam,
        headers: GuestOrderHeaders,
        body: 'QrOrderCreate',
        response: {
          200: 'GuestOrder',
          201: 'GuestOrder',
          404: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
          429: 'ApiError',
          502: 'ApiError',
          503: 'ApiError',
        },
        detail: {
          operationId: 'createQrOrder',
          summary: 'Pesan mandiri dari QR meja (wajib bayar QRIS dulu)',
          description: [
            'Publik, tanpa login. Pesanan masuk antrean **setelah lunas**; respons berisi `payment.qrContent`',
            'untuk dirender jadi QRIS. Harga dari database. Batas pesanan belum dibayar per meja',
            '(`QR_MAX_PENDING_PER_TABLE`, 409) dan pesanan yang tidak dibayar dibatalkan otomatis',
            'setelah `QR_CHECKOUT_TTL_MINUTES`. `Idempotency-Key` sama → pesanan & QR yang sama (200).',
          ].join(' '),
        },
      },
    )
    .get(
      '/orders',
      async ({ headers }) => ({ data: await guestOrders(ctx, headers['x-guest-token']) }),
      {
        headers: GuestHeaders,
        response: { 200: 'GuestOrderList', 422: 'ApiError' },
        detail: {
          operationId: 'listGuestOrders',
          summary: '"Pesanan saya" di HP pembeli (hari ini)',
          description: 'Publik, berdasarkan header `x-guest-token` perangkat.',
        },
      },
    )
    .post(
      '/orders/:id/payment',
      ({ params, headers }) => renewGuestPayment(ctx, params.id, headers['x-guest-token']),
      {
        params: t.Object({ id: Uuid('ID pesanan') }),
        headers: GuestHeaders,
        response: {
          200: 'GuestOrder',
          404: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
          502: 'ApiError',
          503: 'ApiError',
        },
        detail: {
          operationId: 'renewGuestPayment',
          summary: 'Minta QRIS baru kalau yang lama kedaluwarsa',
          description: 'Hanya perangkat yang membuat pesanan (`x-guest-token` cocok).',
        },
      },
    )
}

import { Elysia, t } from 'elysia'
import type { Database } from '../../db/client.ts'
import type { AuthHelper } from '../../lib/auth.ts'
import { errorModel } from '../../lib/errors.ts'
import type { PaymentGateway } from '../../lib/payment-gateway.ts'
import { paymentModel } from './model.ts'
import {
  handleGatewayEvent,
  listPaymentIssues,
  markGatewayPaymentRefunded,
  simulateMockPayment,
  syncGatewayPayment,
} from './service.ts'

export const paymentsModule = (db: Database, auth: AuthHelper, gateway: PaymentGateway) => {
  const app = new Elysia({
    name: 'module.payments',
    prefix: '/payments',
    detail: { tags: ['Pembayaran'] },
  })
    .use(errorModel)
    .use(paymentModel)
    .post(
      '/webhook/:provider',
      ({ params, body, headers }) =>
        handleGatewayEvent(db, gateway, {
          provider: params.provider,
          rawBody: body,
          signature: headers['x-ngonlenin-signature'] ?? headers['x-signature'],
          timestamp: headers['x-ngonlenin-timestamp'],
          nextSignature: headers['x-ngonlenin-signature-next'],
          source: 'webhook',
        }),
      {
        params: t.Object({ provider: t.String() }),
        body: t.String(),
        parse: 'text',
        response: { 200: 'WebhookResponse', 400: 'ApiError' },
        detail: {
          operationId: 'handlePaymentWebhook',
          summary: 'Terima webhook payment gateway (publik, diverifikasi HMAC)',
        },
      },
    )
    .post('/gateway/:id/sync', ({ params }) => syncGatewayPayment(db, gateway, params.id), {
      params: t.Object({ id: t.String({ format: 'uuid' }) }),
      response: { 200: 'PaymentSyncResponse', 404: 'ApiError', 502: 'ApiError' },
      detail: {
        operationId: 'syncGatewayPayment',
        summary: 'Sinkronkan status pembayaran dari API gateway (publik)',
      },
    })
    .get('/issues', () => listPaymentIssues(db), {
      beforeHandle: auth.guard(['owner']),
      response: { 200: 'PaymentIssueList', 401: 'ApiError', 403: 'ApiError' },
      detail: {
        operationId: 'listPaymentIssues',
        summary: 'Daftar masalah pembayaran (refund tertunda, nominal/signature bermasalah)',
      },
    })
    .patch('/gateway/:id/refund', ({ params }) => markGatewayPaymentRefunded(db, params.id), {
      beforeHandle: auth.guard(['owner']),
      params: t.Object({ id: t.String({ format: 'uuid' }) }),
      response: {
        200: 'GatewayPayment',
        401: 'ApiError',
        403: 'ApiError',
        404: 'ApiError',
        409: 'ApiError',
      },
      detail: {
        operationId: 'markGatewayPaymentRefunded',
        summary: 'Tandai pembayaran bermasalah sudah di-refund oleh owner',
      },
    })

  if (gateway.provider === 'mock') {
    app.post(
      '/mock/:ref/simulate',
      ({ params, body }) => simulateMockPayment(db, gateway, params.ref, body),
      {
        params: t.Object({ ref: t.String() }),
        body: 'MockSimulateInput',
        parse: 'json',
        response: { 200: 'WebhookResponse', 400: 'ApiError', 422: 'ApiError' },
        detail: {
          operationId: 'simulateMockPayment',
          summary: 'Simulasikan status pembayaran gateway (khusus provider mock/sandbox)',
        },
      },
    )
  }

  return app
}

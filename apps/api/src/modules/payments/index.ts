import { Elysia, t } from 'elysia'
import type { AppContext } from '../../context.ts'
import { rolesNote, security } from '../../lib/auth.ts'
import { errorModel } from '../../lib/errors.ts'
import { clientIp, enforceRateLimit, RateLimiter } from '../../lib/security.ts'
import { Uuid } from '../../lib/schema.ts'
import { MockPayInput, paymentModel } from './model.ts'
import {
  handleWebhook,
  listIssues,
  refundPayment,
  simulateMockPayment,
  syncPayment,
  WEBHOOK_MAX_BYTES,
} from './service.ts'

const STAFF = ['owner', 'cashier'] as const
const OWNER = ['owner'] as const
const IdParam = t.Object({ id: Uuid('ID pembayaran') })

export const paymentsModule = ({ db, auth, gateway }: AppContext) =>
  new Elysia({ name: 'module.payments', prefix: '/payments', detail: { tags: ['Pembayaran'] } })
    .use(auth.plugin)
    .use(errorModel)
    .use(paymentModel)
    .post('/:id/sync', ({ params }) => syncPayment(db, gateway, params.id), {
      auth: STAFF,
      params: IdParam,
      response: {
        200: 'SyncResult',
        401: 'ApiError',
        403: 'ApiError',
        404: 'ApiError',
        409: 'ApiError',
        422: 'ApiError',
        502: 'ApiError',
        503: 'ApiError',
      },
      detail: {
        operationId: 'syncPayment',
        summary: 'Cek ulang status pembayaran QRIS online ke Ngonlenin',
        description:
          'Untuk tombol "Cek pembayaran" di kasir saat webhook terlambat. Status diambil dari API Ngonlenin ' +
          `lalu diterapkan dengan aturan yang sama seperti webhook. ${rolesNote(STAFF)}`,
        security: security(STAFF),
      },
    })
    .post('/:id/refund', ({ params }) => refundPayment(db, params.id), {
      auth: OWNER,
      params: IdParam,
      response: {
        200: 'Payment',
        401: 'ApiError',
        403: 'ApiError',
        404: 'ApiError',
        409: 'ApiError',
        422: 'ApiError',
      },
      detail: {
        operationId: 'markPaymentRefunded',
        summary: 'Tandai dana "perlu refund" sudah dikembalikan ke pembeli',
        description: `Hanya untuk pembayaran berstatus refund_required. ${rolesNote(OWNER)}`,
        security: security(OWNER),
      },
    })
    .get('/issues', async () => ({ data: await listIssues(db) }), {
      auth: OWNER,
      response: { 200: 'PaymentIssueList', 401: 'ApiError', 403: 'ApiError' },
      detail: {
        operationId: 'listPaymentIssues',
        summary: 'Masalah pembayaran yang perlu dicek owner',
        description:
          'Dari view `v_payment_issues`: perlu refund, nominal tidak cocok, signature webhook tidak valid, ' +
          `ref tidak dikenal. ${rolesNote(OWNER)}`,
        security: security(OWNER),
      },
    })
    .use((app) =>
      // Simulasi bayar hanya ada saat provider mock (dev/test). Di production provider mock ditolak env.
      gateway.provider === 'mock'
        ? app.post(
            '/mock/:ref/pay',
            async ({ params, body }) => {
              const applied = await simulateMockPayment(
                db,
                gateway,
                params.ref,
                body?.status ?? 'paid',
              )
              return { received: true as const, result: applied.result }
            },
            {
              params: t.Object({ ref: t.String({ maxLength: 128 }) }),
              body: t.Optional(MockPayInput),
              response: { 200: 'WebhookAck', 404: 'ApiError' },
              detail: {
                operationId: 'simulateMockPayment',
                summary: '[DEV] Simulasikan pembeli membayar QRIS mock',
                description: 'Hanya tersedia saat PAYMENT_PROVIDER=mock (dev & test).',
              },
            },
          )
        : app,
    )

export const webhooksModule = ({ db, gateway, config }: AppContext) => {
  const limiter = new RateLimiter(300, 60_000)
  return new Elysia({ name: 'module.webhooks', prefix: '/webhooks', detail: { tags: ['Webhook'] } })
    .use(errorModel)
    .use(paymentModel)
    .post(
      '/ngonlenin',
      async ({ body, request, server, set }) => {
        enforceRateLimit(limiter, clientIp(request, server, config.trustProxy), set)
        const rawBody = typeof body === 'string' ? body : JSON.stringify(body ?? null)
        const { result } = await handleWebhook(db, gateway, { rawBody, headers: request.headers })
        return { received: true as const, result }
      },
      {
        parse: 'text',
        body: t.String({ maxLength: WEBHOOK_MAX_BYTES }),
        headers: t.Object({
          'x-ngonlenin-signature': t.Optional(
            t.String({ description: 'HMAC-SHA256 raw body dengan secret endpoint webhook' }),
          ),
          'x-ngonlenin-signature-next': t.Optional(
            t.String({ description: 'Tanda tangan dengan secret baru selama rotasi (24 jam)' }),
          ),
        }),
        response: {
          200: 'WebhookAck',
          400: 'ApiError',
          401: 'ApiError',
          413: 'ApiError',
          429: 'ApiError',
          502: 'ApiError',
          503: 'ApiError',
        },
        detail: {
          operationId: 'receiveNgonleninWebhook',
          summary: 'Webhook pembayaran Ngonlenin (payment.paid, payment.expired)',
          description: [
            'Daftarkan URL ini di dashboard Ngonlenin (Webhooks → Endpoints) untuk event `payment.paid` dan',
            '`payment.expired`, lalu simpan secret-nya di `NGONLENIN_WEBHOOK_SECRET`.',
            '',
            '**Keamanan:** tanda tangan `x-ngonlenin-signature` (dan `-next` saat rotasi secret) diverifikasi',
            'dengan perbandingan waktu-konstan. Status lunas **tidak** diambil dari isi webhook: API selalu',
            'mengonfirmasi status ke `GET /merchants/{id}/external/payments/{orderReference}` memakai API key',
            'merchant, lalu menerapkannya lewat fungsi SQL `apply_payment_event` (idempoten, cek nominal,',
            'aman dari webhook dobel / urutan terbalik). Webhook palsu tidak bisa membuat pesanan lunas.',
            'Event dengan tanda tangan salah atau ref asing dicatat di `GET /v1/payments/issues`.',
            '',
            'Event selain `payment.*` (mis. `webhook.test`) dijawab 200 `ignored` kalau tanda tangannya sah, 401 kalau tidak.',
            '',
            'Balasan 200 = diterima (termasuk duplikat). 503 = API Ngonlenin tidak bisa dihubungi, kirim ulang nanti.',
          ].join('\n'),
        },
      },
    )
}

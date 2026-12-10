import { cors } from '@elysiajs/cors'
import { openapi } from '@elysiajs/openapi'
import { Elysia } from 'elysia'
import type { Database } from './db/client.ts'
import { type AuthOptions, createAuth } from './lib/auth.ts'
import { errorHandler } from './lib/errors.ts'
import { createGateway, type GatewayOptions } from './lib/payment-gateway.ts'
import { authModule, usersModule } from './modules/auth/index.ts'
import { checkoutsModule } from './modules/checkouts/index.ts'
import type { CheckoutConfig } from './modules/checkouts/service.ts'
import { healthModule } from './modules/health/index.ts'
import { menusModule } from './modules/menus/index.ts'
import { ordersModule, queueModule } from './modules/orders/index.ts'
import { paymentsModule } from './modules/payments/index.ts'
import { reportsModule } from './modules/reports/index.ts'
import { stocksModule } from './modules/stocks/index.ts'
import { tablesModule } from './modules/tables/index.ts'
import { waModule } from './modules/wa/index.ts'

export const API_VERSION = '1.0.0'

export interface AppOptions {
  db: Database
  corsOrigins?: string[]
  auth?: Partial<AuthOptions>
  payments?: Partial<GatewayOptions>
  checkout?: Partial<CheckoutConfig>
}

/**
 * Susun aplikasi Elysia. Dipisah dari `index.ts` supaya test & ekspor OpenAPI bisa
 * membuat app tanpa membuka port. `App` diekspor untuk Eden Treaty di apps/web.
 */
export function createApp({
  db,
  corsOrigins = ['http://localhost:4321'],
  auth: authOpt,
  payments: paymentsOpt,
  checkout: checkoutOpt,
}: AppOptions) {
  const auth = createAuth(db, {
    required: authOpt?.required ?? false,
    serviceApiKey: authOpt?.serviceApiKey,
    sessionTtlHours: authOpt?.sessionTtlHours ?? 12,
  })
  const gateway = createGateway({
    provider: paymentsOpt?.provider ?? 'mock',
    webhookSecret: paymentsOpt?.webhookSecret ?? 'dev-webhook-secret',
    apiUrl: paymentsOpt?.apiUrl,
    merchantId: paymentsOpt?.merchantId,
    apiKey: paymentsOpt?.apiKey,
    defaultCustomerEmail: paymentsOpt?.defaultCustomerEmail,
    fetchFn: paymentsOpt?.fetchFn,
  })
  const checkoutConfig: CheckoutConfig = {
    ttlMinutes: checkoutOpt?.ttlMinutes ?? 15,
    maxPendingPerTable: checkoutOpt?.maxPendingPerTable ?? 3,
  }

  return new Elysia({ name: 'taichan-api' })
    .use(errorHandler)
    .use(
      cors({
        origin: corsOrigins,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      }),
    )
    .use(
      openapi({
        path: '/openapi',
        documentation: {
          info: {
            title: 'Taichan Kating API',
            version: API_VERSION,
            description:
              'API pencatatan pesanan, antrean, pembayaran, dan rekap penjualan Taichan Kating. ' +
              'Kontrak lintas tim (Full-Stack, Gen AI, DS) ada di docs/api-contract.md.',
          },
          components: {
            securitySchemes: {
              bearerAuth: {
                type: 'http',
                scheme: 'bearer',
              },
            },
          },
          tags: [
            { name: 'Menu', description: 'Daftar menu dan harga' },
            { name: 'Pesanan', description: 'Kasir & bot: buat pesanan, status, pembayaran' },
            { name: 'Antrean', description: 'Publik: posisi antrean pembeli & layar antrean' },
            { name: 'Laporan', description: 'Rekap harian & dasbor owner' },
            { name: 'Auth', description: 'Login sesi dan manajemen akun pengguna' },
            { name: 'Stok', description: 'Stok harian opsional per menu' },
            { name: 'Meja', description: 'Meja makan dan token QR self-order' },
            { name: 'Checkout QR', description: 'Checkout pesan mandiri dari QR meja' },
            {
              name: 'Pembayaran',
              description: 'Webhook payment gateway, simulasi, dan rekonsiliasi',
            },
            { name: 'WhatsApp', description: 'Log pesan WhatsApp dan intent AI' },
            { name: 'Sistem', description: 'Healthcheck' },
          ],
        },
      }),
    )
    .use(healthModule(db))
    .group('/v1', (v1) =>
      v1
        .use(menusModule(db, auth))
        .use(ordersModule(db, auth))
        .use(queueModule(db))
        .use(reportsModule(db, auth))
        .use(authModule(db, auth))
        .use(usersModule(db, auth))
        .use(stocksModule(db, auth))
        .use(tablesModule(db, auth))
        .use(checkoutsModule(db, auth, gateway, checkoutConfig))
        .use(paymentsModule(db, auth, gateway))
        .use(waModule(db, auth)),
    )
}

export type App = ReturnType<typeof createApp>

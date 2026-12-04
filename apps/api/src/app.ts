import { cors } from '@elysiajs/cors'
import { openapi } from '@elysiajs/openapi'
import { Elysia } from 'elysia'
import type { Database } from './db/client.ts'
import { errorHandler } from './lib/errors.ts'
import { healthModule } from './modules/health/index.ts'
import { menusModule } from './modules/menus/index.ts'
import { ordersModule, queueModule } from './modules/orders/index.ts'
import { reportsModule } from './modules/reports/index.ts'

export const API_VERSION = '1.0.0'

export interface AppOptions {
  db: Database
  corsOrigins?: string[]
}

/**
 * Susun aplikasi Elysia. Dipisah dari `index.ts` supaya test & ekspor OpenAPI bisa
 * membuat app tanpa membuka port. `App` diekspor untuk Eden Treaty di apps/web.
 */
export function createApp({ db, corsOrigins = ['http://localhost:4321'] }: AppOptions) {
  return new Elysia({ name: 'taichan-api' })
    .use(errorHandler)
    .use(
      cors({
        origin: corsOrigins,
        methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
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
          tags: [
            { name: 'Menu', description: 'Daftar menu dan harga' },
            { name: 'Pesanan', description: 'Kasir & bot: buat pesanan, status, pembayaran' },
            { name: 'Antrean', description: 'Publik: posisi antrean pembeli & layar antrean' },
            { name: 'Laporan', description: 'Rekap harian & dasbor owner' },
            { name: 'Sistem', description: 'Healthcheck' },
          ],
        },
      }),
    )
    .use(healthModule(db))
    .group('/v1', (v1) =>
      v1.use(menusModule(db)).use(ordersModule(db)).use(queueModule(db)).use(reportsModule(db)),
    )
}

export type App = ReturnType<typeof createApp>

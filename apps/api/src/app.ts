import { cors } from '@elysiajs/cors'
import { openapi } from '@elysiajs/openapi'
import { Elysia } from 'elysia'
import type { AppContext } from './context.ts'
import type { Database } from './db/client.ts'
import { type AuthOptions, createAuth } from './lib/auth.ts'
import { errorHandler } from './lib/errors.ts'
import { createMockGateway, type PaymentGateway } from './lib/payment-gateway.ts'
import { securityHeaders } from './lib/security.ts'
import { authModule, usersModule } from './modules/auth/index.ts'
import { healthModule } from './modules/health/index.ts'
import { menusModule } from './modules/menus/index.ts'
import { ordersModule, queueModule } from './modules/orders/index.ts'
import { paymentsModule, webhooksModule } from './modules/payments/index.ts'
import { qrModule } from './modules/qr/index.ts'
import { reportsModule } from './modules/reports/index.ts'
import { stocksModule } from './modules/stocks/index.ts'
import { tablesModule } from './modules/tables/index.ts'
import { waModule } from './modules/wa/index.ts'

export const API_VERSION = '2.0.0'

export interface AppOptions {
  db: Database
  corsOrigins?: string[]
  production?: boolean
  trustProxy?: boolean
  publicWebUrl?: string
  auth?: Partial<AuthOptions>
  gateway?: PaymentGateway
  qrTtlMinutes?: number
  qrMaxPendingPerTable?: number
}

const DESCRIPTION = `
API kasir, antrean, pembayaran, dan laporan **Taichan Kating** (warung sate taichan, Dramaga, Bogor).

### Konvensi
- Base path \`/v1\`. JSON \`camelCase\`. Uang = integer rupiah. Tanggal bisnis = \`YYYY-MM-DD\` WIB,
  waktu = ISO 8601 UTC.
- Satu objek → dikembalikan langsung. Daftar → \`{ "data": [...] }\`, berhalaman → \`{ "data", "meta": { page, limit, total, totalPages } }\`.
- Error selalu \`{ "error": { "code", "message", "details"?, "requestId" } }\`. Bercabang dengan \`code\`,
  tampilkan \`message\` (Bahasa Indonesia). Header \`x-request-id\` ada di setiap respons.
- Status pesanan **diturunkan** dari kolom tahapan (\`queuedAt\`, \`processingAt\`, \`readyAt\`, \`completedAt\`,
  \`cancelledAt\`): \`awaiting_payment → queued → processing → ready → completed\`, atau \`cancelled\`.
- Semua aturan bisnis (harga, stok, nomor antrean, urutan tahapan, pembayaran) dijalankan fungsi SQL
  yang atomik di database; klien tidak pernah mengirim harga atau total.
- POST yang tidak boleh dobel menerima header \`Idempotency-Key\` (UUID).

### Autentikasi
- Karyawan: \`POST /v1/auth/login\` → \`Authorization: Bearer <token>\`. Role \`owner\` atau \`cashier\`.
- Bot WhatsApp/Telegram: header \`x-api-key\` (hak terbatas, lihat keterangan tiap endpoint).
- Publik tanpa login: menu, layar & posisi antrean, pesan via QR meja, webhook gateway.
- Batas laju: login, QR meja, dan webhook dibatasi per IP (429 + header \`retry-after\`).
`.trim()

export function createApp(options: AppOptions) {
  const production = options.production ?? false
  const auth = createAuth(options.db, {
    required: options.auth?.required ?? true,
    secret: options.auth?.secret ?? crypto.randomUUID() + crypto.randomUUID(),
    tokenTtlHours: options.auth?.tokenTtlHours ?? 12,
    serviceApiKey: options.auth?.serviceApiKey,
  })
  const ctx: AppContext = {
    db: options.db,
    auth,
    gateway: options.gateway ?? createMockGateway(),
    config: {
      production,
      trustProxy: options.trustProxy ?? false,
      publicWebUrl: options.publicWebUrl ?? 'http://localhost:4321',
      qrTtlMinutes: options.qrTtlMinutes ?? 15,
      qrMaxPendingPerTable: options.qrMaxPendingPerTable ?? 3,
    },
  }

  return new Elysia({ name: 'taichan-api' })
    .use(errorHandler)
    .use(securityHeaders(production))
    .use(
      cors({
        origin: options.corsOrigins ?? ['http://localhost:4321'],
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: [
          'content-type',
          'authorization',
          'idempotency-key',
          'x-guest-token',
          'x-request-id',
        ],
        exposeHeaders: ['x-request-id', 'retry-after'],
        maxAge: 600,
      }),
    )
    .use(
      openapi({
        path: '/docs',
        specPath: '/docs/json',
        documentation: {
          info: {
            title: 'Taichan Kating API',
            version: API_VERSION,
            description: DESCRIPTION,
            contact: {
              name: 'Tim A26-CS110',
              url: 'https://github.com/Tayen15/capstone-project-taichankating',
            },
          },
          tags: [
            { name: 'Auth', description: 'Login karyawan, profil, ganti password' },
            { name: 'Pengguna', description: 'Kelola akun karyawan (owner)' },
            { name: 'Menu', description: 'Menu, kategori, pelengkap bungkus' },
            {
              name: 'Pesanan',
              description: 'Kasir & bot: buat pesanan, tahapan, pembayaran, checklist',
            },
            { name: 'Antrean', description: 'Publik: layar antrean & posisi antrean pembeli' },
            { name: 'QR Meja', description: 'Publik: pesan mandiri dari QR meja, bayar QRIS dulu' },
            {
              name: 'Pembayaran',
              description: 'Cek ulang status QRIS, refund, masalah pembayaran',
            },
            { name: 'Webhook', description: 'Callback payment gateway Ngonlenin (ditandatangani)' },
            { name: 'Meja', description: 'Meja makan & token QR (owner)' },
            { name: 'Stok', description: 'Stok harian opsional per menu' },
            { name: 'Laporan', description: 'Rekap harian & ringkasan dasbor' },
            { name: 'WhatsApp', description: 'Log pesan WhatsApp & intent AI (bot)' },
            { name: 'Sistem', description: 'Healthcheck' },
          ],
          components: {
            securitySchemes: {
              bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Token dari POST /v1/auth/login',
              },
              serviceApiKey: {
                type: 'apiKey',
                in: 'header',
                name: 'x-api-key',
                description: 'SERVICE_API_KEY untuk bot WhatsApp/Telegram',
              },
            },
          },
        },
        scalar: {
          theme: 'default',
          defaultHttpClient: { targetKey: 'js', clientKey: 'fetch' },
          hideDownloadButton: false,
        },
        exclude: { paths: ['/docs', '/docs/json'] },
      }),
    )
    .use(healthModule(ctx, API_VERSION))
    .group('/v1', (v1) =>
      v1
        .use(authModule(ctx))
        .use(usersModule(ctx))
        .use(menusModule(ctx))
        .use(ordersModule(ctx))
        .use(queueModule(ctx))
        .use(qrModule(ctx))
        .use(paymentsModule(ctx))
        .use(webhooksModule(ctx))
        .use(tablesModule(ctx))
        .use(stocksModule(ctx))
        .use(reportsModule(ctx))
        .use(waModule(ctx)),
    )
}

export type App = ReturnType<typeof createApp>

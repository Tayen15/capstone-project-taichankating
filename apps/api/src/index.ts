import { createApp } from './app.ts'
import { createDb } from './db/client.ts'
import { loadEnv } from './env.ts'
import { createMockGateway, createNgonleninGateway } from './lib/payment-gateway.ts'
import { reconcilePending } from './modules/payments/service.ts'

const env = loadEnv()
const database = createDb(env.databaseUrl)

if (env.runMigrations) {
  await database.migrate()
  console.info('Migrasi database selesai')
}

const gateway =
  env.payments.provider === 'ngonlenin'
    ? createNgonleninGateway({ ...env.payments.ngonlenin })
    : createMockGateway(env.payments.ngonlenin.webhookSecret)

if (!env.auth.required)
  console.warn('PERINGATAN: AUTH_REQUIRED=false — semua endpoint terbuka (dev saja)')
if (gateway.provider === 'mock') console.warn('Pembayaran memakai provider MOCK (dev saja)')

const app = createApp({
  db: database.db,
  corsOrigins: env.corsOrigins,
  production: env.production,
  trustProxy: env.trustProxy,
  publicWebUrl: env.publicWebUrl,
  auth: env.auth,
  gateway,
  qrTtlMinutes: env.payments.qrTtlMinutes,
  qrMaxPendingPerTable: env.payments.qrMaxPendingPerTable,
}).listen({ port: env.port, hostname: '0.0.0.0', maxRequestBodySize: 1024 * 1024 })

console.info(`API jalan di http://localhost:${env.port} (docs: /docs)`)

// Job latar: batalkan checkout QR basi & cek ulang QRIS yang menggantung (cadangan bila webhook telat).
let running = false
const timer = env.jobsEnabled
  ? setInterval(async () => {
      if (running) return
      running = true
      try {
        await reconcilePending(database.db, gateway, { qrTtlMinutes: env.payments.qrTtlMinutes })
      } catch (err) {
        console.error('Job rekonsiliasi gagal:', err instanceof Error ? err.message : err)
      } finally {
        running = false
      }
    }, 60_000)
  : undefined

const shutdown = async () => {
  if (timer) clearInterval(timer)
  await app.stop()
  await database.close()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

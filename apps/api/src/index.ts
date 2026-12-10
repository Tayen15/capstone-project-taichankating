import { createApp } from './app.ts'
import { createDb } from './db/client.ts'
import { loadEnv } from './env.ts'
import { expireStaleCheckouts } from './modules/checkouts/service.ts'

const env = loadEnv()
const database = createDb(env.databaseUrl)

if (env.runMigrations) {
  await database.migrate()
  console.info('Migrasi database selesai')
}

const app = createApp({
  db: database.db,
  corsOrigins: env.corsOrigins,
  auth: {
    required: env.authRequired,
    serviceApiKey: env.serviceApiKey,
    sessionTtlHours: env.sessionTtlHours,
  },
  payments: {
    provider: env.paymentProvider,
    webhookSecret: env.paymentWebhookSecret,
    apiUrl: env.ngonleninApiUrl,
    merchantId: env.ngonleninMerchantId,
    apiKey: env.ngonleninApiKey,
    defaultCustomerEmail: env.ngonleninDefaultCustomerEmail,
  },
  checkout: {
    ttlMinutes: env.checkoutTtlMinutes,
    maxPendingPerTable: env.checkoutMaxPendingPerTable,
  },
}).listen({
  port: env.port,
  hostname: '0.0.0.0',
})

console.info(`API jalan di http://localhost:${env.port} (docs: /openapi)`)

const expireTimer = setInterval(async () => {
  try {
    await expireStaleCheckouts(database.db)
  } catch (err) {
    console.error('Gagal kedaluwarsakan checkout QR:', err)
  }
}, 60_000)

const shutdown = async () => {
  clearInterval(expireTimer)
  await app.stop()
  await database.close()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

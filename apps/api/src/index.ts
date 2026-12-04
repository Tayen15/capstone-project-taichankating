import { createApp } from './app.ts'
import { createDb } from './db/client.ts'
import { loadEnv } from './env.ts'

const env = loadEnv()
const database = createDb(env.databaseUrl)

if (env.runMigrations) {
  await database.migrate()
  console.info('Migrasi database selesai')
}

const app = createApp({ db: database.db, corsOrigins: env.corsOrigins }).listen({
  port: env.port,
  hostname: '0.0.0.0',
})

console.info(`API jalan di http://localhost:${env.port} (docs: /openapi)`)

const shutdown = async () => {
  await app.stop()
  await database.close()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

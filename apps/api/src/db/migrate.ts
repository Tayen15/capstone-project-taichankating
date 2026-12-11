import { createDb } from './client.ts'

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL wajib diisi (lihat .env.example)')

const handle = createDb(url)
try {
  await handle.migrate()
  console.info('Migrasi selesai')
} finally {
  await handle.close()
}

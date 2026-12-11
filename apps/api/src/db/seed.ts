/**
 * Isi database dari data dummy `taichan_kating_full.sql`.
 *
 *   bun run db:seed               -> master (menu, kategori, meja, akun uji) + 2.600 pesanan dummy
 *   bun run db:seed --master-only -> hanya master data (untuk produksi / demo bersih)
 *
 * Master idempoten (ON CONFLICT DO NOTHING). Data dummy hanya dimuat kalau tabel `orders`
 * masih kosong, jadi aman dijalankan ulang dan tidak pernah menimpa transaksi nyata.
 */
import { sql } from 'drizzle-orm'
import { createDb, type Database, rowsOf } from './client.ts'

export const SEED_DIR = new URL('../../seed/', import.meta.url)

export async function readSeed(name: '01_master.sql' | '02_dummy.sql'): Promise<string> {
  return Bun.file(new URL(name, SEED_DIR)).text()
}

export async function countOrders(db: Database): Promise<number> {
  const [row] = rowsOf<{ n: number }>(await db.execute(sql`SELECT count(*)::int AS n FROM orders`))
  return row?.n ?? 0
}

export interface SeedResult {
  master: true
  dummy: 'loaded' | 'skipped_existing_orders' | 'skipped_flag'
  orders: number
}

export async function seed(
  db: Database,
  execScript: (script: string) => Promise<void>,
  { masterOnly = false } = {},
): Promise<SeedResult> {
  await execScript(await readSeed('01_master.sql'))
  let dummy: SeedResult['dummy'] = 'skipped_flag'
  if (!masterOnly) {
    if ((await countOrders(db)) > 0) {
      dummy = 'skipped_existing_orders'
    } else {
      await execScript(await readSeed('02_dummy.sql'))
      dummy = 'loaded'
    }
  }
  return { master: true, dummy, orders: await countOrders(db) }
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL wajib diisi (lihat .env.example)')
  if (process.env.NODE_ENV === 'production' && !process.argv.includes('--master-only')) {
    throw new Error('Seed data dummy dilarang di production. Pakai --master-only.')
  }
  const handle = createDb(url)
  try {
    const result = await seed(handle.db, handle.execScript, {
      masterOnly: process.argv.includes('--master-only'),
    })
    const note =
      result.dummy === 'loaded'
        ? 'data dummy dimuat'
        : result.dummy === 'skipped_existing_orders'
          ? 'data dummy dilewati (orders sudah berisi data)'
          : 'data dummy dilewati (--master-only)'
    console.info(`Seed selesai: master data OK, ${note}. Total pesanan: ${result.orders}`)
  } finally {
    await handle.close()
  }
}

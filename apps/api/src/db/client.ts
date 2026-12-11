import { sql } from 'drizzle-orm'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import * as schema from './schema.ts'

export type Schema = typeof schema

/**
 * Tipe DB yang dipakai service. Driver-agnostic supaya test bisa memakai PGlite
 * (Postgres in-process) tanpa Docker, sementara produksi memakai postgres-js.
 */
export type Database = PgDatabase<PgQueryResultHKT, Schema>

export const MIGRATIONS_FOLDER = new URL('../../drizzle', import.meta.url).pathname.replace(
  /^\/([A-Za-z]:)/,
  '$1',
)

/** Hasil `db.execute()` berbeda per driver (postgres-js: array, PGlite: `{ rows }`). */
export function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[]
  return ((result as { rows?: T[] }).rows ?? []) as T[]
}

/**
 * DB yang sudah berisi skema SQL tanpa riwayat migrasi Drizzle (mis. dimuat langsung dari
 * `taichan_kating_full.sql` di Supabase) ditandai sebagai sudah menjalankan migrasi awal,
 * supaya `db:migrate` tidak mencoba membuat ulang tabel.
 */
export async function baselineIfNeeded(db: Database): Promise<boolean> {
  const [state] = rowsOf<{ has_orders: boolean; has_journal: boolean }>(
    await db.execute(sql`
      SELECT to_regclass('public.orders') IS NOT NULL AS has_orders,
             to_regclass('drizzle.__drizzle_migrations') IS NOT NULL AS has_journal`),
  )
  if (!state?.has_orders) return false
  if (state.has_journal) {
    const [row] = rowsOf<{ n: number }>(
      await db.execute(sql`SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations`),
    )
    if ((row?.n ?? 0) > 0) return false
  }
  const [first] = readMigrationFiles({ migrationsFolder: MIGRATIONS_FOLDER })
  if (!first) return false
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS drizzle`)
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (
      id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint)`)
  await db.execute(
    sql`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (${first.hash}, ${first.folderMillis})`,
  )
  return true
}

export interface DbHandle {
  db: Database
  migrate(): Promise<void>
  /** Jalankan skrip SQL multi-statement apa adanya (dipakai seed). */
  execScript(script: string): Promise<void>
  close(): Promise<void>
}

export function createDb(databaseUrl: string): DbHandle {
  const client = postgres(databaseUrl, {
    max: Number(process.env.DB_POOL_MAX ?? 10),
    // Supabase/Neon pooler mode transaction (port 6543) tidak mendukung prepared statements.
    prepare: process.env.DB_PREPARE !== 'false',
    onnotice: () => {},
    connection: { application_name: 'taichan-api' },
  })
  const db = drizzle(client, { schema, casing: 'snake_case' })
  return {
    db: db as unknown as Database,
    async migrate() {
      if (await baselineIfNeeded(db as unknown as Database)) {
        console.info('Skema sudah ada: migrasi awal ditandai selesai (baseline)')
      }
      await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER })
    },
    async execScript(script) {
      await client.unsafe(script).simple()
    },
    close: () => client.end({ timeout: 5 }),
  }
}

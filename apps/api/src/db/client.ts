import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import * as schema from './schema.ts'

export type Schema = typeof schema

/**
 * Tipe DB yang dipakai service. Driver-agnostic supaya test bisa memakai PGlite
 * (Postgres in-memory) tanpa Docker, sementara produksi memakai postgres-js.
 */
export type Database = PgDatabase<PgQueryResultHKT, Schema>

export const MIGRATIONS_FOLDER = new URL('../../drizzle', import.meta.url).pathname.replace(
  /^\/([A-Za-z]:)/,
  '$1',
)

export function createDb(databaseUrl: string) {
  const client = postgres(databaseUrl, {
    max: Number(process.env.DB_POOL_MAX ?? 10),
    // Supabase/Neon pooler (transaction mode) tidak mendukung prepared statements.
    prepare: process.env.DB_PREPARE !== 'false',
  })
  const db = drizzle(client, { schema, casing: 'snake_case' })
  return {
    db: db as unknown as Database,
    migrate: () => migrate(db, { migrationsFolder: MIGRATIONS_FOLDER }),
    close: () => client.end({ timeout: 5 }),
  }
}

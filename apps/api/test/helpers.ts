import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { type AppOptions, createApp } from '../src/app.ts'
import { type Database, MIGRATIONS_FOLDER } from '../src/db/client.ts'
import * as schema from '../src/db/schema.ts'
import { seedMenus } from '../src/db/seed.ts'

/** Postgres in-memory (PGlite) + migrasi asli + menu dari ds/data/menus.csv. */
export async function createTestDb() {
  const client = new PGlite()
  const pg = drizzle(client, { schema, casing: 'snake_case' })
  await migrate(pg, { migrationsFolder: MIGRATIONS_FOLDER })
  const db = pg as unknown as Database
  await seedMenus(db)
  return { db, close: () => client.close() }
}

export async function createTestApp(options: Omit<AppOptions, 'db'> = {}) {
  const { db, close } = await createTestDb()
  const app = createApp({ db, ...options })
  return { app, db, close }
}

export function json(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  return new Request(`http://localhost${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

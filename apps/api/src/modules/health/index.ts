import { sql } from 'drizzle-orm'
import { Elysia, t } from 'elysia'
import type { Database } from '../../db/client.ts'

export const healthModule = (db: Database) =>
  new Elysia({ name: 'module.health', detail: { tags: ['Sistem'] } }).get(
    '/health',
    async ({ set }) => {
      const dbUp = await db
        .execute(sql`select 1`)
        .then(() => true)
        .catch(() => false)
      if (!dbUp) set.status = 503
      return { status: dbUp ? ('ok' as const) : ('degraded' as const), db: dbUp }
    },
    {
      response: {
        200: t.Object({ status: t.Literal('ok'), db: t.Boolean() }),
        503: t.Object({ status: t.Literal('degraded'), db: t.Boolean() }),
      },
      detail: {
        operationId: 'getHealth',
        summary: 'Cek kesehatan API dan koneksi database (untuk healthcheck deploy)',
      },
    },
  )

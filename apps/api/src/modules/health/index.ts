import { sql } from 'drizzle-orm'
import { Elysia, t } from 'elysia'
import type { AppContext } from '../../context.ts'

const Health = t.Object({
  status: t.Union([t.Literal('ok'), t.Literal('degraded')]),
  db: t.Boolean(),
  paymentProvider: t.String({ examples: ['ngonlenin'] }),
  version: t.String(),
})

export const healthModule = ({ db, gateway }: AppContext, version: string) =>
  new Elysia({ name: 'module.health', detail: { tags: ['Sistem'] } }).get(
    '/health',
    async ({ set }) => {
      const dbUp = await db
        .execute(sql`select 1`)
        .then(() => true)
        .catch(() => false)
      if (!dbUp) set.status = 503
      return {
        status: dbUp ? ('ok' as const) : ('degraded' as const),
        db: dbUp,
        paymentProvider: gateway.provider,
        version,
      }
    },
    {
      response: { 200: Health, 503: Health },
      detail: {
        operationId: 'getHealth',
        summary: 'Cek kesehatan API dan koneksi database (healthcheck deploy)',
      },
    },
  )

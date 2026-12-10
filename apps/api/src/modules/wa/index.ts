import { Elysia } from 'elysia'
import type { Database } from '../../db/client.ts'
import type { AuthHelper } from '../../lib/auth.ts'
import { errorModel } from '../../lib/errors.ts'
import { WaMessageListQuery, waModel } from './model.ts'
import { listWaMessages, logWaMessage } from './service.ts'

export const waModule = (db: Database, auth: AuthHelper) =>
  new Elysia({ name: 'module.wa', prefix: '/wa', detail: { tags: ['WhatsApp'] } })
    .use(errorModel)
    .use(waModel)
    .post(
      '/messages',
      async ({ body, set }) => {
        const res = await logWaMessage(db, body)
        set.status = res.created ? 201 : 200
        return res
      },
      {
        beforeHandle: auth.guard(['service', 'kasir', 'owner']),
        body: 'WaMessageCreate',
        parse: 'json',
        response: {
          200: 'WaMessageLogResult',
          201: 'WaMessageLogResult',
          401: 'ApiError',
          403: 'ApiError',
          404: 'ApiError',
          422: 'ApiError',
        },
        detail: {
          operationId: 'logWaMessage',
          summary: 'Catat log pesan WhatsApp + intent (idempoten by waMessageId)',
        },
      },
    )
    .get('/messages', ({ query }) => listWaMessages(db, query), {
      beforeHandle: auth.guard(['owner']),
      query: WaMessageListQuery,
      response: { 200: 'WaMessageList', 401: 'ApiError', 403: 'ApiError', 422: 'ApiError' },
      detail: {
        operationId: 'listWaMessages',
        summary: 'Riwayat pesan WhatsApp',
      },
    })

import { WA_DIRECTIONS, WA_INTENTS, type WaDirection, type WaIntent } from '@taichan/shared'
import { and, desc, eq, type SQL } from 'drizzle-orm'
import { Elysia, t } from 'elysia'
import type { AppContext } from '../../context.ts'
import { waMessages } from '../../db/schema.ts'
import * as fn from '../../db/sql.ts'
import { rolesNote, security } from '../../lib/auth.ts'
import { AppError, errorModel } from '../../lib/errors.ts'
import { IsoDateTime, List, tEnum, Uuid, WhatsappNumber } from '../../lib/schema.ts'

const BOT = ['service', 'owner'] as const
const OWNER = ['owner'] as const

const WaMessage = t.Object({
  id: Uuid(),
  waMessageId: t.String(),
  direction: tEnum(WA_DIRECTIONS),
  waPhone: WhatsappNumber,
  body: t.String(),
  intent: t.Nullable(tEnum(WA_INTENTS)),
  intentConfidence: t.Nullable(t.Number({ minimum: 0, maximum: 1 })),
  orderId: t.Nullable(Uuid()),
  createdAt: IsoDateTime,
})

const WaLogInput = t.Object({
  waMessageId: t.String({
    minLength: 1,
    maxLength: 128,
    description: 'ID dari Meta (wamid.*) — kunci idempotensi',
  }),
  direction: tEnum(WA_DIRECTIONS),
  waPhone: WhatsappNumber,
  body: t.String({ minLength: 1, maxLength: 4096 }),
  intent: t.Optional(tEnum(WA_INTENTS, 'Hasil model intent (hanya pesan masuk)')),
  intentConfidence: t.Optional(t.Number({ minimum: 0, maximum: 1 })),
  orderId: t.Optional(Uuid()),
})

const waModel = new Elysia({ name: 'model.wa' }).model({
  WaMessage,
  WaMessageList: List(WaMessage),
  WaLogResult: t.Object({ id: t.Nullable(Uuid()), duplicate: t.Boolean() }),
})

export const waModule = ({ db, auth }: AppContext) =>
  new Elysia({ name: 'module.wa', prefix: '/wa/messages', detail: { tags: ['WhatsApp'] } })
    .use(auth.plugin)
    .use(errorModel)
    .use(waModel)
    .post(
      '',
      async ({ body, set }) => {
        if (body.direction === 'outbound' && body.intent) {
          throw new AppError(422, 'INVALID_INPUT', 'Intent hanya untuk pesan masuk')
        }
        const id = await fn.logWaMessage(db, {
          waMessageId: body.waMessageId,
          direction: body.direction,
          waPhone: body.waPhone,
          body: body.body,
          intent: body.intent ?? null,
          confidence: body.intentConfidence ?? null,
          orderId: body.orderId ?? null,
        })
        set.status = id ? 201 : 200
        return { id, duplicate: id === null }
      },
      {
        auth: BOT,
        body: WaLogInput,
        response: {
          200: 'WaLogResult',
          201: 'WaLogResult',
          401: 'ApiError',
          403: 'ApiError',
          422: 'ApiError',
        },
        detail: {
          operationId: 'logWaMessage',
          summary: 'Catat pesan WhatsApp masuk/keluar + intent (bot)',
          description: `Idempoten per waMessageId: kiriman ulang dari Meta → 200 duplicate. ${rolesNote(BOT)}`,
          security: security(BOT),
        },
      },
    )
    .get(
      '',
      async ({ query }) => {
        const filters: SQL[] = []
        if (query.phone) filters.push(eq(waMessages.waPhone, query.phone))
        const rows = await db
          .select()
          .from(waMessages)
          .where(filters.length ? and(...filters) : undefined)
          .orderBy(desc(waMessages.createdAt))
          .limit(query.limit ?? 50)
        return {
          data: rows.map((r) => ({
            id: r.messageId,
            waMessageId: r.waMessageId,
            direction: r.direction as WaDirection,
            waPhone: r.waPhone,
            body: r.body,
            intent: r.intent as WaIntent | null,
            intentConfidence: r.intentConfidence,
            orderId: r.orderId,
            createdAt: r.createdAt.toISOString(),
          })),
        }
      },
      {
        auth: OWNER,
        query: t.Object({
          phone: t.Optional(WhatsappNumber),
          limit: t.Optional(t.Integer({ minimum: 1, maximum: 200, default: 50 })),
        }),
        response: { 200: 'WaMessageList', 401: 'ApiError', 403: 'ApiError', 422: 'ApiError' },
        detail: {
          operationId: 'listWaMessages',
          summary: 'Riwayat pesan WhatsApp (terbaru dulu)',
          description: rolesNote(OWNER),
          security: security(OWNER),
        },
      },
    )

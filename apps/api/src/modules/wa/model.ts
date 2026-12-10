import { CHAT_INTENTS, WA_DIRECTIONS } from '@taichan/shared'
import { Elysia, t } from 'elysia'
import { IsoDateTime, tEnum } from '../../lib/schema.ts'

export const WaDirection = tEnum(WA_DIRECTIONS, 'Arah pesan WhatsApp')
export const ChatIntent = tEnum(CHAT_INTENTS, 'Intent hasil model AI')

export const WaMessage = t.Object({
  id: t.String({ format: 'uuid' }),
  waMessageId: t.String(),
  direction: WaDirection,
  phone: t.String({ examples: ['6281234567890'] }),
  body: t.String(),
  intent: t.Nullable(ChatIntent),
  intentConfidence: t.Nullable(t.Number({ minimum: 0, maximum: 1 })),
  orderId: t.Nullable(t.String({ format: 'uuid' })),
  createdAt: IsoDateTime,
})

export const WaMessageCreate = t.Object({
  waMessageId: t.String({ minLength: 1, maxLength: 128 }),
  direction: WaDirection,
  phone: t.String({ pattern: '^62[0-9]{8,13}$', examples: ['6281234567890'] }),
  body: t.String({ minLength: 1, maxLength: 4000 }),
  intent: t.Optional(ChatIntent),
  intentConfidence: t.Optional(t.Number({ minimum: 0, maximum: 1 })),
  orderId: t.Optional(t.String({ format: 'uuid' })),
})

export const WaMessageLogResult = t.Object({
  created: t.Boolean(),
  message: WaMessage,
})

export const WaMessageListQuery = t.Object({
  phone: t.Optional(t.String({ pattern: '^62[0-9]{8,13}$' })),
  orderId: t.Optional(t.String({ format: 'uuid' })),
  limit: t.Optional(t.Integer({ minimum: 1, maximum: 200 })),
})

export const waModel = new Elysia({ name: 'model.wa' }).model({
  WaMessage,
  WaMessageList: t.Array(WaMessage),
  WaMessageCreate,
  WaMessageLogResult,
})

export type WaMessageDto = typeof WaMessage.static
export type WaMessageCreateInput = typeof WaMessageCreate.static
export type WaMessageListQueryInput = typeof WaMessageListQuery.static

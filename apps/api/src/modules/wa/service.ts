import { and, desc, eq, type SQL } from 'drizzle-orm'
import type { Database } from '../../db/client.ts'
import { orders, waMessages } from '../../db/schema.ts'
import { AppError, notFound } from '../../lib/errors.ts'
import type { WaMessageCreateInput, WaMessageDto, WaMessageListQueryInput } from './model.ts'

function toDto(row: typeof waMessages.$inferSelect): WaMessageDto {
  return {
    id: row.id,
    waMessageId: row.waMessageId,
    direction: row.direction,
    phone: row.phone,
    body: row.body,
    intent: row.intent,
    intentConfidence: row.intentConfidence,
    orderId: row.orderId,
    createdAt: row.createdAt.toISOString(),
  }
}

export async function logWaMessage(
  db: Database,
  input: WaMessageCreateInput,
): Promise<{ created: boolean; message: WaMessageDto }> {
  if (input.direction === 'outbound' && input.intent !== undefined) {
    throw new AppError(
      422,
      'INTENT_INBOUND_ONLY',
      'Intent hanya boleh diisi untuk pesan masuk (inbound)',
    )
  }

  if (input.orderId) {
    const [order] = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.id, input.orderId))
      .limit(1)
    if (!order) throw notFound('Pesanan')
  }

  const [inserted] = await db
    .insert(waMessages)
    .values({
      waMessageId: input.waMessageId.trim(),
      direction: input.direction,
      phone: input.phone.trim(),
      body: input.body,
      intent: input.intent ?? null,
      intentConfidence: input.intentConfidence ?? null,
      orderId: input.orderId ?? null,
    })
    .onConflictDoNothing({ target: waMessages.waMessageId })
    .returning()

  if (inserted) {
    return { created: true, message: toDto(inserted) }
  }

  const [existing] = await db
    .select()
    .from(waMessages)
    .where(eq(waMessages.waMessageId, input.waMessageId.trim()))
    .limit(1)

  return { created: false, message: toDto(existing!) }
}

export async function listWaMessages(
  db: Database,
  query: WaMessageListQueryInput,
): Promise<WaMessageDto[]> {
  const filters: SQL[] = []
  if (query.phone) filters.push(eq(waMessages.phone, query.phone))
  if (query.orderId) filters.push(eq(waMessages.orderId, query.orderId))

  const limit = Math.min(Math.max(query.limit ?? 50, 1), 200)
  const rows = await db
    .select()
    .from(waMessages)
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(desc(waMessages.createdAt))
    .limit(limit)

  return rows.map(toDto)
}

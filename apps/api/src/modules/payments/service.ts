import { createHash } from 'node:crypto'
import type { PaymentEventResult, PaymentEventSource } from '@taichan/shared'
import { and, desc, eq, inArray, isNotNull, isNull, ne } from 'drizzle-orm'
import type { Database } from '../../db/client.ts'
import { checkouts, diningTables, gatewayPayments, paymentEvents } from '../../db/schema.ts'
import { AppError, notFound } from '../../lib/errors.ts'
import type { PaymentGateway } from '../../lib/payment-gateway.ts'
import { convertCheckoutToOrder } from '../checkouts/service.ts'
import type { GatewayPaymentDto, MockSimulateInputDto, PaymentIssueDto } from './model.ts'

export type EventProcessResult = PaymentEventResult | 'duplicate_event'

export interface HandleGatewayEventInput {
  provider: string
  rawBody: string
  signature: string | undefined
  timestamp?: string
  nextSignature?: string
  source: PaymentEventSource
}

function buildDedupeKey(parsed: {
  ref: string
  eventId?: string
  status: string
  amount?: number
  paidAt?: Date
  txnId?: string
}): string {
  if (parsed.eventId) return parsed.eventId
  const raw = [
    parsed.ref,
    parsed.status,
    parsed.amount ?? '',
    parsed.paidAt?.toISOString() ?? '',
    parsed.txnId ?? '',
  ].join('|')
  return createHash('sha256').update(raw).digest('hex')
}

export async function handleGatewayEvent(
  db: Database,
  gateway: PaymentGateway,
  input: HandleGatewayEventInput,
): Promise<{ result: EventProcessResult }> {
  let json: unknown
  try {
    json = JSON.parse(input.rawBody)
  } catch {
    throw new AppError(400, 'BAD_REQUEST', 'Body webhook tidak bisa dibaca')
  }

  const event = gateway.parseEvent(json)
  if (!event) {
    throw new AppError(400, 'BAD_REQUEST', 'Format payload webhook tidak valid')
  }

  const mappedOutcome = gateway.mapStatus(event.status)
  const dedupeKey = buildDedupeKey(event)
  const signatureValid = gateway.verify(input.rawBody, input.signature, {
    timestamp: input.timestamp,
    nextSignature: input.nextSignature,
  })

  const [insertedEvent] = await db
    .insert(paymentEvents)
    .values({
      provider: input.provider,
      ref: event.ref,
      dedupeKey,
      source: input.source,
      reportedStatus: event.status,
      mappedOutcome,
      reportedAmount: event.amount ?? null,
      signatureValid,
      payload: json as Record<string, unknown>,
    })
    .onConflictDoNothing({
      target: [paymentEvents.provider, paymentEvents.dedupeKey],
    })
    .returning({ id: paymentEvents.id })

  if (!insertedEvent) {
    return { result: 'duplicate_event' }
  }

  if (!signatureValid) {
    await db
      .update(paymentEvents)
      .set({ result: 'invalid_signature' })
      .where(eq(paymentEvents.id, insertedEvent.id))
    return { result: 'invalid_signature' }
  }

  const [foundPayment] = await db
    .select()
    .from(gatewayPayments)
    .where(and(eq(gatewayPayments.provider, input.provider), eq(gatewayPayments.ref, event.ref)))
    .limit(1)

  if (!foundPayment) {
    await db
      .update(paymentEvents)
      .set({ result: 'unknown_payment' })
      .where(eq(paymentEvents.id, insertedEvent.id))
    return { result: 'unknown_payment' }
  }

  const result = await db.transaction(async (tx): Promise<PaymentEventResult> => {
    const [checkout] = await tx
      .select()
      .from(checkouts)
      .where(eq(checkouts.id, foundPayment.checkoutId))
      .for('update')

    const [payment] = await tx
      .select()
      .from(gatewayPayments)
      .where(eq(gatewayPayments.id, foundPayment.id))
      .for('update')

    if (!checkout || !payment) return 'unknown_payment'

    const now = new Date()
    const paidAt = event.paidAt ?? now
    const isPending = payment.status === 'pending'
    let outcomeResult: PaymentEventResult

    if (mappedOutcome === 'paid' && event.amount !== undefined && event.amount !== payment.amount) {
      outcomeResult = 'amount_mismatch'
    } else if (payment.status === 'paid') {
      outcomeResult = mappedOutcome === 'paid' ? 'no_change' : 'ignored_final'
    } else if (mappedOutcome === 'pending') {
      outcomeResult = isPending ? 'no_change' : 'ignored_stale'
    } else if (
      mappedOutcome === 'failed' ||
      mappedOutcome === 'expired' ||
      mappedOutcome === 'cancelled'
    ) {
      if (isPending) {
        await tx
          .update(gatewayPayments)
          .set({ status: mappedOutcome })
          .where(eq(gatewayPayments.id, payment.id))
        outcomeResult = 'applied'
      } else if (payment.status === mappedOutcome) {
        outcomeResult = 'no_change'
      } else {
        outcomeResult = 'ignored_stale'
      }
    } else {
      // mappedOutcome === 'paid'
      if (checkout.status !== 'menunggu_bayar' || checkout.orderId !== null) {
        await tx
          .update(gatewayPayments)
          .set({
            status: 'paid',
            paidAt,
            refundRequiredAt: now,
          })
          .where(eq(gatewayPayments.id, payment.id))
        outcomeResult = 'refund_required'
      } else {
        const [table] = await tx
          .select({ code: diningTables.code })
          .from(diningTables)
          .where(eq(diningTables.id, checkout.tableId))
          .limit(1)

        await tx
          .update(gatewayPayments)
          .set({ status: 'cancelled' })
          .where(
            and(
              eq(gatewayPayments.checkoutId, checkout.id),
              ne(gatewayPayments.id, payment.id),
              eq(gatewayPayments.status, 'pending'),
            ),
          )

        await tx
          .update(gatewayPayments)
          .set({
            status: 'paid',
            paidAt,
          })
          .where(eq(gatewayPayments.id, payment.id))

        await convertCheckoutToOrder(
          tx,
          checkout,
          table?.code ?? 'QR',
          {
            method: 'qris',
            reference: `gateway:${input.provider}:${event.ref}`,
            paidAt,
          },
          now,
        )

        outcomeResult = isPending ? 'applied' : 'applied_late'
      }
    }

    if (event.txnId && !payment.txnId) {
      await tx
        .update(gatewayPayments)
        .set({ txnId: event.txnId })
        .where(eq(gatewayPayments.id, payment.id))
    }

    await tx
      .update(paymentEvents)
      .set({
        result: outcomeResult,
        gatewayPaymentId: payment.id,
      })
      .where(eq(paymentEvents.id, insertedEvent.id))

    return outcomeResult
  })

  return { result }
}

export async function simulateMockPayment(
  db: Database,
  gateway: PaymentGateway,
  ref: string,
  input: MockSimulateInputDto,
) {
  const payload = {
    ref,
    eventId: crypto.randomUUID(),
    status: input.status,
    ...(input.amount !== undefined ? { amount: input.amount } : {}),
    paidAt: new Date().toISOString(),
  }
  const rawBody = JSON.stringify(payload)
  const signature = gateway.sign(rawBody)
  return handleGatewayEvent(db, gateway, {
    provider: 'mock',
    rawBody,
    signature,
    source: 'manual',
  })
}

export async function syncGatewayPayment(
  db: Database,
  gateway: PaymentGateway,
  id: string,
): Promise<{ result: EventProcessResult; status: string }> {
  const [payment] = await db
    .select()
    .from(gatewayPayments)
    .where(eq(gatewayPayments.id, id))
    .limit(1)
  if (!payment) throw notFound('Pembayaran gateway')

  if (payment.status === 'paid') {
    return { result: 'no_change', status: payment.status }
  }

  const remote = await gateway.getPaymentStatus(payment.ref)
  if (!remote) {
    return { result: 'no_change', status: payment.status }
  }

  const rawBody = JSON.stringify({
    ref: remote.ref,
    status: remote.status,
    amount: remote.amount,
    txnId: remote.txnId,
  })
  const signature = gateway.sign(rawBody)
  const { result } = await handleGatewayEvent(db, gateway, {
    provider: payment.provider,
    rawBody,
    signature,
    source: 'status_check',
  })

  const [updated] = await db
    .select({ status: gatewayPayments.status })
    .from(gatewayPayments)
    .where(eq(gatewayPayments.id, id))
    .limit(1)

  return { result, status: updated?.status ?? payment.status }
}

export async function listPaymentIssues(db: Database): Promise<PaymentIssueDto[]> {
  const refundRows = await db
    .select()
    .from(gatewayPayments)
    .where(and(isNotNull(gatewayPayments.refundRequiredAt), isNull(gatewayPayments.refundedAt)))
    .orderBy(desc(gatewayPayments.refundRequiredAt))

  const eventRows = await db
    .select({
      event: paymentEvents,
      checkoutId: gatewayPayments.checkoutId,
      expectedAmount: gatewayPayments.amount,
    })
    .from(paymentEvents)
    .leftJoin(gatewayPayments, eq(paymentEvents.gatewayPaymentId, gatewayPayments.id))
    .where(
      inArray(paymentEvents.result, ['amount_mismatch', 'invalid_signature', 'unknown_payment']),
    )
    .orderBy(desc(paymentEvents.receivedAt))

  const issues: PaymentIssueDto[] = [
    ...refundRows.map((row) => ({
      type: 'refund_required' as const,
      gatewayPaymentId: row.id,
      checkoutId: row.checkoutId,
      provider: row.provider,
      ref: row.ref,
      amount: row.amount,
      reportedAmount: null,
      occurredAt: row.refundRequiredAt!.toISOString(),
      note: 'Pembayaran diterima tetapi checkout sudah batal/kedaluwarsa atau sudah lunas',
    })),
    ...eventRows.map(({ event, checkoutId, expectedAmount }) => {
      const type = event.result as 'amount_mismatch' | 'invalid_signature' | 'unknown_payment'
      const note =
        type === 'amount_mismatch'
          ? 'Nominal dari gateway berbeda dengan tagihan'
          : type === 'invalid_signature'
            ? 'Signature webhook tidak valid'
            : 'Referensi pembayaran tidak ditemukan di database'
      return {
        type,
        gatewayPaymentId: event.gatewayPaymentId,
        checkoutId: checkoutId ?? null,
        provider: event.provider,
        ref: event.ref,
        amount: expectedAmount ?? null,
        reportedAmount: event.reportedAmount,
        occurredAt: event.receivedAt.toISOString(),
        note,
      }
    }),
  ]

  issues.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
  return issues
}

export async function markGatewayPaymentRefunded(
  db: Database,
  id: string,
): Promise<GatewayPaymentDto> {
  const [existing] = await db
    .select()
    .from(gatewayPayments)
    .where(eq(gatewayPayments.id, id))
    .limit(1)
  if (!existing) throw notFound('Pembayaran gateway')

  if (!existing.refundRequiredAt || existing.refundedAt) {
    throw new AppError(
      409,
      'NOT_REFUNDABLE',
      'Pembayaran tidak membutuhkan refund atau sudah ditandai selesai',
    )
  }

  const [updated] = await db
    .update(gatewayPayments)
    .set({ refundedAt: new Date() })
    .where(and(eq(gatewayPayments.id, id), isNull(gatewayPayments.refundedAt)))
    .returning()

  if (!updated) {
    throw new AppError(409, 'NOT_REFUNDABLE', 'Pembayaran sudah ditandai selesai di-refund')
  }

  return {
    id: updated.id,
    checkoutId: updated.checkoutId,
    provider: updated.provider,
    ref: updated.ref,
    amount: updated.amount,
    status: updated.status,
    paidAt: updated.paidAt ? updated.paidAt.toISOString() : null,
    refundRequiredAt: updated.refundRequiredAt ? updated.refundRequiredAt.toISOString() : null,
    refundedAt: updated.refundedAt ? updated.refundedAt.toISOString() : null,
  }
}

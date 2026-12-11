/**
 * Pembungkus bertipe untuk fungsi transaksi SQL (lihat `drizzle/0000_taichan_schema.sql`).
 *
 * Semua perubahan data bisnis (pesanan, tahapan, pembayaran, antrean, stok) WAJIB lewat sini.
 * Fungsi SQL-nya atomik, mengunci baris dengan urutan tetap (orders → payments), idempoten, dan
 * menolak urutan tahapan yang salah dengan pesan Bahasa Indonesia. Error SQL dipetakan ke HTTP
 * oleh `lib/errors.ts`.
 */
import type {
  OrderStage,
  OrderStatus,
  OrderType,
  PaymentEventOutcome,
  PaymentEventResult,
  PaymentEventSource,
  PaymentMethod,
  StaffOrderSource,
  WaDirection,
  WaIntent,
} from '@taichan/shared'
import { sql } from 'drizzle-orm'
import { type Database, rowsOf } from './client.ts'

/** Item pesanan untuk `create_order`. Menu dicari dari `menuId`, atau dari `menuName` (bot). */
export interface OrderItemInput {
  menuId?: string
  menuName?: string
  quantity: number
  note?: string | null
}

const itemsJson = (items: OrderItemInput[]) =>
  JSON.stringify(
    items.map((i) => ({
      menu_id: i.menuId ?? null,
      menu_name: i.menuName ?? null,
      quantity: i.quantity,
      note: i.note ?? null,
    })),
  )

export async function createOrder(
  db: Database,
  input: {
    customerName: string
    source: StaffOrderSource
    type: OrderType
    items: OrderItemInput[]
    createdBy?: string | null
    customerWa?: string | null
    notes?: string | null
    clientRequestId?: string | null
  },
): Promise<{ orderId: string }> {
  const [row] = rowsOf<{ order_id: string }>(
    await db.execute(sql`
      SELECT order_id FROM create_order(
        p_customer_name     => ${input.customerName},
        p_source            => ${input.source},
        p_type              => ${input.type},
        p_items             => ${itemsJson(input.items)}::jsonb,
        p_created_by        => ${input.createdBy ?? null}::uuid,
        p_customer_wa       => ${input.customerWa ?? null},
        p_notes             => ${input.notes ?? null},
        p_client_request_id => ${input.clientRequestId ?? null}::uuid)`),
  )
  return { orderId: row!.order_id }
}

export async function createQrOrder(
  db: Database,
  input: {
    qrToken: string
    items: OrderItemInput[]
    guestToken: string
    clientRequestId: string
    customerName?: string | null
    notes?: string | null
    maxPending: number
  },
): Promise<{ orderId: string; created: boolean }> {
  const [row] = rowsOf<{ order_id: string; created: boolean }>(
    await db.execute(sql`
      SELECT order_id, created FROM create_qr_order(
        p_qr_token          => ${input.qrToken},
        p_items             => ${itemsJson(input.items)}::jsonb,
        p_guest_token       => ${input.guestToken}::uuid,
        p_client_request_id => ${input.clientRequestId}::uuid,
        p_customer_name     => ${input.customerName ?? null},
        p_notes             => ${input.notes ?? null},
        p_max_pending       => ${input.maxPending}::int)`),
  )
  return { orderId: row!.order_id, created: row!.created }
}

export async function setOrderStage(
  db: Database,
  input: {
    orderId: string
    stage: OrderStage
    userId?: string | null
    expectedStage?: OrderStatus | null
    reason?: string | null
  },
): Promise<void> {
  await db.execute(sql`
    SELECT order_id FROM set_order_stage(
      p_order_id       => ${input.orderId}::uuid,
      p_stage          => ${input.stage},
      p_user_id        => ${input.userId ?? null}::uuid,
      p_expected_stage => ${input.expectedStage ?? null},
      p_reason         => ${input.reason ?? null})`)
}

export interface CreatedPayment {
  paymentId: string
  amount: number
  gatewayRef: string | null
}

export async function createPayment(
  db: Database,
  input: { orderId: string; method: PaymentMethod; provider?: string; expiresAt?: Date | null },
): Promise<CreatedPayment> {
  const [row] = rowsOf<{ payment_id: string; amount: number; gateway_ref: string | null }>(
    await db.execute(sql`
      SELECT payment_id, amount, gateway_ref FROM create_payment(
        p_order_id         => ${input.orderId}::uuid,
        p_method           => ${input.method},
        p_gateway_provider => ${input.provider ?? 'ngonlenin'},
        p_expires_at       => ${input.expiresAt?.toISOString() ?? null}::timestamptz)`),
  )
  return { paymentId: row!.payment_id, amount: row!.amount, gatewayRef: row!.gateway_ref }
}

export async function attachGatewayCheckout(
  db: Database,
  input: {
    paymentId: string
    txnId: string | null
    paymentUrl: string | null
    qrContent: string | null
    expiresAt: Date | null
  },
): Promise<void> {
  await db.execute(sql`
    SELECT payment_id FROM attach_gateway_checkout(
      p_payment_id     => ${input.paymentId}::uuid,
      p_gateway_txn_id => ${input.txnId},
      p_payment_url    => ${input.paymentUrl},
      p_qr_content     => ${input.qrContent},
      p_expires_at     => ${input.expiresAt?.toISOString() ?? null}::timestamptz)`)
}

export interface AppliedPaymentEvent {
  eventId: string | null
  paymentId: string | null
  orderId: string | null
  result: PaymentEventResult | 'duplicate_event'
}

export async function applyPaymentEvent(
  db: Database,
  input: {
    provider: string
    ref: string
    outcome: PaymentEventOutcome
    reportedStatus: string
    source: PaymentEventSource
    signatureValid: boolean
    reportedAmount?: number | null
    eventId?: string | null
    paidAt?: Date | null
    txnId?: string | null
    payload?: unknown
  },
): Promise<AppliedPaymentEvent> {
  const [row] = rowsOf<{
    event_id: string | null
    payment_id: string | null
    order_id: string | null
    result: AppliedPaymentEvent['result']
  }>(
    await db.execute(sql`
      SELECT event_id, payment_id, order_id, result FROM apply_payment_event(
        p_gateway_provider => ${input.provider},
        p_gateway_ref      => ${input.ref},
        p_mapped_outcome   => ${input.outcome},
        p_reported_status  => ${input.reportedStatus.slice(0, 40)},
        p_source           => ${input.source},
        p_signature_valid  => ${input.signatureValid},
        p_reported_amount  => ${input.reportedAmount ?? null}::int,
        p_event_id         => ${input.eventId?.slice(0, 128) ?? null},
        p_paid_at          => ${input.paidAt?.toISOString() ?? null}::timestamptz,
        p_gateway_txn_id   => ${input.txnId?.slice(0, 100) ?? null},
        p_payload          => ${input.payload === undefined ? null : JSON.stringify(input.payload)}::jsonb)`),
  )
  return {
    eventId: row?.event_id ?? null,
    paymentId: row?.payment_id ?? null,
    orderId: row?.order_id ?? null,
    result: row?.result ?? 'duplicate_event',
  }
}

export async function markPaymentRefunded(db: Database, paymentId: string): Promise<void> {
  await db.execute(sql`SELECT payment_id FROM mark_payment_refunded(${paymentId}::uuid)`)
}

export async function expireStaleQrOrders(db: Database, minutes: number): Promise<number> {
  const [row] = rowsOf<{ n: number }>(
    await db.execute(sql`SELECT expire_stale_qr_orders(${minutes}::int) AS n`),
  )
  return row?.n ?? 0
}

export async function rotateTableQr(db: Database, tableId: string): Promise<string | null> {
  const [row] = rowsOf<{ token: string | null }>(
    await db.execute(sql`SELECT rotate_table_qr(${tableId}::uuid) AS token`),
  )
  return row?.token ?? null
}

export async function getQueuePosition(
  db: Database,
  orderId: string,
): Promise<{ queueNumber: number | null; ordersAhead: number | null } | null> {
  const [row] = rowsOf<{ queue_number: number | null; orders_ahead: number | null }>(
    await db.execute(
      sql`SELECT queue_number, orders_ahead FROM get_queue_position(${orderId}::uuid)`,
    ),
  )
  return row ? { queueNumber: row.queue_number, ordersAhead: row.orders_ahead } : null
}

export async function getGuestOrderIds(db: Database, guestToken: string): Promise<string[]> {
  return rowsOf<{ order_id: string }>(
    await db.execute(sql`SELECT order_id FROM get_guest_orders(${guestToken}::uuid)`),
  ).map((r) => r.order_id)
}

export async function logWaMessage(
  db: Database,
  input: {
    waMessageId: string
    direction: WaDirection
    waPhone: string
    body: string
    intent?: WaIntent | null
    confidence?: number | null
    orderId?: string | null
  },
): Promise<string | null> {
  const [row] = rowsOf<{ id: string | null }>(
    await db.execute(sql`
      SELECT log_wa_message(
        p_wa_message_id => ${input.waMessageId},
        p_direction     => ${input.direction},
        p_wa_phone      => ${input.waPhone},
        p_body          => ${input.body},
        p_intent        => ${input.intent ?? null},
        p_confidence    => ${input.confidence ?? null}::numeric,
        p_order_id      => ${input.orderId ?? null}::uuid) AS id`),
  )
  return row?.id ?? null
}

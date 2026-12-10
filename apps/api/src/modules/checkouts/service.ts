import { type PaymentMethod, toBusinessDate } from '@taichan/shared'
import { and, asc, count, desc, eq, lt } from 'drizzle-orm'
import type { Database } from '../../db/client.ts'
import { type CheckoutItem, checkouts, diningTables, gatewayPayments } from '../../db/schema.ts'
import { AppError, notFound } from '../../lib/errors.ts'
import type { PaymentGateway } from '../../lib/payment-gateway.ts'
import { insertOrderTx, priceItems } from '../orders/service.ts'
import { releaseStock, reserveStock } from '../stocks/service.ts'
import type { CheckoutCreateInput, CheckoutDto, CheckoutPayInput } from './model.ts'

export interface CheckoutConfig {
  ttlMinutes: number
  maxPendingPerTable: number
}

type DbTx = Parameters<Parameters<Database['transaction']>[0]>[0]
type DbLike = Database | DbTx

function toDto(
  row: typeof checkouts.$inferSelect,
  tableCode: string,
  latestPayment: typeof gatewayPayments.$inferSelect | null,
): CheckoutDto {
  return {
    id: row.id,
    tableCode,
    customerName: row.customerName,
    status: row.status,
    totalPrice: row.totalPrice,
    items: row.items.map(({ stockReserved: _ignored, ...item }) => item),
    payment: latestPayment
      ? {
          id: latestPayment.id,
          provider: latestPayment.provider,
          status: latestPayment.status,
          paymentUrl: latestPayment.paymentUrl,
          qrContent: latestPayment.qrContent,
          expiresAt: latestPayment.expiresAt ? latestPayment.expiresAt.toISOString() : null,
        }
      : null,
    orderId: row.orderId,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  }
}

async function loadCheckoutDto(db: DbLike, id: string): Promise<CheckoutDto> {
  const row = await db.query.checkouts.findFirst({
    where: eq(checkouts.id, id),
    with: {
      table: true,
      gatewayPayments: {
        orderBy: [desc(gatewayPayments.createdAt)],
        limit: 1,
      },
    },
  })
  if (!row) throw notFound('Checkout')
  return toDto(row, row.table.code, row.gatewayPayments[0] ?? null)
}

export async function expireStaleCheckoutsTx(
  tx: DbTx,
  options: { now?: Date; tableId?: string } = {},
): Promise<number> {
  const now = options.now ?? new Date()
  const filters = [eq(checkouts.status, 'menunggu_bayar'), lt(checkouts.expiresAt, now)]
  if (options.tableId) filters.push(eq(checkouts.tableId, options.tableId))

  const stale = await tx
    .select()
    .from(checkouts)
    .where(and(...filters))
    .orderBy(asc(checkouts.id))
    .for('update', { skipLocked: true })

  for (const checkout of stale) {
    await tx.update(checkouts).set({ status: 'kedaluwarsa' }).where(eq(checkouts.id, checkout.id))
    await releaseStock(tx, checkout.businessDate, checkout.items)
    await tx
      .update(gatewayPayments)
      .set({ status: 'expired' })
      .where(
        and(eq(gatewayPayments.checkoutId, checkout.id), eq(gatewayPayments.status, 'pending')),
      )
  }

  return stale.length
}

export async function expireStaleCheckouts(
  db: Database,
  options: { now?: Date; tableId?: string } = {},
): Promise<number> {
  return db.transaction((tx) => expireStaleCheckoutsTx(tx, options))
}

export async function convertCheckoutToOrder(
  tx: DbTx,
  checkout: typeof checkouts.$inferSelect,
  tableCode: string,
  payment: { method: PaymentMethod; reference?: string | null; paidAt: Date },
  now: Date = new Date(),
) {
  const created = await insertOrderTx(
    tx,
    {
      pricedItems: checkout.items.map(({ stockReserved: _ignored, ...item }) => item),
      stockReserved: checkout.items.map((item) => item.stockReserved),
      customerName: checkout.customerName || `Meja ${tableCode}`,
      source: 'qr_meja',
      type: 'makan_di_tempat',
      note: checkout.note,
      payment,
    },
    now,
  )

  await tx
    .update(checkouts)
    .set({ status: 'lunas', orderId: created.id })
    .where(eq(checkouts.id, checkout.id))

  return created
}

export async function createCheckout(
  db: Database,
  gateway: PaymentGateway,
  config: CheckoutConfig,
  input: CheckoutCreateInput,
  now: Date = new Date(),
): Promise<{ created: boolean; checkout: CheckoutDto }> {
  const result = await db.transaction(async (tx) => {
    const [table] = await tx
      .select()
      .from(diningTables)
      .where(and(eq(diningTables.qrToken, input.qrToken), eq(diningTables.isActive, true)))
      .for('update')

    if (!table) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'QR meja tidak valid atau sudah tidak aktif, silakan pesan ke kasir',
      )
    }

    const [existing] = await tx
      .select()
      .from(checkouts)
      .where(eq(checkouts.clientRequestId, input.clientRequestId))
      .limit(1)

    if (existing) {
      if (existing.tableId !== table.id) {
        throw new AppError(
          409,
          'CLIENT_REQUEST_CONFLICT',
          'clientRequestId sudah dipakai untuk meja lain',
        )
      }
      return { created: false as const, checkoutId: existing.id }
    }

    await expireStaleCheckoutsTx(tx, { now, tableId: table.id })

    const [pending] = await tx
      .select({ value: count() })
      .from(checkouts)
      .where(and(eq(checkouts.tableId, table.id), eq(checkouts.status, 'menunggu_bayar')))

    if (Number(pending?.value ?? 0) >= config.maxPendingPerTable) {
      throw new AppError(
        409,
        'TABLE_PENDING_LIMIT',
        `Meja ${table.code} masih punya ${config.maxPendingPerTable} pesanan menunggu pembayaran. Selesaikan pembayaran dulu atau tunggu ${config.ttlMinutes} menit`,
      )
    }

    const priced = await priceItems(tx, input.items)
    const businessDate = toBusinessDate(now)
    const stockReserved = await reserveStock(tx, businessDate, priced)
    const checkoutItems: CheckoutItem[] = priced.map((item, idx) => ({
      ...item,
      stockReserved: stockReserved[idx] ?? false,
    }))
    const totalPrice = checkoutItems.reduce((sum, item) => sum + item.subtotal, 0)
    const expiresAt = new Date(now.getTime() + config.ttlMinutes * 60_000)

    const [inserted] = await tx
      .insert(checkouts)
      .values({
        tableId: table.id,
        businessDate,
        guestToken: input.guestToken,
        clientRequestId: input.clientRequestId,
        customerName: input.customerName?.trim() || `Meja ${table.code}`,
        note: input.note?.trim() || null,
        items: checkoutItems,
        totalPrice,
        status: 'menunggu_bayar',
        expiresAt,
        createdAt: now,
        updatedAt: now,
      })
      .returning()

    const paymentId = crypto.randomUUID()
    await tx.insert(gatewayPayments).values({
      id: paymentId,
      checkoutId: inserted!.id,
      provider: gateway.provider,
      ref: paymentId,
      amount: totalPrice,
      expiresAt,
      status: 'pending',
    })

    return {
      created: true as const,
      checkoutId: inserted!.id,
      paymentId,
      totalPrice,
      expiresAt,
      customerName: inserted!.customerName,
      businessDate,
      checkoutItems,
    }
  })

  if (result.created) {
    try {
      const charge = await gateway.createCharge({
        ref: result.paymentId,
        amount: result.totalPrice,
        expiresAt: result.expiresAt,
        customerName: result.customerName,
        customerEmail: input.customerEmail,
      })

      await db.transaction(async (tx) => {
        const [pay] = await tx
          .select()
          .from(gatewayPayments)
          .where(eq(gatewayPayments.id, result.paymentId))
          .for('update')
        if (!pay) return
        await tx
          .update(gatewayPayments)
          .set({
            txnId: pay.txnId ?? charge.txnId,
            ...(pay.status === 'pending'
              ? {
                  paymentUrl: charge.paymentUrl,
                  qrContent: charge.qrContent,
                  expiresAt: charge.expiresAt ?? pay.expiresAt,
                }
              : {}),
          })
          .where(eq(gatewayPayments.id, pay.id))
      })
    } catch (err) {
      await db.transaction(async (tx) => {
        await tx
          .update(gatewayPayments)
          .set({ status: 'failed' })
          .where(
            and(eq(gatewayPayments.id, result.paymentId), eq(gatewayPayments.status, 'pending')),
          )
        await tx
          .update(checkouts)
          .set({ status: 'dibatalkan' })
          .where(and(eq(checkouts.id, result.checkoutId), eq(checkouts.status, 'menunggu_bayar')))
        await releaseStock(tx, result.businessDate, result.checkoutItems)
      })
      throw err
    }
  }

  return {
    created: result.created,
    checkout: await loadCheckoutDto(db, result.checkoutId),
  }
}

export async function getCheckout(db: Database, id: string): Promise<CheckoutDto> {
  return loadCheckoutDto(db, id)
}

export async function listGuestCheckouts(
  db: Database,
  guestToken: string,
  date: string = toBusinessDate(),
): Promise<CheckoutDto[]> {
  const rows = await db.query.checkouts.findMany({
    where: and(eq(checkouts.guestToken, guestToken), eq(checkouts.businessDate, date)),
    with: {
      table: true,
      gatewayPayments: {
        orderBy: [desc(gatewayPayments.createdAt)],
        limit: 1,
      },
    },
    orderBy: [asc(checkouts.createdAt)],
  })
  return rows.map((row) => toDto(row, row.table.code, row.gatewayPayments[0] ?? null))
}

export async function payCheckoutAtCashier(
  db: Database,
  id: string,
  input: CheckoutPayInput,
  now: Date = new Date(),
): Promise<CheckoutDto> {
  await db.transaction(async (tx) => {
    const [checkout] = await tx.select().from(checkouts).where(eq(checkouts.id, id)).for('update')
    if (!checkout) throw notFound('Checkout')
    if (checkout.status !== 'menunggu_bayar') {
      throw new AppError(409, 'CHECKOUT_NOT_PENDING', 'Checkout sudah tidak menunggu pembayaran')
    }

    const [table] = await tx
      .select({ code: diningTables.code })
      .from(diningTables)
      .where(eq(diningTables.id, checkout.tableId))
      .limit(1)

    await tx
      .update(gatewayPayments)
      .set({ status: 'cancelled' })
      .where(
        and(eq(gatewayPayments.checkoutId, checkout.id), eq(gatewayPayments.status, 'pending')),
      )

    await convertCheckoutToOrder(
      tx,
      checkout,
      table?.code ?? 'QR',
      { method: input.method, reference: input.reference ?? null, paidAt: now },
      now,
    )
  })

  return loadCheckoutDto(db, id)
}

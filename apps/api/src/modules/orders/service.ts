import {
  ACTIVE_QUEUE_STATUSES,
  canTransition,
  isTakeaway,
  ORDER_STATUS_LABEL,
  type OrderStatus,
  type PaymentMethod,
  toBusinessDate,
} from '@taichan/shared'
import { and, asc, count, eq, inArray, lt, sql } from 'drizzle-orm'
import type { Database } from '../../db/client.ts'
import { menus, orderItems, orders, payments, type TakeawayChecklist } from '../../db/schema.ts'
import { AppError, notFound } from '../../lib/errors.ts'
import { releaseStock, reserveStock } from '../stocks/service.ts'
import type { OrderCreateInput, OrderDto } from './model.ts'

type OrderRow = typeof orders.$inferSelect & {
  items: (typeof orderItems.$inferSelect)[]
  payment: typeof payments.$inferSelect | null
}

function toDto(row: OrderRow): OrderDto {
  return {
    id: row.id,
    code: row.code,
    businessDate: row.businessDate,
    queueNumber: row.queueNumber,
    customerName: row.customerName,
    source: row.source,
    type: row.type,
    status: row.status,
    paymentStatus: row.paymentStatus,
    totalPrice: row.totalPrice,
    note: row.note,
    takeawayChecklist: row.takeawayChecklist ?? null,
    items: row.items.map((item) => ({
      menuId: item.menuId,
      menuName: item.menuName,
      quantity: item.quantity,
      price: item.price,
      subtotal: item.subtotal,
      spiceLevel: item.spiceLevel,
      sambalDipisah: item.sambalDipisah,
      note: item.note,
    })),
    payment: row.payment
      ? {
          method: row.payment.method,
          amount: row.payment.amount,
          reference: row.payment.reference,
          paidAt: row.payment.paidAt.toISOString(),
        }
      : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

const withRelations = {
  items: { orderBy: [asc(orderItems.id)] },
  payment: true as const,
}

export function formatOrderCode(businessDate: string, queueNumber: number): string {
  return `TK-${businessDate.replaceAll('-', '')}-${String(queueNumber).padStart(3, '0')}`
}

export async function getOrder(db: Database, id: string): Promise<OrderDto> {
  const row = await db.query.orders.findFirst({ where: eq(orders.id, id), with: withRelations })
  if (!row) throw notFound('Pesanan')
  return toDto(row)
}

export async function listOrders(
  db: Database,
  query: { date?: string; status?: OrderStatus | OrderStatus[] },
): Promise<OrderDto[]> {
  const date = query.date ?? toBusinessDate()
  const statuses = query.status === undefined ? [] : [query.status].flat()
  const rows = await db.query.orders.findMany({
    where: and(
      eq(orders.businessDate, date),
      statuses.length > 0 ? inArray(orders.status, statuses) : undefined,
    ),
    with: withRelations,
    // FIFO: nomor antrean kecil dilayani duluan
    orderBy: [asc(orders.queueNumber)],
  })
  return rows.map(toDto)
}

export interface PricedOrderItem {
  menuId: string
  menuName: string
  quantity: number
  price: number
  subtotal: number
  spiceLevel: OrderItemRow['spiceLevel']
  sambalDipisah: boolean
  note: string | null
}

type OrderItemRow = typeof orderItems.$inferSelect
type DbTx = Parameters<Parameters<Database['transaction']>[0]>[0]

export async function priceItems(
  db: Pick<Database, 'select'>,
  inputItems: OrderCreateInput['items'],
): Promise<PricedOrderItem[]> {
  const menuIds = [...new Set(inputItems.map((item) => item.menuId))]
  const found = await db
    .select()
    .from(menus)
    .where(and(inArray(menus.id, menuIds), eq(menus.isActive, true)))
  const byId = new Map(found.map((menu) => [menu.id, menu]))
  const missing = menuIds.filter((id) => !byId.has(id))
  if (missing.length > 0) {
    throw new AppError(422, 'MENU_UNAVAILABLE', `Menu tidak tersedia: ${missing.join(', ')}`, {
      menuIds: missing,
    })
  }

  return inputItems.map((item) => {
    const menu = byId.get(item.menuId)!
    const isSate = menu.category === 'sate'
    return {
      menuId: menu.id,
      menuName: menu.name,
      quantity: item.quantity,
      price: menu.price,
      subtotal: menu.price * item.quantity,
      spiceLevel: isSate ? (item.spiceLevel ?? 'sedang') : null,
      sambalDipisah: isSate ? Boolean(item.sambalDipisah) : false,
      note: item.note?.trim() || null,
    }
  })
}

export interface InsertOrderTxInput {
  pricedItems: PricedOrderItem[]
  customerName?: string | null
  source?: OrderRow['source']
  type: OrderRow['type']
  note?: string | null
  takeawayChecklist?: TakeawayChecklist
  payment?: {
    method: PaymentMethod
    reference?: string | null
    paidAt?: Date
  }
  stockReserved?: boolean[]
}

export async function insertOrderTx(tx: DbTx, input: InsertOrderTxInput, now: Date = new Date()) {
  const totalPrice = input.pricedItems.reduce((sum, item) => sum + item.subtotal, 0)
  const businessDate = toBusinessDate(now)
  const checklist: TakeawayChecklist | null = isTakeaway(input.type)
    ? (input.takeawayChecklist ?? {})
    : null

  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`queue:${businessDate}`}))`)
  const [last] = await tx
    .select({ max: sql<number>`coalesce(max(${orders.queueNumber}), 0)::int` })
    .from(orders)
    .where(eq(orders.businessDate, businessDate))
  const queueNumber = Number(last?.max ?? 0) + 1
  const code = formatOrderCode(businessDate, queueNumber)

  const [order] = await tx
    .insert(orders)
    .values({
      code,
      businessDate,
      queueNumber,
      customerName: input.customerName?.trim() || null,
      source: input.source ?? 'kasir',
      type: input.type,
      status: 'antre',
      paymentStatus: input.payment ? 'lunas' : 'belum_bayar',
      totalPrice,
      note: input.note?.trim() || null,
      takeawayChecklist: checklist,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: orders.id })

  await tx.insert(orderItems).values(
    input.pricedItems.map((item, idx) => ({
      ...item,
      orderId: order!.id,
      stockReserved: input.stockReserved?.[idx] ?? false,
    })),
  )

  if (input.payment) {
    await tx.insert(payments).values({
      orderId: order!.id,
      method: input.payment.method,
      amount: totalPrice,
      reference: input.payment.reference ?? null,
      paidAt: input.payment.paidAt ?? now,
    })
  }

  return { id: order!.id, code, businessDate, queueNumber }
}

/**
 * Buat pesanan baru. Harga diambil dari tabel menu (bukan dari klien), nomor antrean
 * dibagikan berurutan per tanggal bisnis dengan advisory lock supaya dua kasir yang
 * menyimpan bersamaan tidak mendapat nomor sama.
 */
export async function createOrder(
  db: Database,
  input: OrderCreateInput,
  now: Date = new Date(),
): Promise<OrderDto> {
  const pricedItems = await priceItems(db, input.items)
  const businessDate = toBusinessDate(now)

  const id = await db.transaction(async (tx) => {
    const stockReserved = await reserveStock(tx, businessDate, pricedItems)
    const created = await insertOrderTx(
      tx,
      {
        pricedItems,
        customerName: input.customerName,
        source: input.source,
        type: input.type,
        note: input.note,
        takeawayChecklist: input.takeawayChecklist,
        payment: input.payment,
        stockReserved,
      },
      now,
    )
    return created.id
  })

  return getOrder(db, id)
}

export async function updateOrderStatus(
  db: Database,
  id: string,
  to: OrderStatus,
): Promise<OrderDto> {
  const order = await getOrder(db, id)
  if (order.status === to) return order
  if (!canTransition(order.status, to)) {
    throw new AppError(
      409,
      'INVALID_STATUS_TRANSITION',
      `Status ${ORDER_STATUS_LABEL[order.status]} tidak bisa diubah ke ${ORDER_STATUS_LABEL[to]}`,
      { from: order.status, to },
    )
  }
  if (to === 'selesai' && order.paymentStatus !== 'lunas') {
    throw new AppError(409, 'ORDER_UNPAID', 'Pesanan belum lunas. Catat pembayaran dulu.')
  }

  if (to === 'dibatalkan') {
    await db.transaction(async (tx) => {
      await tx.update(orders).set({ status: to }).where(eq(orders.id, id))
      const rows = await tx
        .select({
          menuId: orderItems.menuId,
          quantity: orderItems.quantity,
          stockReserved: orderItems.stockReserved,
        })
        .from(orderItems)
        .where(eq(orderItems.orderId, id))
      await releaseStock(tx, order.businessDate, rows)
    })
  } else {
    await db.update(orders).set({ status: to }).where(eq(orders.id, id))
  }
  return getOrder(db, id)
}

export async function recordPayment(
  db: Database,
  id: string,
  input: { method: PaymentMethod; reference?: string },
): Promise<OrderDto> {
  const order = await getOrder(db, id)
  if (order.status === 'dibatalkan') {
    throw new AppError(409, 'ORDER_CANCELLED', 'Pesanan sudah dibatalkan')
  }
  if (order.paymentStatus === 'lunas') {
    throw new AppError(409, 'ALREADY_PAID', 'Pesanan sudah lunas')
  }
  await db.transaction(async (tx) => {
    await tx.insert(payments).values({
      orderId: id,
      method: input.method,
      amount: order.totalPrice,
      reference: input.reference ?? null,
    })
    await tx.update(orders).set({ paymentStatus: 'lunas' }).where(eq(orders.id, id))
  })
  return getOrder(db, id)
}

export async function updateTakeawayChecklist(
  db: Database,
  id: string,
  patch: TakeawayChecklist,
): Promise<OrderDto> {
  const order = await getOrder(db, id)
  if (!isTakeaway(order.type)) {
    throw new AppError(409, 'NOT_TAKEAWAY', 'Checklist bumbu hanya untuk pesanan bungkus / pickup')
  }
  await db
    .update(orders)
    .set({ takeawayChecklist: { ...order.takeawayChecklist, ...patch } })
    .where(eq(orders.id, id))
  return getOrder(db, id)
}

export async function getQueueTicket(db: Database, id: string) {
  const order = await getOrder(db, id)
  const isActive = (ACTIVE_QUEUE_STATUSES as readonly OrderStatus[]).includes(order.status)
  let ordersAhead = 0
  if (isActive) {
    const [row] = await db
      .select({ value: count() })
      .from(orders)
      .where(
        and(
          eq(orders.businessDate, order.businessDate),
          inArray(orders.status, [...ACTIVE_QUEUE_STATUSES]),
          lt(orders.queueNumber, order.queueNumber),
        ),
      )
    ordersAhead = Number(row?.value ?? 0)
  }
  return {
    id: order.id,
    code: order.code,
    businessDate: order.businessDate,
    queueNumber: order.queueNumber,
    customerName: order.customerName,
    type: order.type,
    status: order.status,
    paymentStatus: order.paymentStatus,
    totalPrice: order.totalPrice,
    ordersAhead,
    items: order.items.map(({ menuName, quantity, subtotal }) => ({
      menuName,
      quantity,
      subtotal,
    })),
    createdAt: order.createdAt,
  }
}

export async function getQueueBoard(db: Database, date: string = toBusinessDate()) {
  const rows = await db
    .select({ queueNumber: orders.queueNumber, status: orders.status })
    .from(orders)
    .where(
      and(eq(orders.businessDate, date), inArray(orders.status, ['antre', 'diproses', 'siap'])),
    )
    .orderBy(asc(orders.queueNumber))
  const pick = (status: OrderStatus) =>
    rows.filter((row) => row.status === status).map((row) => row.queueNumber)
  return {
    businessDate: date,
    waiting: pick('antre'),
    inProgress: pick('diproses'),
    ready: pick('siap'),
  }
}

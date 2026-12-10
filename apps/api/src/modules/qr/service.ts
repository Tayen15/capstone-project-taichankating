import { and, asc, eq, isNull } from 'drizzle-orm'
import type { AppContext } from '../../context.ts'
import { diningTables, menuCategories, menus, orders } from '../../db/schema.ts'
import * as fn from '../../db/sql.ts'
import { AppError } from '../../lib/errors.ts'
import type { OrderDto } from '../orders/model.ts'
import { getOrder, loadOrders } from '../orders/service.ts'
import { startGatewayPayment } from '../payments/service.ts'
import type { GuestOrderDto } from './model.ts'

const TOKEN = /^[a-f0-9]{32}$/

async function activeTable(ctx: AppContext, qrToken: string) {
  const [table] = TOKEN.test(qrToken)
    ? await ctx.db
        .select()
        .from(diningTables)
        .where(and(eq(diningTables.qrToken, qrToken), isNull(diningTables.deactivatedAt)))
        .limit(1)
    : []
  if (!table) {
    throw new AppError(
      404,
      'TABLE_NOT_FOUND',
      'QR meja tidak valid atau sudah tidak aktif, silakan pesan ke kasir',
    )
  }
  return table
}

export async function qrMenu(ctx: AppContext, qrToken: string) {
  const table = await activeTable(ctx, qrToken)
  const rows = await ctx.db
    .select({
      categoryId: menuCategories.categoryId,
      categoryName: menuCategories.name,
      menuId: menus.menuId,
      name: menus.name,
      price: menus.price,
    })
    .from(menus)
    .innerJoin(menuCategories, eq(menuCategories.categoryId, menus.categoryId))
    .where(isNull(menus.deactivatedAt))
    .orderBy(asc(menuCategories.sortOrder), asc(menus.name))
  const categories: {
    id: string
    name: string
    menus: { id: string; name: string; price: number }[]
  }[] = []
  for (const r of rows) {
    let cat = categories.find((c) => c.id === r.categoryId)
    if (!cat) {
      cat = { id: r.categoryId, name: r.categoryName, menus: [] }
      categories.push(cat)
    }
    cat.menus.push({ id: r.menuId, name: r.name, price: r.price })
  }
  return { table: { code: table.tableCode, seats: table.seats }, categories }
}

export function toGuestOrder(o: OrderDto): GuestOrderDto {
  return {
    id: o.id,
    tableCode: o.table?.code ?? null,
    queueNumber: o.queueNumber,
    status: o.status,
    paid: o.paid,
    totalAmount: o.totalAmount,
    items: o.items.map((i) => ({
      menuName: i.menuName,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      subtotal: i.subtotal,
    })),
    createdAt: o.createdAt,
    payment: o.payments.find((p) => p.method === 'gateway') ?? null,
  }
}

/** Pastikan pesanan QR yang belum dibayar punya link QRIS yang masih berlaku. */
async function ensurePayment(ctx: AppContext, order: OrderDto): Promise<OrderDto> {
  if (order.paid || order.status !== 'awaiting_payment') return order
  const pending = order.payments.find(
    (p) => p.status === 'pending' && (!p.expiresAt || new Date(p.expiresAt).getTime() > Date.now()),
  )
  if (pending) return order
  await startGatewayPayment(ctx.db, ctx.gateway, order.id, { ttlMinutes: ctx.config.qrTtlMinutes })
  return getOrder(ctx.db, order.id)
}

export async function createGuestOrder(
  ctx: AppContext,
  qrToken: string,
  input: {
    customerName?: string
    notes?: string
    items: { menuId: string; quantity: number; note?: string }[]
  },
  guestToken: string,
  idempotencyKey: string,
): Promise<{ order: GuestOrderDto; created: boolean }> {
  await activeTable(ctx, qrToken)
  const { orderId, created } = await fn.createQrOrder(ctx.db, {
    qrToken,
    items: input.items,
    guestToken,
    clientRequestId: idempotencyKey,
    customerName: input.customerName ?? null,
    notes: input.notes ?? null,
    maxPending: ctx.config.qrMaxPendingPerTable,
  })
  if (!created && !(await guestOwns(ctx, orderId, guestToken))) {
    throw new AppError(
      409,
      'IDEMPOTENCY_KEY_REUSED',
      'Idempotency-Key sudah dipakai perangkat lain',
    )
  }
  let order = await getOrder(ctx.db, orderId)
  order = await ensurePayment(ctx, order)
  return { order: toGuestOrder(order), created }
}

async function guestOwns(ctx: AppContext, orderId: string, guestToken: string): Promise<boolean> {
  const [row] = await ctx.db
    .select({ guestToken: orders.guestToken })
    .from(orders)
    .where(eq(orders.orderId, orderId))
    .limit(1)
  return row?.guestToken === guestToken
}

export async function guestOrders(ctx: AppContext, guestToken: string) {
  const ids = await fn.getGuestOrderIds(ctx.db, guestToken)
  return (await loadOrders(ctx.db, ids)).map(toGuestOrder)
}

/** Buat ulang link QRIS kalau yang lama kedaluwarsa. Hanya perangkat pemilik pesanan. */
export async function renewGuestPayment(ctx: AppContext, orderId: string, guestToken: string) {
  if (!(await guestOwns(ctx, orderId, guestToken))) {
    throw new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan')
  }
  const order = await getOrder(ctx.db, orderId)
  if (order.status !== 'awaiting_payment') {
    throw new AppError(409, 'NOT_AWAITING_PAYMENT', 'Pesanan ini tidak menunggu pembayaran')
  }
  return toGuestOrder(await ensurePayment(ctx, order))
}

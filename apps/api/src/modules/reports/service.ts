/**
 * Rekap penjualan (T36) dan dasbor (T37).
 *
 * Definisi angka (sama dengan notebook ds/analisis_penjualan_taichan_kating.ipynb):
 * - Pesanan dihitung = status bukan `dibatalkan` DAN status bayar `lunas`.
 * - Omzet           = jumlah total_price pesanan yang dihitung.
 * - Rata-rata       = omzet / jumlah pesanan yang dihitung.
 * - Per jam         = jam WIB dari created_at; rata-rata per hari dibagi jumlah hari aktif.
 */
import {
  BUSINESS_TIMEZONE,
  type MenuCategory,
  ORDER_SOURCES,
  ORDER_TYPES,
  PAYMENT_METHODS,
  toBusinessDate,
} from '@taichan/shared'
import { and, between, desc, eq, max, min, ne, type SQL, sql } from 'drizzle-orm'
import type { Database } from '../../db/client.ts'
import { menus, orderItems, orders, payments } from '../../db/schema.ts'
import { AppError } from '../../lib/errors.ts'
import type { DailyReportDto, SalesSummaryDto } from './model.ts'

const num = (value: unknown): number => Number(value ?? 0)
const countInt = sql<number>`count(*)::int`
const revenueSum = sql<number>`coalesce(sum(${orders.totalPrice}), 0)::bigint`
const hourWib = sql<number>`extract(hour from ${orders.createdAt} at time zone ${sql.raw(`'${BUSINESS_TIMEZONE}'`)})::int`

function counted(range: SQL): SQL {
  return and(range, ne(orders.status, 'dibatalkan'), eq(orders.paymentStatus, 'lunas'))!
}

export function addDays(date: string, days: number): string {
  const at = new Date(`${date}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + days)
  return at.toISOString().slice(0, 10)
}

export function daysBetween(from: string, to: string): number {
  return (
    Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1
  )
}

/** ISO weekday 1..7 (Senin..Minggu) */
function isoWeekday(date: string): number {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay()
  return day === 0 ? 7 : day
}

function weekStart(date: string): string {
  return addDays(date, 1 - isoWeekday(date))
}

const share = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0
const avg = (total: number, n: number) => (n > 0 ? Math.round(total / n) : 0)

function fillBreakdown<K extends string>(
  keys: readonly K[],
  rows: { key: K; orders: number; revenue: number }[],
) {
  return keys.map((key) => {
    const row = rows.find((r) => r.key === key)
    return { key, orders: num(row?.orders), revenue: num(row?.revenue) }
  })
}

async function menuSales(db: Database, where: SQL, totalRevenue: number, limit?: number) {
  const query = db
    .select({
      menuId: orderItems.menuId,
      menuName: menus.name,
      category: menus.category,
      quantity: sql<number>`sum(${orderItems.quantity})::int`,
      revenue: sql<number>`sum(${orderItems.subtotal})::bigint`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .innerJoin(menus, eq(orderItems.menuId, menus.id))
    .where(where)
    .groupBy(orderItems.menuId, menus.name, menus.category)
    .orderBy(desc(sql`sum(${orderItems.subtotal})`))
  const rows = limit ? await query.limit(limit) : await query
  return rows.map((row) => ({
    menuId: row.menuId,
    menuName: row.menuName,
    category: row.category as MenuCategory,
    quantity: num(row.quantity),
    revenue: num(row.revenue),
    revenueShare: share(num(row.revenue), totalRevenue),
  }))
}

async function breakdownBy<K extends string>(
  db: Database,
  column: typeof orders.type | typeof orders.source,
  keys: readonly K[],
  where: SQL,
) {
  const rows = await db
    .select({ key: column, orders: countInt, revenue: revenueSum })
    .from(orders)
    .where(where)
    .groupBy(column)
  return fillBreakdown(keys, rows as { key: K; orders: number; revenue: number }[])
}

async function hourBuckets(db: Database, where: SQL, activeDays: number) {
  const rows = await db
    .select({ hour: hourWib, orders: countInt, revenue: revenueSum })
    .from(orders)
    .where(where)
    .groupBy(hourWib)
    .orderBy(hourWib)
  return rows.map((row) => ({
    hour: num(row.hour),
    orders: num(row.orders),
    revenue: num(row.revenue),
    avgOrdersPerDay: activeDays > 0 ? Math.round((num(row.orders) / activeDays) * 10) / 10 : 0,
  }))
}

export async function getDailyReport(
  db: Database,
  date: string = toBusinessDate(),
): Promise<DailyReportDto> {
  const onDate = eq(orders.businessDate, date)
  const where = counted(onDate)

  const statusRows = await db
    .select({
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      orders: countInt,
      revenue: revenueSum,
    })
    .from(orders)
    .where(onDate)
    .groupBy(orders.status, orders.paymentStatus)

  let revenue = 0
  let paidOrders = 0
  let unpaidOrders = 0
  let cancelledOrders = 0
  for (const row of statusRows) {
    if (row.status === 'dibatalkan') cancelledOrders += num(row.orders)
    else if (row.paymentStatus === 'lunas') {
      paidOrders += num(row.orders)
      revenue += num(row.revenue)
    } else unpaidOrders += num(row.orders)
  }

  const methodRows = await db
    .select({ key: payments.method, orders: countInt, revenue: revenueSum })
    .from(orders)
    .innerJoin(payments, eq(payments.orderId, orders.id))
    .where(where)
    .groupBy(payments.method)

  return {
    date,
    totals: {
      revenue,
      paidOrders,
      averageTransaction: avg(revenue, paidOrders),
      unpaidOrders,
      cancelledOrders,
    },
    byMenu: await menuSales(db, where, revenue),
    byType: await breakdownBy(db, orders.type, ORDER_TYPES, where),
    bySource: await breakdownBy(db, orders.source, ORDER_SOURCES, where),
    byPaymentMethod: fillBreakdown(PAYMENT_METHODS, methodRows),
    byHour: await hourBuckets(db, where, paidOrders > 0 ? 1 : 0),
  }
}

export async function getSalesSummary(
  db: Database,
  query: { from?: string; to?: string },
): Promise<SalesSummaryDto> {
  const [bounds] = await db
    .select({ first: min(orders.businessDate), last: max(orders.businessDate) })
    .from(orders)
  const dataRange = bounds?.first && bounds.last ? { from: bounds.first, to: bounds.last } : null

  const to = query.to ?? dataRange?.to ?? toBusinessDate()
  const from = query.from ?? addDays(to, -29)
  if (from > to)
    throw new AppError(422, 'INVALID_RANGE', '`from` harus sebelum atau sama dengan `to`')
  const days = daysBetween(from, to)
  if (days > 366) throw new AppError(422, 'RANGE_TOO_LONG', 'Rentang maksimal 366 hari')

  const where = counted(between(orders.businessDate, from, to))

  const dailyRows = await db
    .select({ date: orders.businessDate, paidOrders: countInt, revenue: revenueSum })
    .from(orders)
    .where(where)
    .groupBy(orders.businessDate)
  const byDate = new Map(dailyRows.map((row) => [row.date, row]))

  const daily: SalesSummaryDto['daily'] = []
  const weekly = new Map<string, { weekStart: string; revenue: number; paidOrders: number }>()
  const weekdays = new Map<number, { days: number; orders: number; revenue: number }>()
  let revenue = 0
  let paidOrders = 0
  let activeDays = 0

  for (let i = 0; i < days; i++) {
    const date = addDays(from, i)
    const row = byDate.get(date)
    const dayRevenue = num(row?.revenue)
    const dayOrders = num(row?.paidOrders)
    daily.push({
      date,
      revenue: dayRevenue,
      paidOrders: dayOrders,
      averageTransaction: avg(dayRevenue, dayOrders),
    })
    revenue += dayRevenue
    paidOrders += dayOrders

    const week = weekStart(date)
    const w = weekly.get(week) ?? { weekStart: week, revenue: 0, paidOrders: 0 }
    w.revenue += dayRevenue
    w.paidOrders += dayOrders
    weekly.set(week, w)

    if (dayOrders > 0) {
      activeDays++
      const wd = isoWeekday(date)
      const bucket = weekdays.get(wd) ?? { days: 0, orders: 0, revenue: 0 }
      bucket.days++
      bucket.orders += dayOrders
      bucket.revenue += dayRevenue
      weekdays.set(wd, bucket)
    }
  }

  const previousFrom = addDays(from, -days)
  const previousTo = addDays(from, -1)
  const [previous] = await db
    .select({ revenue: revenueSum })
    .from(orders)
    .where(counted(between(orders.businessDate, previousFrom, previousTo)))
  const previousRevenue = num(previous?.revenue)

  return {
    range: { from, to, days },
    dataRange,
    totals: {
      revenue,
      paidOrders,
      averageTransaction: avg(revenue, paidOrders),
      activeDays,
      avgDailyRevenue: avg(revenue, activeDays),
      previousRevenue,
      revenueGrowth:
        previousRevenue > 0
          ? Math.round(((revenue - previousRevenue) / previousRevenue) * 1000) / 10
          : null,
    },
    daily,
    weekly: [...weekly.values()],
    topMenus: await menuSales(db, where, revenue, 10),
    byHour: await hourBuckets(db, where, activeDays),
    byWeekday: [1, 2, 3, 4, 5, 6, 7].map((weekday) => {
      const bucket = weekdays.get(weekday)
      return {
        weekday,
        avgOrders: bucket ? Math.round((bucket.orders / bucket.days) * 10) / 10 : 0,
        avgRevenue: bucket ? Math.round(bucket.revenue / bucket.days) : 0,
      }
    }),
    bySource: await breakdownBy(db, orders.source, ORDER_SOURCES, where),
    byType: await breakdownBy(db, orders.type, ORDER_TYPES, where),
  }
}

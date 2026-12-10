/**
 * Rekap harian (T36) & ringkasan dasbor (T37).
 *
 * Definisi angka = view `v_daily_sales` = layanan analytics `ds/api`:
 *   transaksi = pesanan tidak dibatalkan DAN punya pembayaran lunas sah (paid_at terisi,
 *   refund_required_at kosong); omzet = Σ payments.amount; tanggal = business_date (WIB);
 *   jam = jam WIB dari created_at. Analitik lanjutan (insight, matriks menu, dll.) ada di ds/api.
 */
import { ORDER_SOURCES, ORDER_TYPES, PAYMENT_METHODS, toBusinessDate } from '@taichan/shared'
import { sql } from 'drizzle-orm'
import { Elysia, t } from 'elysia'
import type { AppContext } from '../../context.ts'
import { type Database, rowsOf } from '../../db/client.ts'
import { rolesNote, security } from '../../lib/auth.ts'
import { AppError, errorModel } from '../../lib/errors.ts'
import { IsoDate, Rupiah, tEnum, Uuid } from '../../lib/schema.ts'

const STAFF = ['owner', 'cashier'] as const
const OWNER = ['owner'] as const
const Count = t.Integer({ minimum: 0 })
const Pct = t.Nullable(t.Number({ description: 'Persen 0–100, 1 desimal; null kalau pembagi 0' }))

const Breakdown = <K extends readonly string[]>(keys: K) =>
  t.Array(t.Object({ key: tEnum(keys), transactions: Count, revenue: Rupiah, share: Pct }))

const MenuSales = t.Object({
  menuId: Uuid(),
  menuName: t.String(),
  category: t.String(),
  quantity: Count,
  revenue: Rupiah,
  revenueShare: Pct,
})

const DailyReport = t.Object({
  date: IsoDate,
  totals: t.Object({
    revenue: Rupiah,
    transactions: Count,
    averageTransaction: t.Integer({ description: 'Omzet ÷ transaksi, dibulatkan' }),
    itemsSold: Count,
    cancelledOrders: Count,
    awaitingPaymentOrders: Count,
  }),
  byMenu: t.Array(MenuSales),
  bySource: Breakdown(ORDER_SOURCES),
  byType: Breakdown(ORDER_TYPES),
  byPaymentMethod: Breakdown(PAYMENT_METHODS),
  byHour: t.Array(
    t.Object({
      hour: t.Integer({ minimum: 0, maximum: 23 }),
      transactions: Count,
      revenue: Rupiah,
    }),
  ),
})

const SalesSummary = t.Object({
  range: t.Object({ from: IsoDate, to: IsoDate, days: Count }),
  dataRange: t.Nullable(
    t.Object(
      { from: IsoDate, to: IsoDate },
      { description: 'Tanggal pertama & terakhir yang punya transaksi' },
    ),
  ),
  previousRange: t.Object({ from: IsoDate, to: IsoDate }),
  totals: t.Object({
    revenue: Rupiah,
    transactions: Count,
    averageTransaction: t.Integer(),
    activeDays: t.Integer({ description: 'Hari yang punya transaksi' }),
    avgDailyRevenue: t.Integer({ description: 'Omzet ÷ hari buka' }),
    previousRevenue: Rupiah,
    revenueGrowth: Pct,
  }),
  daily: t.Array(
    t.Object({
      date: IsoDate,
      revenue: Rupiah,
      transactions: Count,
      averageTransaction: t.Integer(),
    }),
  ),
  weekly: t.Array(t.Object({ weekStart: IsoDate, revenue: Rupiah, transactions: Count })),
  topMenus: t.Array(MenuSales),
  byHour: t.Array(
    t.Object({ hour: t.Integer(), transactions: Count, revenue: Rupiah, avgPerDay: t.Number() }),
  ),
  byWeekday: t.Array(
    t.Object({
      weekday: t.Integer({ minimum: 1, maximum: 7, description: 'ISO: 1 = Senin' }),
      activeDays: Count,
      avgTransactions: t.Number(),
      avgRevenue: t.Integer(),
    }),
  ),
  bySource: Breakdown(ORDER_SOURCES),
  byType: Breakdown(ORDER_TYPES),
  byPaymentMethod: Breakdown(PAYMENT_METHODS),
})

const reportModel = new Elysia({ name: 'model.report' }).model({ DailyReport, SalesSummary })

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : null)
const num = (v: unknown) => Number(v ?? 0)

/** CTE transaksi sah di rentang tanggal (satu baris per pesanan). */
const trx = (from: string, to: string) => sql`
  trx AS (
    SELECT o.order_id, o.business_date, o.order_source, o.order_type, p.method, p.amount,
           extract(hour FROM o.created_at AT TIME ZONE 'Asia/Jakarta')::int AS hour
    FROM orders o
    JOIN payments p ON p.order_id = o.order_id AND p.paid_at IS NOT NULL AND p.refund_required_at IS NULL
    WHERE o.cancelled_at IS NULL AND o.business_date BETWEEN ${from}::date AND ${to}::date
  )`

async function breakdowns(db: Database, from: string, to: string) {
  const rows = rowsOf<{ dim: string; key: string; n: number; revenue: number }>(
    await db.execute(sql`
      WITH ${trx(from, to)}
      SELECT 'source' AS dim, order_source AS key, count(*)::int AS n, sum(amount)::bigint AS revenue FROM trx GROUP BY 2
      UNION ALL SELECT 'type', order_type, count(*)::int, sum(amount)::bigint FROM trx GROUP BY 2
      UNION ALL SELECT 'method', method, count(*)::int, sum(amount)::bigint FROM trx GROUP BY 2`),
  )
  const total = rows.filter((r) => r.dim === 'source').reduce((s, r) => s + num(r.n), 0)
  const pick = <K extends readonly string[]>(dim: string, keys: K) =>
    keys.map((key) => {
      const r = rows.find((x) => x.dim === dim && x.key === key)
      return {
        key: key as K[number],
        transactions: num(r?.n),
        revenue: num(r?.revenue),
        share: pct(num(r?.n), total),
      }
    })
  return {
    bySource: pick('source', ORDER_SOURCES),
    byType: pick('type', ORDER_TYPES),
    byPaymentMethod: pick('method', PAYMENT_METHODS),
  }
}

async function menuSales(db: Database, from: string, to: string, limit?: number) {
  const rows = rowsOf<{
    menu_id: string
    menu_name: string
    category: string
    qty: number
    revenue: number
  }>(
    await db.execute(sql`
      WITH ${trx(from, to)}
      SELECT m.menu_id, m.name AS menu_name, c.name AS category,
             sum(i.quantity)::int AS qty, sum(i.subtotal)::bigint AS revenue
      FROM trx JOIN order_items i ON i.order_id = trx.order_id
      JOIN menus m ON m.menu_id = i.menu_id JOIN menu_categories c ON c.category_id = m.category_id
      GROUP BY 1, 2, 3 ORDER BY revenue DESC, qty DESC, menu_name`),
  )
  const total = rows.reduce((s, r) => s + num(r.revenue), 0)
  const list = rows.map((r) => ({
    menuId: r.menu_id,
    menuName: r.menu_name,
    category: r.category,
    quantity: num(r.qty),
    revenue: num(r.revenue),
    revenueShare: pct(num(r.revenue), total),
  }))
  return limit ? list.slice(0, limit) : list
}

export async function dailyReport(db: Database, date: string) {
  const [totals] = rowsOf<Record<string, number>>(
    await db.execute(sql`
      WITH ${trx(date, date)}
      SELECT (SELECT count(*) FROM trx)::int AS transactions,
             (SELECT coalesce(sum(amount), 0) FROM trx)::bigint AS revenue,
             (SELECT coalesce(sum(i.quantity), 0) FROM trx JOIN order_items i ON i.order_id = trx.order_id)::int AS items,
             (SELECT count(*) FROM orders WHERE business_date = ${date}::date AND cancelled_at IS NOT NULL)::int AS cancelled,
             (SELECT count(*) FROM orders WHERE business_date = ${date}::date AND queued_at IS NULL AND cancelled_at IS NULL)::int AS awaiting`),
  )
  const hours = rowsOf<{ hour: number; n: number; revenue: number }>(
    await db.execute(
      sql`WITH ${trx(date, date)} SELECT hour, count(*)::int AS n, sum(amount)::bigint AS revenue FROM trx GROUP BY 1 ORDER BY 1`,
    ),
  )
  const revenue = num(totals?.revenue)
  const transactions = num(totals?.transactions)
  return {
    date,
    totals: {
      revenue,
      transactions,
      averageTransaction: transactions ? Math.round(revenue / transactions) : 0,
      itemsSold: num(totals?.items),
      cancelledOrders: num(totals?.cancelled),
      awaitingPaymentOrders: num(totals?.awaiting),
    },
    byMenu: await menuSales(db, date, date),
    ...(await breakdowns(db, date, date)),
    byHour: hours.map((h) => ({
      hour: num(h.hour),
      transactions: num(h.n),
      revenue: num(h.revenue),
    })),
  }
}

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
const diffDays = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1

export async function salesSummary(db: Database, query: { from?: string; to?: string }) {
  const [bounds] = rowsOf<{ first: string | null; last: string | null }>(
    await db.execute(
      sql`SELECT min(business_date)::text AS first, max(business_date)::text AS last FROM v_daily_sales`,
    ),
  )
  const dataRange = bounds?.first && bounds.last ? { from: bounds.first, to: bounds.last } : null
  const to = query.to ?? dataRange?.to ?? toBusinessDate()
  const from = query.from ?? addDays(to, -29)
  if (from > to)
    throw new AppError(422, 'INVALID_RANGE', 'Tanggal `from` harus sebelum atau sama dengan `to`')
  const days = diffDays(from, to)
  if (days > 366) throw new AppError(422, 'RANGE_TOO_LONG', 'Rentang maksimal 366 hari')
  const prevTo = addDays(from, -1)
  const prevFrom = addDays(prevTo, -(days - 1))

  const daily = rowsOf<{ d: string; n: number; revenue: number }>(
    await db.execute(sql`
      WITH ${trx(from, to)}
      SELECT g::date::text AS d, count(trx.order_id)::int AS n, coalesce(sum(trx.amount), 0)::bigint AS revenue
      FROM generate_series(${from}::date, ${to}::date, interval '1 day') g
      LEFT JOIN trx ON trx.business_date = g::date GROUP BY 1 ORDER BY 1`),
  )
  const [prev] = rowsOf<{ revenue: number }>(
    await db.execute(
      sql`WITH ${trx(prevFrom, prevTo)} SELECT coalesce(sum(amount), 0)::bigint AS revenue FROM trx`,
    ),
  )
  const hours = rowsOf<{ hour: number; n: number; revenue: number }>(
    await db.execute(
      sql`WITH ${trx(from, to)} SELECT hour, count(*)::int AS n, sum(amount)::bigint AS revenue FROM trx GROUP BY 1 ORDER BY 1`,
    ),
  )

  const dailyPoints = daily.map((r) => ({
    date: String(r.d).slice(0, 10),
    revenue: num(r.revenue),
    transactions: num(r.n),
    averageTransaction: num(r.n) ? Math.round(num(r.revenue) / num(r.n)) : 0,
  }))
  const revenue = dailyPoints.reduce((s, d) => s + d.revenue, 0)
  const transactions = dailyPoints.reduce((s, d) => s + d.transactions, 0)
  const active = dailyPoints.filter((d) => d.transactions > 0)
  const previousRevenue = num(prev?.revenue)

  const weeks = new Map<string, { revenue: number; transactions: number }>()
  for (const d of dailyPoints) {
    const day = new Date(`${d.date}T00:00:00Z`).getUTCDay() || 7
    const key = addDays(d.date, -(day - 1))
    const w = weeks.get(key) ?? { revenue: 0, transactions: 0 }
    w.revenue += d.revenue
    w.transactions += d.transactions
    weeks.set(key, w)
  }
  const byWeekday = [1, 2, 3, 4, 5, 6, 7].map((weekday) => {
    const sel = active.filter((d) => (new Date(`${d.date}T00:00:00Z`).getUTCDay() || 7) === weekday)
    const n = sel.length
    return {
      weekday,
      activeDays: n,
      avgTransactions: n
        ? Math.round((sel.reduce((s, d) => s + d.transactions, 0) / n) * 10) / 10
        : 0,
      avgRevenue: n ? Math.round(sel.reduce((s, d) => s + d.revenue, 0) / n) : 0,
    }
  })

  return {
    range: { from, to, days },
    dataRange,
    previousRange: { from: prevFrom, to: prevTo },
    totals: {
      revenue,
      transactions,
      averageTransaction: transactions ? Math.round(revenue / transactions) : 0,
      activeDays: active.length,
      avgDailyRevenue: active.length ? Math.round(revenue / active.length) : 0,
      previousRevenue,
      revenueGrowth: previousRevenue
        ? Math.round(((revenue - previousRevenue) / previousRevenue) * 1000) / 10
        : null,
    },
    daily: dailyPoints,
    weekly: [...weeks].map(([weekStart, w]) => ({ weekStart, ...w })),
    topMenus: await menuSales(db, from, to, 10),
    byHour: hours.map((h) => ({
      hour: num(h.hour),
      transactions: num(h.n),
      revenue: num(h.revenue),
      avgPerDay: active.length ? Math.round((num(h.n) / active.length) * 10) / 10 : 0,
    })),
    byWeekday,
    ...(await breakdowns(db, from, to)),
  }
}

export const reportsModule = ({ db, auth }: AppContext) =>
  new Elysia({ name: 'module.reports', prefix: '/reports', detail: { tags: ['Laporan'] } })
    .use(auth.plugin)
    .use(errorModel)
    .use(reportModel)
    .get('/daily', ({ query }) => dailyReport(db, query.date ?? toBusinessDate()), {
      auth: STAFF,
      query: t.Object({ date: t.Optional(IsoDate) }),
      response: { 200: 'DailyReport', 401: 'ApiError', 403: 'ApiError', 422: 'ApiError' },
      detail: {
        operationId: 'getDailyReport',
        summary: 'Rekap penjualan harian (T36)',
        description: `Omzet, transaksi, rata-rata, per menu, kanal, jenis, metode bayar, dan jam. Default hari ini (WIB). ${rolesNote(STAFF)}`,
        security: security(STAFF),
      },
    })
    .get('/summary', ({ query }) => salesSummary(db, query), {
      auth: OWNER,
      query: t.Object({ from: t.Optional(IsoDate), to: t.Optional(IsoDate) }),
      response: { 200: 'SalesSummary', 401: 'ApiError', 403: 'ApiError', 422: 'ApiError' },
      detail: {
        operationId: 'getSalesSummary',
        summary: 'Ringkasan dasbor penjualan (T37)',
        description:
          'Default 30 hari sampai tanggal terakhir yang punya transaksi. Pertumbuhan dibanding periode ' +
          `sebelumnya dengan panjang sama. Analitik lanjutan ada di layanan ds/api. ${rolesNote(OWNER)}`,
        security: security(OWNER),
      },
    })

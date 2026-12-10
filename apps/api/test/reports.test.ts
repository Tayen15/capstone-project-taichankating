/**
 * Angka laporan harus sama persis dengan view SQL (`v_daily_sales`, `v_menu_sales_daily`) yang juga
 * dipakai layanan analytics ds/api, diuji di atas 2.600 pesanan dummy `taichan_kating_full.sql`.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { sql } from 'drizzle-orm'
import { rowsOf } from '../src/db/client.ts'
import { createTestApp } from './helpers.ts'

let t: Awaited<ReturnType<typeof createTestApp>>
let owner: string
type DailyRow = {
  d: string
  transaction_count: number
  total_sales: number
  trx_cashier: number
  trx_whatsapp: number
  trx_qr_table: number
  total_cash: number
  total_qris: number
  total_gateway: number
}
let views: DailyRow[]

beforeAll(async () => {
  t = await createTestApp({ dummy: true })
  owner = await t.login('owner')
  views = rowsOf<DailyRow>(
    await t.db.execute(sql`
      SELECT business_date::text AS d, transaction_count, total_sales::int AS total_sales, trx_cashier,
             trx_whatsapp, trx_qr_table, total_cash::int AS total_cash, total_qris::int AS total_qris,
             total_gateway::int AS total_gateway
      FROM v_daily_sales ORDER BY 1`),
  )
}, 60_000)
afterAll(() => t.close())

describe('reports match v_daily_sales', () => {
  test('dummy data is loaded (84 days, Rp115.443.000)', () => {
    expect(views.length).toBe(84)
    expect(views.reduce((s, v) => s + v.total_sales, 0)).toBe(115_443_000)
  })

  test('daily report equals the view for sampled days', async () => {
    for (const v of [views[0]!, views[40]!, views.at(-1)!]) {
      const res = await t.req('GET', `/v1/reports/daily?date=${v.d}`, { token: owner })
      expect(res.status).toBe(200)
      const r = res.body
      expect(r.totals.transactions).toBe(v.transaction_count)
      expect(r.totals.revenue).toBe(v.total_sales)
      const src = Object.fromEntries(r.bySource.map((b: any) => [b.key, b.transactions]))
      expect(src).toEqual({
        cashier: v.trx_cashier,
        whatsapp: v.trx_whatsapp,
        qr_table: v.trx_qr_table,
      })
      const pay = Object.fromEntries(r.byPaymentMethod.map((b: any) => [b.key, b.revenue]))
      expect(pay).toEqual({
        cash: v.total_cash,
        qris_manual: v.total_qris,
        gateway: v.total_gateway,
      })
      expect(r.byMenu.reduce((s: number, m: any) => s + m.revenue, 0)).toBe(v.total_sales)
    }
  })

  test('summary over the whole period equals the view and menu view', async () => {
    const from = views[0]!.d
    const to = views.at(-1)!.d
    const res = await t.req('GET', `/v1/reports/summary?from=${from}&to=${to}`, { token: owner })
    expect(res.status).toBe(200)
    expect(res.body.totals.revenue).toBe(115_443_000)
    expect(res.body.totals.transactions).toBe(2501)
    expect(res.body.totals.activeDays).toBe(84)
    expect(res.body.daily.length).toBe(84)
    const [menu] = rowsOf<{ name: string; qty: number; revenue: number }>(
      await t.db.execute(sql`
        SELECT menu_name AS name, sum(qty_sold)::int AS qty, sum(revenue)::int AS revenue
        FROM v_menu_sales_daily GROUP BY 1 ORDER BY revenue DESC LIMIT 1`),
    )
    expect(res.body.topMenus[0]).toMatchObject({
      menuName: menu!.name,
      quantity: menu!.qty,
      revenue: menu!.revenue,
    })
  })

  test('summary defaults to the last 30 days that have data and compares with the period before', async () => {
    const res = await t.req('GET', '/v1/reports/summary', { token: owner })
    expect(res.body.range).toEqual({ from: '2026-10-25', to: '2026-11-23', days: 30 })
    expect(res.body.previousRange).toEqual({ from: '2026-09-25', to: '2026-10-24' })
    expect(res.body.totals.revenue).toBe(38_966_000)
    expect(res.body.totals.previousRevenue).toBe(45_366_000)
    expect(res.body.totals.revenueGrowth).toBe(-14.1)
  })

  test('cashiers see the daily recap but not the owner dashboard', async () => {
    const kasir = await t.login('kasir1')
    expect((await t.req('GET', '/v1/reports/daily', { token: kasir })).status).toBe(200)
    expect((await t.req('GET', '/v1/reports/summary', { token: kasir })).status).toBe(403)
    const bad = await t.req('GET', '/v1/reports/summary?from=2026-11-10&to=2026-11-01', {
      token: owner,
    })
    expect(bad.body.error.code).toBe('INVALID_RANGE')
  })
})

/**
 * Validasi T36/T37: angka rekap dari API harus sama dengan acuan di test/fixtures/*.csv
 * (hasil notebook DS versi CSV) saat database diisi data sintetis yang sama (apps/api/seed).
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Database } from '../src/db/client.ts'
import { seedOrders } from '../src/db/seed.ts'
import { getDailyReport, getSalesSummary } from '../src/modules/reports/service.ts'
import { createTestDb } from './helpers.ts'

let db: Database
let close: () => Promise<void>

async function readCsv(path: string) {
  const text = await Bun.file(new URL(`./fixtures/${path}`, import.meta.url)).text()
  const [header, ...lines] = text.trim().split(/\r?\n/)
  const keys = header!.split(',')
  return lines.map((line) => Object.fromEntries(line.split(',').map((v, i) => [keys[i]!, v])))
}

beforeAll(async () => {
  ;({ db, close } = await createTestDb())
  const result = await seedOrders(db)
  expect(result.orders).toBeGreaterThan(2000)
}, 60_000)
afterAll(() => close())

describe('reports match fixture output', () => {
  test('daily recap equals fixtures/rekap_harian.csv for every day', async () => {
    const expected = await readCsv('rekap_harian.csv')
    expect(expected.length).toBeGreaterThan(50)
    for (const row of expected) {
      const report = await getDailyReport(db, row.tanggal!)
      expect(report.totals.paidOrders).toBe(Number(row.pesanan))
      expect(report.totals.revenue).toBe(Number(row.penjualan))
      expect(report.totals.averageTransaction).toBe(Math.round(Number(row.rata_rata_transaksi)))
    }
  })

  test('menu sales over full range equal fixtures/penjualan_per_menu.csv', async () => {
    const expected = await readCsv('penjualan_per_menu.csv')
    const summary = await getSalesSummary(db, { from: '2026-10-05', to: '2026-11-30' })
    const top = new Map(summary.topMenus.map((m) => [m.menuName, m]))
    for (const row of expected.slice(0, 10)) {
      expect(top.get(row.menu_name!)?.quantity).toBe(Number(row.porsi))
      expect(top.get(row.menu_name!)?.revenue).toBe(Number(row.penjualan))
    }
  })

  test('average orders per hour equal fixtures/pesanan_per_jam.csv', async () => {
    const expected = await readCsv('pesanan_per_jam.csv')
    const summary = await getSalesSummary(db, { from: '2026-10-05', to: '2026-11-30' })
    for (const row of expected) {
      const bucket = summary.byHour.find((b) => b.hour === Number(row.jam))
      expect(bucket?.avgOrdersPerDay).toBeCloseTo(Number(row.rata_rata_pesanan), 1)
    }
  })

  test('summary totals are consistent with daily series', async () => {
    const summary = await getSalesSummary(db, { from: '2026-11-01', to: '2026-11-30' })
    expect(summary.range.days).toBe(30)
    expect(summary.daily).toHaveLength(30)
    const sum = summary.daily.reduce((s, d) => s + d.revenue, 0)
    expect(summary.totals.revenue).toBe(sum)
    expect(summary.weekly.reduce((s, w) => s + w.revenue, 0)).toBe(sum)
    expect(summary.totals.previousRevenue).toBeGreaterThan(0)
    expect(summary.totals.revenueGrowth).not.toBeNull()
  })

  test('default range ends at the last day with data', async () => {
    const summary = await getSalesSummary(db, {})
    expect(summary.dataRange).toEqual({ from: '2026-10-05', to: '2026-11-30' })
    expect(summary.range).toEqual({ from: '2026-11-01', to: '2026-11-30', days: 30 })
  })
})

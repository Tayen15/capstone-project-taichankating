import { Elysia, t } from 'elysia'
import type { Database } from '../../db/client.ts'
import { errorModel } from '../../lib/errors.ts'
import { IsoDate } from '../../lib/schema.ts'
import { reportModel, SummaryQuery } from './model.ts'
import { getDailyReport, getSalesSummary } from './service.ts'

export const reportsModule = (db: Database) =>
  new Elysia({ name: 'module.reports', prefix: '/reports', detail: { tags: ['Laporan'] } })
    .use(errorModel)
    .use(reportModel)
    .get('/daily', ({ query }) => getDailyReport(db, query.date), {
      query: t.Object({ date: t.Optional(IsoDate) }),
      response: { 200: 'DailyReport' },
      detail: {
        operationId: 'getDailyReport',
        summary: 'Rekap penjualan harian (T36)',
        description: 'Omzet, jumlah pesanan, rata-rata transaksi, per menu, per jenis, per jam.',
      },
    })
    .get('/summary', ({ query }) => getSalesSummary(db, query), {
      query: SummaryQuery,
      response: { 200: 'SalesSummary', 422: 'ApiError' },
      detail: {
        operationId: 'getSalesSummary',
        summary: 'Ringkasan dasbor penjualan (T37)',
        description:
          'Default 30 hari terakhir yang punya data. Tren omzet harian & mingguan, menu terlaris, jam & hari ramai, porsi kanal.',
      },
    })

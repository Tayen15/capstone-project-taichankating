import { Elysia, t } from 'elysia'
import type { Database } from '../../db/client.ts'
import type { AuthHelper } from '../../lib/auth.ts'
import { errorModel } from '../../lib/errors.ts'
import { IsoDate } from '../../lib/schema.ts'
import { reportModel, SummaryQuery } from './model.ts'
import { getDailyReport, getSalesSummary } from './service.ts'

export const reportsModule = (db: Database, auth: AuthHelper) =>
  new Elysia({ name: 'module.reports', prefix: '/reports', detail: { tags: ['Laporan'] } })
    .use(errorModel)
    .use(reportModel)
    .get('/daily', ({ query }) => getDailyReport(db, query.date), {
      beforeHandle: auth.guard(['owner']),
      query: t.Object({ date: t.Optional(IsoDate) }),
      response: { 200: 'DailyReport', 401: 'ApiError', 403: 'ApiError' },
      detail: {
        operationId: 'getDailyReport',
        summary: 'Rekap penjualan harian (T36)',
        description: 'Omzet, jumlah pesanan, rata-rata transaksi, per menu, per jenis, per jam.',
      },
    })
    .get('/summary', ({ query }) => getSalesSummary(db, query), {
      beforeHandle: auth.guard(['owner']),
      query: SummaryQuery,
      response: { 200: 'SalesSummary', 401: 'ApiError', 403: 'ApiError', 422: 'ApiError' },
      detail: {
        operationId: 'getSalesSummary',
        summary: 'Ringkasan dasbor penjualan (T37)',
        description:
          'Default 30 hari terakhir yang punya data. Tren omzet harian & mingguan, menu terlaris, jam & hari ramai, porsi kanal.',
      },
    })

import { Elysia, t } from 'elysia'
import type { Database } from '../../db/client.ts'
import type { AuthHelper } from '../../lib/auth.ts'
import { errorModel } from '../../lib/errors.ts'
import { StockDateQuery, stockModel } from './model.ts'
import { deleteStock, listStocks, upsertStock } from './service.ts'

export const stocksModule = (db: Database, auth: AuthHelper) =>
  new Elysia({ name: 'module.stocks', prefix: '/stocks', detail: { tags: ['Stok'] } })
    .use(errorModel)
    .use(stockModel)
    .get('', ({ query }) => listStocks(db, query.date), {
      beforeHandle: auth.guard(['kasir', 'owner']),
      query: StockDateQuery,
      response: { 200: 'StockList', 401: 'ApiError', 403: 'ApiError' },
      detail: {
        operationId: 'listStocks',
        summary: 'Daftar stok harian per menu',
        description: 'Menu yang tidak ada di daftar berarti stoknya tidak dibatasi.',
      },
    })
    .put('/:menuId', ({ params, body }) => upsertStock(db, params.menuId, body), {
      beforeHandle: auth.guard(['kasir', 'owner']),
      params: t.Object({ menuId: t.String() }),
      body: 'StockUpsert',
      parse: 'json',
      response: {
        200: 'Stock',
        401: 'ApiError',
        403: 'ApiError',
        404: 'ApiError',
        409: 'ApiError',
        422: 'ApiError',
      },
      detail: {
        operationId: 'upsertStock',
        summary: 'Atur atau perbarui stok harian menu',
      },
    })
    .delete('/:menuId', ({ params, query }) => deleteStock(db, params.menuId, query.date), {
      beforeHandle: auth.guard(['kasir', 'owner']),
      params: t.Object({ menuId: t.String() }),
      query: StockDateQuery,
      response: {
        200: 'StockDeleteResult',
        401: 'ApiError',
        403: 'ApiError',
        404: 'ApiError',
      },
      detail: {
        operationId: 'deleteStock',
        summary: 'Hapus batas stok harian menu (kembali tak terbatas)',
      },
    })

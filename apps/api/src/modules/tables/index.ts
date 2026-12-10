import { Elysia, t } from 'elysia'
import type { Database } from '../../db/client.ts'
import type { AuthHelper } from '../../lib/auth.ts'
import { errorModel } from '../../lib/errors.ts'
import { tableModel } from './model.ts'
import { createTable, getTableByToken, listTables, rotateTableQr, updateTable } from './service.ts'

const TableParams = t.Object({ id: t.String({ format: 'uuid' }) })

export const tablesModule = (db: Database, auth: AuthHelper) =>
  new Elysia({ name: 'module.tables', prefix: '/tables', detail: { tags: ['Meja'] } })
    .use(errorModel)
    .use(tableModel)
    .get('/by-token/:qrToken', ({ params }) => getTableByToken(db, params.qrToken), {
      params: t.Object({ qrToken: t.String() }),
      response: { 200: 'PublicTable', 404: 'ApiError' },
      detail: {
        operationId: 'getTableByToken',
        summary: 'Validasi token QR meja (publik)',
      },
    })
    .get('', () => listTables(db), {
      beforeHandle: auth.guard(['owner']),
      response: { 200: 'DiningTableList', 401: 'ApiError', 403: 'ApiError' },
      detail: { operationId: 'listTables', summary: 'Daftar meja dan token QR' },
    })
    .post(
      '',
      async ({ body, set }) => {
        set.status = 201
        return createTable(db, body)
      },
      {
        beforeHandle: auth.guard(['owner']),
        body: 'TableCreate',
        parse: 'json',
        response: {
          201: 'DiningTable',
          401: 'ApiError',
          403: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
        },
        detail: { operationId: 'createTable', summary: 'Tambah meja baru' },
      },
    )
    .patch('/:id', ({ params, body }) => updateTable(db, params.id, body), {
      beforeHandle: auth.guard(['owner']),
      params: TableParams,
      body: 'TableUpdate',
      parse: 'json',
      response: {
        200: 'DiningTable',
        401: 'ApiError',
        403: 'ApiError',
        404: 'ApiError',
        422: 'ApiError',
      },
      detail: { operationId: 'updateTable', summary: 'Ubah kapasitas atau status aktif meja' },
    })
    .post('/:id/rotate-qr', ({ params }) => rotateTableQr(db, params.id), {
      beforeHandle: auth.guard(['owner']),
      params: TableParams,
      response: { 200: 'DiningTable', 401: 'ApiError', 403: 'ApiError', 404: 'ApiError' },
      detail: { operationId: 'rotateTableQr', summary: 'Ganti token QR meja (token lama hangus)' },
    })

import { Elysia, t } from 'elysia'
import type { Database } from '../../db/client.ts'
import type { AuthHelper } from '../../lib/auth.ts'
import { errorModel } from '../../lib/errors.ts'
import { MenuListQuery, menuModel } from './model.ts'
import { createMenu, listMenus, updateMenu } from './service.ts'

export const menusModule = (db: Database, auth: AuthHelper) =>
  new Elysia({ name: 'module.menus', prefix: '/menus', detail: { tags: ['Menu'] } })
    .use(errorModel)
    .use(menuModel)
    .get('', ({ query }) => listMenus(db, query), {
      query: MenuListQuery,
      response: { 200: 'MenuList' },
      detail: {
        operationId: 'listMenus',
        summary: 'Daftar menu',
        description: 'Default hanya menu aktif. Dipakai kasir, bot Gen AI, dan DS.',
      },
    })
    .post(
      '',
      async ({ body, set }) => {
        set.status = 201
        return createMenu(db, body)
      },
      {
        beforeHandle: auth.guard(['owner']),
        body: 'MenuCreate',
        parse: 'json',
        response: {
          201: 'Menu',
          401: 'ApiError',
          403: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
        },
        detail: { operationId: 'createMenu', summary: 'Tambah menu' },
      },
    )
    .patch('/:id', ({ params, body }) => updateMenu(db, params.id, body), {
      beforeHandle: auth.guard(['owner']),
      params: t.Object({ id: t.String() }),
      body: 'MenuUpdate',
      parse: 'json',
      response: {
        200: 'Menu',
        401: 'ApiError',
        403: 'ApiError',
        404: 'ApiError',
        422: 'ApiError',
      },
      detail: { operationId: 'updateMenu', summary: 'Ubah harga / nama / status aktif menu' },
    })

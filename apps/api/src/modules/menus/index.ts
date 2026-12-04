import { Elysia, t } from 'elysia'
import type { Database } from '../../db/client.ts'
import { errorModel } from '../../lib/errors.ts'
import { MenuListQuery, menuModel } from './model.ts'
import { createMenu, listMenus, updateMenu } from './service.ts'

export const menusModule = (db: Database) =>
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
        body: 'MenuCreate',
        parse: 'json',
        response: { 201: 'Menu', 409: 'ApiError', 422: 'ApiError' },
        detail: { operationId: 'createMenu', summary: 'Tambah menu' },
      },
    )
    .patch('/:id', ({ params, body }) => updateMenu(db, params.id, body), {
      params: t.Object({ id: t.String() }),
      body: 'MenuUpdate',
      parse: 'json',
      response: { 200: 'Menu', 404: 'ApiError', 422: 'ApiError' },
      detail: { operationId: 'updateMenu', summary: 'Ubah harga / nama / status aktif menu' },
    })

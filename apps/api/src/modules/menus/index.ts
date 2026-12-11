import { asc, eq, isNull, type SQL, sql } from 'drizzle-orm'
import { Elysia, t } from 'elysia'
import type { AppContext } from '../../context.ts'
import type { Database } from '../../db/client.ts'
import { condiments, menuCategories, menus } from '../../db/schema.ts'
import { rolesNote, security } from '../../lib/auth.ts'
import { assertNotStale, errorModel, notFound } from '../../lib/errors.ts'
import {
  ExpectedUpdatedAt,
  IsoDateTime,
  List,
  NullableDateTime,
  Rupiah,
  Uuid,
} from '../../lib/schema.ts'

const OWNER = ['owner'] as const

const Menu = t.Object({
  id: Uuid(),
  name: t.String({ examples: ['Taichan Crispy'] }),
  categoryId: Uuid(),
  category: t.String({ examples: ['Taichan'] }),
  price: Rupiah,
  active: t.Boolean(),
  updatedAt: IsoDateTime,
})
const Category = t.Object({
  id: Uuid(),
  name: t.String({ examples: ['Minuman'] }),
  sortOrder: t.Integer(),
})
const Condiment = t.Object({
  id: Uuid(),
  name: t.String({ examples: ['Sambal'] }),
  active: t.Boolean(),
  deactivatedAt: NullableDateTime,
})
const Price = t.Integer({ minimum: 1, maximum: 1_000_000, description: 'Rupiah' })

const menuModel = new Elysia({ name: 'model.menu' }).model({
  Menu,
  MenuList: List(Menu),
  Category,
  CategoryList: List(Category),
  Condiment,
  CondimentList: List(Condiment),
})

async function loadMenus(db: Database, where?: SQL) {
  const rows = await db
    .select({ menu: menus, category: menuCategories.name, sortOrder: menuCategories.sortOrder })
    .from(menus)
    .innerJoin(menuCategories, eq(menuCategories.categoryId, menus.categoryId))
    .where(where)
    .orderBy(asc(menuCategories.sortOrder), asc(menus.name))
  return rows.map(({ menu: m, category }) => ({
    id: m.menuId,
    name: m.name,
    categoryId: m.categoryId,
    category,
    price: m.price,
    active: m.deactivatedAt === null,
    updatedAt: m.updatedAt.toISOString(),
  }))
}

async function getMenu(db: Database, id: string) {
  const [menu] = await loadMenus(db, eq(menus.menuId, id))
  if (!menu) throw notFound('Menu')
  return menu
}

const toCondiment = (c: typeof condiments.$inferSelect) => ({
  id: c.condimentId,
  name: c.name,
  active: c.deactivatedAt === null,
  deactivatedAt: c.deactivatedAt?.toISOString() ?? null,
})

export const menusModule = ({ db, auth }: AppContext) =>
  new Elysia({ name: 'module.menus', detail: { tags: ['Menu'] } })
    .use(auth.plugin)
    .use(errorModel)
    .use(menuModel)
    .get(
      '/menus',
      async ({ query }) => ({
        data: await loadMenus(db, query.includeInactive ? undefined : isNull(menus.deactivatedAt)),
      }),
      {
        query: t.Object({
          includeInactive: t.Optional(
            t.Boolean({ description: 'Sertakan menu nonaktif (untuk halaman pengaturan)' }),
          ),
        }),
        response: { 200: 'MenuList', 422: 'ApiError' },
        detail: {
          operationId: 'listMenus',
          summary: 'Daftar menu & harga',
          description: 'Publik. Urut kategori lalu nama. Dipakai kasir, QR meja, dan bot.',
        },
      },
    )
    .post(
      '/menus',
      async ({ body, set }) => {
        const [row] = await db
          .insert(menus)
          .values({ name: body.name.trim(), categoryId: body.categoryId, price: body.price })
          .returning({ id: menus.menuId })
        set.status = 201
        return getMenu(db, row!.id)
      },
      {
        auth: OWNER,
        body: t.Object({
          name: t.String({ minLength: 1, maxLength: 60 }),
          categoryId: Uuid(),
          price: Price,
        }),
        response: {
          201: 'Menu',
          401: 'ApiError',
          403: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
        },
        detail: {
          operationId: 'createMenu',
          summary: 'Tambah menu',
          description: rolesNote(OWNER),
          security: security(OWNER),
        },
      },
    )
    .patch(
      '/menus/:id',
      async ({ params, body }) => {
        await db.transaction(async (tx) => {
          // Kunci baris menu: dua owner yang mengubah bersamaan jadi bergiliran, dan
          // `expectedUpdatedAt` memastikan perubahan yang tidak dilihat tidak tertimpa.
          const [current] = await tx
            .select({ updatedAt: menus.updatedAt })
            .from(menus)
            .where(eq(menus.menuId, params.id))
            .for('update')
          if (!current) throw notFound('Menu')
          assertNotStale(current.updatedAt, body.expectedUpdatedAt)
          await tx
            .update(menus)
            .set({
              ...(body.name ? { name: body.name.trim() } : {}),
              ...(body.categoryId ? { categoryId: body.categoryId } : {}),
              ...(body.price ? { price: body.price } : {}),
              ...(body.active === undefined
                ? {}
                : {
                    deactivatedAt: body.active
                      ? null
                      : sql`coalesce(${menus.deactivatedAt}, now())`,
                  }),
            })
            .where(eq(menus.menuId, params.id))
        })
        return getMenu(db, params.id)
      },
      {
        auth: OWNER,
        params: t.Object({ id: Uuid('ID menu') }),
        body: t.Object({
          name: t.Optional(t.String({ minLength: 1, maxLength: 60 })),
          categoryId: t.Optional(Uuid()),
          price: t.Optional(Price),
          active: t.Optional(
            t.Boolean({ description: 'false = tidak dijual lagi (riwayat tetap aman)' }),
          ),
          expectedUpdatedAt: t.Optional(ExpectedUpdatedAt),
        }),
        response: {
          200: 'Menu',
          401: 'ApiError',
          403: 'ApiError',
          404: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
        },
        detail: {
          operationId: 'updateMenu',
          summary: 'Ubah nama, kategori, harga, atau status jual menu',
          description: `Harga baru hanya berlaku untuk pesanan baru (item lama menyimpan harga saat itu). Kirim \`expectedUpdatedAt\` agar perubahan owner lain tidak tertimpa (409 STALE_STATE). ${rolesNote(OWNER)}`,
          security: security(OWNER),
        },
      },
    )
    .get(
      '/menu-categories',
      async () => ({
        data: (await db.select().from(menuCategories).orderBy(asc(menuCategories.sortOrder))).map(
          (c) => ({
            id: c.categoryId,
            name: c.name,
            sortOrder: c.sortOrder,
          }),
        ),
      }),
      {
        response: { 200: 'CategoryList' },
        detail: {
          operationId: 'listMenuCategories',
          summary: 'Daftar kategori menu',
          description: 'Publik.',
        },
      },
    )
    .post(
      '/menu-categories',
      async ({ body, set }) => {
        const [row] = await db
          .insert(menuCategories)
          .values({ name: body.name.trim(), sortOrder: body.sortOrder ?? 0 })
          .returning()
        set.status = 201
        return { id: row!.categoryId, name: row!.name, sortOrder: row!.sortOrder }
      },
      {
        auth: OWNER,
        body: t.Object({
          name: t.String({ minLength: 1, maxLength: 40 }),
          sortOrder: t.Optional(t.Integer({ minimum: 0, maximum: 100 })),
        }),
        response: {
          201: 'Category',
          401: 'ApiError',
          403: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
        },
        detail: {
          operationId: 'createMenuCategory',
          summary: 'Tambah kategori menu',
          description: rolesNote(OWNER),
          security: security(OWNER),
        },
      },
    )
    .get(
      '/condiments',
      async ({ query }) => ({
        data: (
          await db
            .select()
            .from(condiments)
            .where(query.includeInactive ? undefined : isNull(condiments.deactivatedAt))
            .orderBy(asc(condiments.name))
        ).map(toCondiment),
      }),
      {
        auth: ['owner', 'cashier'] as const,
        query: t.Object({ includeInactive: t.Optional(t.Boolean()) }),
        response: { 200: 'CondimentList', 401: 'ApiError', 403: 'ApiError', 422: 'ApiError' },
        detail: {
          operationId: 'listCondiments',
          summary: 'Master pelengkap bungkus (sambal, jeruk nipis, …)',
          description: 'Pelengkap aktif otomatis jadi checklist di setiap pesanan bungkus/pick-up.',
          security: security(['owner', 'cashier']),
        },
      },
    )
    .post(
      '/condiments',
      async ({ body, set }) => {
        const [row] = await db.insert(condiments).values({ name: body.name.trim() }).returning()
        set.status = 201
        return toCondiment(row!)
      },
      {
        auth: OWNER,
        body: t.Object({ name: t.String({ minLength: 1, maxLength: 40 }) }),
        response: {
          201: 'Condiment',
          401: 'ApiError',
          403: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
        },
        detail: {
          operationId: 'createCondiment',
          summary: 'Tambah pelengkap',
          description: rolesNote(OWNER),
          security: security(OWNER),
        },
      },
    )
    .patch(
      '/condiments/:id',
      async ({ params, body }) => {
        const [row] = await db
          .update(condiments)
          .set({
            ...(body.name ? { name: body.name.trim() } : {}),
            ...(body.active === undefined
              ? {}
              : {
                  deactivatedAt: body.active
                    ? null
                    : sql`coalesce(${condiments.deactivatedAt}, now())`,
                }),
          })
          .where(eq(condiments.condimentId, params.id))
          .returning()
        if (!row) throw notFound('Pelengkap')
        return toCondiment(row)
      },
      {
        auth: OWNER,
        params: t.Object({ id: Uuid('ID pelengkap') }),
        body: t.Object({
          name: t.Optional(t.String({ minLength: 1, maxLength: 40 })),
          active: t.Optional(t.Boolean()),
        }),
        response: {
          200: 'Condiment',
          401: 'ApiError',
          403: 'ApiError',
          404: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
        },
        detail: {
          operationId: 'updateCondiment',
          summary: 'Ubah atau nonaktifkan pelengkap',
          description: rolesNote(OWNER),
          security: security(OWNER),
        },
      },
    )

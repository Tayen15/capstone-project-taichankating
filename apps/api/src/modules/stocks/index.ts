import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import { Elysia, t } from 'elysia'
import type { AppContext } from '../../context.ts'
import type { Database } from '../../db/client.ts'
import { dailyStocks, menuCategories, menus } from '../../db/schema.ts'
import { rolesNote, security } from '../../lib/auth.ts'
import { AppError, errorModel, notFound } from '../../lib/errors.ts'
import { IsoDate, Uuid } from '../../lib/schema.ts'

const STAFF = ['owner', 'cashier'] as const
const OWNER = ['owner'] as const

const StockItem = t.Object({
  menuId: Uuid(),
  menuName: t.String(),
  category: t.String(),
  limited: t.Boolean({ description: 'false = stok tidak dibatasi' }),
  initialStock: t.Nullable(t.Integer({ minimum: 0 })),
  remainingStock: t.Nullable(t.Integer({ minimum: 0 })),
  soldOut: t.Boolean(),
})
const StockList = t.Object({ date: IsoDate, data: t.Array(StockItem) })

const stockModel = new Elysia({ name: 'model.stock' }).model({ StockList })

async function stockList(db: Database, date: string) {
  const rows = await db
    .select({
      menuId: menus.menuId,
      menuName: menus.name,
      category: menuCategories.name,
      initialStock: dailyStocks.initialStock,
      remainingStock: dailyStocks.remainingStock,
    })
    .from(menus)
    .innerJoin(menuCategories, eq(menuCategories.categoryId, menus.categoryId))
    .leftJoin(
      dailyStocks,
      and(eq(dailyStocks.menuId, menus.menuId), eq(dailyStocks.stockDate, date)),
    )
    .where(isNull(menus.deactivatedAt))
    .orderBy(asc(menuCategories.sortOrder), asc(menus.name))
  return {
    date,
    data: rows.map((r) => ({
      ...r,
      limited: r.initialStock !== null,
      soldOut: r.remainingStock === 0,
    })),
  }
}

export const stocksModule = ({ db, auth }: AppContext) =>
  new Elysia({ name: 'module.stocks', prefix: '/stocks', detail: { tags: ['Stok'] } })
    .use(auth.plugin)
    .use(errorModel)
    .use(stockModel)
    .get('/:date', ({ params }) => stockList(db, params.date), {
      auth: STAFF,
      params: t.Object({ date: IsoDate }),
      response: { 200: 'StockList', 401: 'ApiError', 403: 'ApiError', 422: 'ApiError' },
      detail: {
        operationId: 'getStocks',
        summary: 'Stok harian semua menu aktif',
        description: `Menu tanpa baris stok = tidak dibatasi. Stok berkurang otomatis saat pesanan dibuat & kembali saat batal. ${rolesNote(STAFF)}`,
        security: security(STAFF),
      },
    })
    .put(
      '/:date',
      async ({ params, body }) => {
        const ids = body.items.map((i) => i.menuId)
        if (new Set(ids).size !== ids.length) {
          throw new AppError(422, 'VALIDATION_ERROR', 'Menu yang sama tidak boleh muncul dua kali')
        }
        // Urut menu_id = urutan kunci yang sama dengan create_order → tidak saling deadlock.
        const items = [...body.items].sort((a, b) => a.menuId.localeCompare(b.menuId))
        await db.transaction(async (tx) => {
          for (const item of items) {
            // Upsert atomik (baris dikunci oleh ON CONFLICT). Porsi terjual (awal − sisa) dihitung
            // dari baris terkunci, jadi pesanan yang masuk bersamaan tidak hilang hitungannya.
            const [row] = await tx
              .insert(dailyStocks)
              .values({
                menuId: item.menuId,
                stockDate: params.date,
                initialStock: item.initialStock,
                remainingStock: item.initialStock,
              })
              .onConflictDoUpdate({
                target: [dailyStocks.menuId, dailyStocks.stockDate],
                set: {
                  remainingStock: sql`${dailyStocks.remainingStock} + (excluded.initial_stock - ${dailyStocks.initialStock})`,
                  initialStock: sql`excluded.initial_stock`,
                },
                // Stok awal tidak boleh di bawah porsi yang sudah terjual.
                setWhere: sql`excluded.initial_stock >= ${dailyStocks.initialStock} - ${dailyStocks.remainingStock}`,
              })
              .returning({ id: dailyStocks.stockId })
            if (!row) {
              const [cur] = await tx
                .select({
                  i: dailyStocks.initialStock,
                  r: dailyStocks.remainingStock,
                  name: menus.name,
                })
                .from(dailyStocks)
                .innerJoin(menus, eq(menus.menuId, dailyStocks.menuId))
                .where(
                  and(eq(dailyStocks.menuId, item.menuId), eq(dailyStocks.stockDate, params.date)),
                )
              throw new AppError(
                409,
                'STOCK_BELOW_SOLD',
                `Stok awal ${cur?.name ?? 'menu'} minimal ${(cur?.i ?? 0) - (cur?.r ?? 0)} (sudah terjual)`,
                { menuId: item.menuId, sold: (cur?.i ?? 0) - (cur?.r ?? 0) },
              )
            }
          }
        })
        return stockList(db, params.date)
      },
      {
        auth: OWNER,
        params: t.Object({ date: IsoDate }),
        body: t.Object({
          items: t.Array(
            t.Object({ menuId: Uuid(), initialStock: t.Integer({ minimum: 0, maximum: 10_000 }) }),
            {
              minItems: 1,
              maxItems: 100,
            },
          ),
        }),
        response: {
          200: 'StockList',
          401: 'ApiError',
          403: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
        },
        detail: {
          operationId: 'setStocks',
          summary: 'Atur stok awal menu untuk satu tanggal',
          description: `Kalau stok sudah ada, sisa disesuaikan dengan selisih stok awal (porsi terjual tetap). Stok awal di bawah porsi terjual → 409 STOCK_BELOW_SOLD. ${rolesNote(OWNER)}`,
          security: security(OWNER),
        },
      },
    )
    .delete(
      '/:date/:menuId',
      async ({ params }) => {
        const removed = await db
          .delete(dailyStocks)
          .where(and(eq(dailyStocks.stockDate, params.date), eq(dailyStocks.menuId, params.menuId)))
          .returning({ id: dailyStocks.stockId })
        if (removed.length === 0) throw notFound('Stok menu pada tanggal itu')
        return stockList(db, params.date)
      },
      {
        auth: OWNER,
        params: t.Object({ date: IsoDate, menuId: Uuid() }),
        response: {
          200: 'StockList',
          401: 'ApiError',
          403: 'ApiError',
          404: 'ApiError',
          422: 'ApiError',
        },
        detail: {
          operationId: 'removeStock',
          summary: 'Hapus batas stok menu (jadi tidak dibatasi)',
          description: rolesNote(OWNER),
          security: security(OWNER),
        },
      },
    )

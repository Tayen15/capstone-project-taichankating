import { toBusinessDate } from '@taichan/shared'
import { and, asc, eq, gte, sql } from 'drizzle-orm'
import type { Database } from '../../db/client.ts'
import { dailyStocks, menus } from '../../db/schema.ts'
import { AppError, notFound } from '../../lib/errors.ts'
import type { StockDto, StockUpsertInput } from './model.ts'

type DbOrTx = Pick<Database, 'select' | 'insert' | 'update' | 'delete'>

export interface StockReserveItem {
  menuId: string
  menuName: string
  quantity: number
}

export interface StockReleaseItem {
  menuId: string
  quantity: number
  stockReserved: boolean
}

/**
 * Kurangi stok harian secara atomik per menu (diurutkan berdasarkan menuId agar bebas deadlock).
 * Menu tanpa baris di `daily_stocks` untuk tanggal bisnis dianggap tak terbatas.
 */
export async function reserveStock(
  tx: DbOrTx,
  businessDate: string,
  items: readonly StockReserveItem[],
): Promise<boolean[]> {
  const grouped = new Map<string, { menuName: string; quantity: number }>()
  for (const item of items) {
    const prev = grouped.get(item.menuId)
    if (prev) {
      prev.quantity += item.quantity
    } else {
      grouped.set(item.menuId, { menuName: item.menuName, quantity: item.quantity })
    }
  }

  const sortedIds = [...grouped.keys()].sort()
  const reservedByMenu = new Map<string, boolean>()
  const shortages: { menuId: string; menuName: string; remaining: number }[] = []

  for (const menuId of sortedIds) {
    const { menuName, quantity } = grouped.get(menuId)!
    const [updated] = await tx
      .update(dailyStocks)
      .set({ remainingStock: sql`${dailyStocks.remainingStock} - ${quantity}` })
      .where(
        and(
          eq(dailyStocks.menuId, menuId),
          eq(dailyStocks.businessDate, businessDate),
          gte(dailyStocks.remainingStock, quantity),
        ),
      )
      .returning({ id: dailyStocks.id })

    if (updated) {
      reservedByMenu.set(menuId, true)
      continue
    }

    const [existing] = await tx
      .select({ remainingStock: dailyStocks.remainingStock })
      .from(dailyStocks)
      .where(and(eq(dailyStocks.menuId, menuId), eq(dailyStocks.businessDate, businessDate)))
      .limit(1)

    if (existing) {
      shortages.push({ menuId, menuName, remaining: existing.remainingStock })
    } else {
      reservedByMenu.set(menuId, false)
    }
  }

  if (shortages.length > 0) {
    throw new AppError(
      409,
      'OUT_OF_STOCK',
      `Stok tidak cukup: ${shortages.map((s) => s.menuName).join(', ')}`,
      { items: shortages.map(({ menuId, remaining }) => ({ menuId, remaining })) },
    )
  }

  return items.map((item) => reservedByMenu.get(item.menuId) ?? false)
}

/**
 * Kembalikan stok hanya untuk item yang benar-benar memesan stok saat dibuat,
 * dibatasi maksimal `initial_stock`.
 */
export async function releaseStock(
  tx: DbOrTx,
  businessDate: string,
  items: readonly StockReleaseItem[],
): Promise<void> {
  const grouped = new Map<string, number>()
  for (const item of items) {
    if (!item.stockReserved) continue
    grouped.set(item.menuId, (grouped.get(item.menuId) ?? 0) + item.quantity)
  }

  const sortedIds = [...grouped.keys()].sort()
  for (const menuId of sortedIds) {
    const quantity = grouped.get(menuId)!
    await tx
      .update(dailyStocks)
      .set({
        remainingStock: sql`least(${dailyStocks.initialStock}, ${dailyStocks.remainingStock} + ${quantity})`,
      })
      .where(and(eq(dailyStocks.menuId, menuId), eq(dailyStocks.businessDate, businessDate)))
  }
}

export async function listStocks(
  db: Database,
  date: string = toBusinessDate(),
): Promise<StockDto[]> {
  const rows = await db
    .select({
      id: dailyStocks.id,
      menuId: dailyStocks.menuId,
      menuName: menus.name,
      businessDate: dailyStocks.businessDate,
      initialStock: dailyStocks.initialStock,
      remainingStock: dailyStocks.remainingStock,
      updatedAt: dailyStocks.updatedAt,
    })
    .from(dailyStocks)
    .innerJoin(menus, eq(dailyStocks.menuId, menus.id))
    .where(eq(dailyStocks.businessDate, date))
    .orderBy(asc(dailyStocks.menuId))

  return rows.map((row) => ({
    ...row,
    updatedAt: row.updatedAt.toISOString(),
  }))
}

export async function upsertStock(
  db: Database,
  menuId: string,
  input: StockUpsertInput,
): Promise<StockDto> {
  const businessDate = input.date ?? toBusinessDate()
  const [menu] = await db
    .select({ id: menus.id, name: menus.name })
    .from(menus)
    .where(eq(menus.id, menuId))
    .limit(1)
  if (!menu) throw notFound('Menu')

  const row = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(dailyStocks)
      .where(and(eq(dailyStocks.menuId, menuId), eq(dailyStocks.businessDate, businessDate)))
      .limit(1)

    if (existing) {
      const nextRemaining = existing.remainingStock + (input.initialStock - existing.initialStock)
      if (nextRemaining < 0) {
        throw new AppError(
          409,
          'STOCK_BELOW_USED',
          'Stok awal baru lebih kecil dari jumlah yang sudah terjual',
          { used: existing.initialStock - existing.remainingStock },
        )
      }
      const [updated] = await tx
        .update(dailyStocks)
        .set({
          initialStock: input.initialStock,
          remainingStock: nextRemaining,
        })
        .where(eq(dailyStocks.id, existing.id))
        .returning()
      return updated!
    }

    const [inserted] = await tx
      .insert(dailyStocks)
      .values({
        menuId,
        businessDate,
        initialStock: input.initialStock,
        remainingStock: input.initialStock,
      })
      .returning()
    return inserted!
  })

  return {
    id: row.id,
    menuId: row.menuId,
    menuName: menu.name,
    businessDate: row.businessDate,
    initialStock: row.initialStock,
    remainingStock: row.remainingStock,
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function deleteStock(
  db: Database,
  menuId: string,
  date: string = toBusinessDate(),
): Promise<{ ok: boolean }> {
  const deleted = await db
    .delete(dailyStocks)
    .where(and(eq(dailyStocks.menuId, menuId), eq(dailyStocks.businessDate, date)))
    .returning({ id: dailyStocks.id })
  if (deleted.length === 0) throw notFound('Stok menu')
  return { ok: true }
}

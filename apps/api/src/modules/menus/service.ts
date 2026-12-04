import { and, asc, eq, type SQL } from 'drizzle-orm'
import type { Database } from '../../db/client.ts'
import { menus } from '../../db/schema.ts'
import { AppError, notFound } from '../../lib/errors.ts'
import type { MenuCreate, MenuDto, MenuListQuery, MenuUpdate } from './model.ts'

const columns = {
  id: menus.id,
  name: menus.name,
  category: menus.category,
  price: menus.price,
  isActive: menus.isActive,
}

export async function listMenus(
  db: Database,
  query: typeof MenuListQuery.static,
): Promise<MenuDto[]> {
  const filters: SQL[] = []
  if (!query.includeInactive) filters.push(eq(menus.isActive, true))
  if (query.category) filters.push(eq(menus.category, query.category))
  return db
    .select(columns)
    .from(menus)
    .where(and(...filters))
    .orderBy(asc(menus.id))
}

export async function createMenu(db: Database, input: typeof MenuCreate.static): Promise<MenuDto> {
  const existing = await db.select({ id: menus.id }).from(menus).where(eq(menus.id, input.id))
  if (existing.length > 0) throw new AppError(409, 'MENU_EXISTS', `Menu ${input.id} sudah ada`)
  const [row] = await db.insert(menus).values(input).returning(columns)
  return row!
}

export async function updateMenu(
  db: Database,
  id: string,
  input: typeof MenuUpdate.static,
): Promise<MenuDto> {
  const [row] = await db.update(menus).set(input).where(eq(menus.id, id)).returning(columns)
  if (!row) throw notFound('Menu')
  return row
}

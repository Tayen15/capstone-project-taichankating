import { and, asc, eq } from 'drizzle-orm'
import type { Database } from '../../db/client.ts'
import { diningTables } from '../../db/schema.ts'
import { AppError, notFound } from '../../lib/errors.ts'
import type { DiningTableDto, PublicTableDto, TableCreateInput, TableUpdateInput } from './model.ts'

export function generateQrToken(): string {
  return crypto.randomUUID().replaceAll('-', '')
}

function toDto(row: typeof diningTables.$inferSelect): DiningTableDto {
  return {
    id: row.id,
    code: row.code,
    qrToken: row.qrToken,
    seats: row.seats,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function getTableByToken(db: Database, qrToken: string): Promise<PublicTableDto> {
  const [table] = await db
    .select({
      id: diningTables.id,
      code: diningTables.code,
      seats: diningTables.seats,
    })
    .from(diningTables)
    .where(and(eq(diningTables.qrToken, qrToken), eq(diningTables.isActive, true)))
    .limit(1)
  if (!table) {
    throw new AppError(
      404,
      'NOT_FOUND',
      'QR meja tidak valid atau sudah tidak aktif, silakan pesan ke kasir',
    )
  }
  return table
}

export async function listTables(db: Database): Promise<DiningTableDto[]> {
  const rows = await db.select().from(diningTables).orderBy(asc(diningTables.code))
  return rows.map(toDto)
}

export async function createTable(db: Database, input: TableCreateInput): Promise<DiningTableDto> {
  const code = input.code.trim().toUpperCase()
  const [existing] = await db
    .select({ id: diningTables.id })
    .from(diningTables)
    .where(eq(diningTables.code, code))
    .limit(1)
  if (existing) {
    throw new AppError(409, 'TABLE_EXISTS', `Meja ${code} sudah ada`)
  }
  const [row] = await db
    .insert(diningTables)
    .values({
      code,
      qrToken: generateQrToken(),
      seats: input.seats ?? 4,
    })
    .returning()
  return toDto(row!)
}

export async function updateTable(
  db: Database,
  id: string,
  input: TableUpdateInput,
): Promise<DiningTableDto> {
  if (input.seats === undefined && input.isActive === undefined) {
    const [existing] = await db.select().from(diningTables).where(eq(diningTables.id, id)).limit(1)
    if (!existing) throw notFound('Meja')
    return toDto(existing)
  }
  const [row] = await db.update(diningTables).set(input).where(eq(diningTables.id, id)).returning()
  if (!row) throw notFound('Meja')
  return toDto(row)
}

export async function rotateTableQr(db: Database, id: string): Promise<DiningTableDto> {
  const [row] = await db
    .update(diningTables)
    .set({ qrToken: generateQrToken() })
    .where(eq(diningTables.id, id))
    .returning()
  if (!row) throw notFound('Meja')
  return toDto(row)
}

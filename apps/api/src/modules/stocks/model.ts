import { Elysia, t } from 'elysia'
import { IsoDate, IsoDateTime } from '../../lib/schema.ts'

export const Stock = t.Object({
  id: t.Integer(),
  menuId: t.String({ examples: ['M01'] }),
  menuName: t.String({ examples: ['Taichan Original'] }),
  businessDate: IsoDate,
  initialStock: t.Integer({ minimum: 0 }),
  remainingStock: t.Integer({ minimum: 0 }),
  updatedAt: IsoDateTime,
})

export const StockUpsert = t.Object({
  date: t.Optional(IsoDate),
  initialStock: t.Integer({ minimum: 0, maximum: 100000 }),
})

export const StockDateQuery = t.Object({
  date: t.Optional(IsoDate),
})

export const StockDeleteResult = t.Object({
  ok: t.Boolean(),
})

export const stockModel = new Elysia({ name: 'model.stock' }).model({
  Stock,
  StockList: t.Array(Stock),
  StockUpsert,
  StockDeleteResult,
})

export type StockDto = typeof Stock.static
export type StockUpsertInput = typeof StockUpsert.static

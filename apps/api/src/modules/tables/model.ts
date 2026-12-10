import { Elysia, t } from 'elysia'
import { IsoDateTime } from '../../lib/schema.ts'

export const PublicTable = t.Object({
  id: t.String({ format: 'uuid' }),
  code: t.String({ examples: ['M01'] }),
  seats: t.Integer({ minimum: 1 }),
})

export const DiningTable = t.Object({
  id: t.String({ format: 'uuid' }),
  code: t.String({ examples: ['M01'] }),
  qrToken: t.String(),
  seats: t.Integer({ minimum: 1 }),
  isActive: t.Boolean(),
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
})

export const TableCreate = t.Object({
  code: t.String({ minLength: 1, maxLength: 10, pattern: '^[A-Z0-9-]+$', examples: ['M09'] }),
  seats: t.Optional(t.Integer({ minimum: 1, maximum: 50, default: 4 })),
})

export const TableUpdate = t.Object({
  seats: t.Optional(t.Integer({ minimum: 1, maximum: 50 })),
  isActive: t.Optional(t.Boolean()),
})

export const tableModel = new Elysia({ name: 'model.table' }).model({
  PublicTable,
  DiningTable,
  DiningTableList: t.Array(DiningTable),
  TableCreate,
  TableUpdate,
})

export type PublicTableDto = typeof PublicTable.static
export type DiningTableDto = typeof DiningTable.static
export type TableCreateInput = typeof TableCreate.static
export type TableUpdateInput = typeof TableUpdate.static

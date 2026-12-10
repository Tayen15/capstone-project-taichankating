/**
 * Skema database. Nama tabel dan kolom mengikuti ERD back-end (T14) dan
 * apps/api/seed/DATA_DICTIONARY.md supaya data DS bisa langsung di-seed.
 *
 * Ubah skema -> `bun run db:generate` -> commit file baru di apps/api/drizzle/.
 */
import {
  MENU_CATEGORIES,
  ORDER_SOURCES,
  ORDER_STATUSES,
  ORDER_TYPES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  SPICE_LEVELS,
  type TakeawayCondiment,
} from '@taichan/shared'
import { relations, sql } from 'drizzle-orm'
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

export const menuCategory = pgEnum('menu_category', MENU_CATEGORIES)
export const orderSource = pgEnum('order_source', ORDER_SOURCES)
export const orderType = pgEnum('order_type', ORDER_TYPES)
export const orderStatus = pgEnum('order_status', ORDER_STATUSES)
export const paymentMethod = pgEnum('payment_method', PAYMENT_METHODS)
export const paymentStatus = pgEnum('payment_status', PAYMENT_STATUSES)
export const spiceLevel = pgEnum('spice_level', SPICE_LEVELS)

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}

export const menus = pgTable(
  'menus',
  {
    /** `M01`..`M13`, sama dengan seed/menus.csv */
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    category: menuCategory('category').notNull(),
    price: integer('price').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [check('menus_price_non_negative', sql`${t.price} >= 0`)],
)

export type TakeawayChecklist = Partial<Record<TakeawayCondiment, boolean>>

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Kode yang dibaca manusia: `TK-20261204-007`. Data seed memakai `ORD-00001`. */
    code: text('code').notNull().unique(),
    /** Tanggal bisnis (WIB). Nomor antrean mulai dari 1 tiap tanggal. */
    businessDate: date('business_date', { mode: 'string' }).notNull(),
    queueNumber: integer('queue_number').notNull(),
    customerName: text('customer_name'),
    source: orderSource('order_source').notNull().default('kasir'),
    type: orderType('order_type').notNull(),
    status: orderStatus('status').notNull().default('antre'),
    paymentStatus: paymentStatus('payment_status').notNull().default('belum_bayar'),
    /** Rupiah. Selalu = jumlah subtotal order_items, dihitung server dari harga menu. */
    totalPrice: integer('total_price').notNull(),
    note: text('note'),
    /** Hanya untuk bungkus / pickup_gojek. */
    takeawayChecklist: jsonb('takeaway_checklist').$type<TakeawayChecklist>(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('orders_business_date_queue_number_uq').on(t.businessDate, t.queueNumber),
    index('orders_business_date_status_idx').on(t.businessDate, t.status),
    check('orders_total_non_negative', sql`${t.totalPrice} >= 0`),
  ],
)

/** ERD: order_details */
export const orderItems = pgTable(
  'order_items',
  {
    id: serial('id').primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    menuId: text('menu_id')
      .notNull()
      .references(() => menus.id),
    /** Snapshot nama menu saat dipesan. */
    menuName: text('menu_name').notNull(),
    quantity: integer('quantity').notNull(),
    /** Snapshot harga satuan saat dipesan. */
    price: integer('price').notNull(),
    subtotal: integer('subtotal').notNull(),
    spiceLevel: spiceLevel('spice_level'),
    sambalDipisah: boolean('sambal_dipisah').notNull().default(false),
    note: text('note'),
  },
  (t) => [
    index('order_items_order_id_idx').on(t.orderId),
    index('order_items_menu_id_idx').on(t.menuId),
    check('order_items_quantity_positive', sql`${t.quantity} > 0`),
  ],
)

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    method: paymentMethod('method').notNull(),
    amount: integer('amount').notNull(),
    /** Referensi transaksi dari payment gateway sandbox (T18), kalau ada. */
    reference: text('reference'),
    paidAt: timestamp('paid_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('payments_order_id_uq').on(t.orderId)],
)

export const menusRelations = relations(menus, ({ many }) => ({
  orderItems: many(orderItems),
}))

export const ordersRelations = relations(orders, ({ many, one }) => ({
  items: many(orderItems),
  payment: one(payments, { fields: [orders.id], references: [payments.orderId] }),
}))

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  menu: one(menus, { fields: [orderItems.menuId], references: [menus.id] }),
}))

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, { fields: [payments.orderId], references: [orders.id] }),
}))

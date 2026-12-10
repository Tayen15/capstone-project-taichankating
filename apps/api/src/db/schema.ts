/**
 * Skema database. Nama tabel dan kolom mengikuti ERD back-end (T14) dan
 * apps/api/seed/DATA_DICTIONARY.md supaya data DS bisa langsung di-seed.
 *
 * Ubah skema -> `bun run db:generate` -> commit file baru di apps/api/drizzle/.
 */
import {
  CHAT_INTENTS,
  CHECKOUT_STATUSES,
  GATEWAY_PAYMENT_STATUSES,
  MENU_CATEGORIES,
  ORDER_SOURCES,
  ORDER_STATUSES,
  ORDER_TYPES,
  PAYMENT_EVENT_RESULTS,
  PAYMENT_EVENT_SOURCES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  SPICE_LEVELS,
  USER_ROLES,
  WA_DIRECTIONS,
  type SpiceLevel,
  type TakeawayCondiment,
} from '@taichan/shared'
import { relations, sql } from 'drizzle-orm'
import {
  boolean,
  check,
  date,
  doublePrecision,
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
export const userRole = pgEnum('user_role', USER_ROLES)
export const checkoutStatus = pgEnum('checkout_status', CHECKOUT_STATUSES)
export const gatewayPaymentStatus = pgEnum('gateway_payment_status', GATEWAY_PAYMENT_STATUSES)
export const paymentEventSource = pgEnum('payment_event_source', PAYMENT_EVENT_SOURCES)
export const paymentEventResult = pgEnum('payment_event_result', PAYMENT_EVENT_RESULTS)
export const waDirection = pgEnum('wa_direction', WA_DIRECTIONS)
export const chatIntent = pgEnum('chat_intent', CHAT_INTENTS)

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
    stockReserved: boolean('stock_reserved').notNull().default(false),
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

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    username: text('username').notNull().unique(),
    fullName: text('full_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: userRole('role').notNull().default('kasir'),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [check('users_username_format', sql`${t.username} ~ '^[a-z0-9_.]{3,30}$'`)],
)

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('sessions_user_id_idx').on(t.userId)],
)

export const dailyStocks = pgTable(
  'daily_stocks',
  {
    id: serial('id').primaryKey(),
    menuId: text('menu_id')
      .notNull()
      .references(() => menus.id, { onDelete: 'cascade' }),
    businessDate: date('business_date', { mode: 'string' }).notNull(),
    initialStock: integer('initial_stock').notNull(),
    remainingStock: integer('remaining_stock').notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('daily_stocks_menu_date_uq').on(t.menuId, t.businessDate),
    check(
      'daily_stocks_range',
      sql`${t.initialStock} >= 0 AND ${t.remainingStock} BETWEEN 0 AND ${t.initialStock}`,
    ),
  ],
)

export const diningTables = pgTable('dining_tables', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  qrToken: text('qr_token').notNull().unique(),
  seats: integer('seats').notNull().default(4),
  isActive: boolean('is_active').notNull().default(true),
  ...timestamps,
})

export interface CheckoutItem {
  menuId: string
  menuName: string
  quantity: number
  price: number
  subtotal: number
  spiceLevel: SpiceLevel | null
  sambalDipisah: boolean
  note: string | null
  stockReserved: boolean
}

export const checkouts = pgTable(
  'checkouts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tableId: uuid('table_id')
      .notNull()
      .references(() => diningTables.id, { onDelete: 'restrict' }),
    businessDate: date('business_date', { mode: 'string' }).notNull(),
    guestToken: uuid('guest_token').notNull(),
    clientRequestId: uuid('client_request_id').notNull().unique(),
    customerName: text('customer_name').notNull(),
    note: text('note'),
    items: jsonb('items').$type<CheckoutItem[]>().notNull(),
    totalPrice: integer('total_price').notNull(),
    status: checkoutStatus('status').notNull().default('menunggu_bayar'),
    orderId: uuid('order_id')
      .unique()
      .references(() => orders.id, { onDelete: 'set null' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [
    index('checkouts_table_status_idx').on(t.tableId, t.status),
    index('checkouts_guest_date_idx').on(t.guestToken, t.businessDate),
  ],
)

export const gatewayPayments = pgTable(
  'gateway_payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    checkoutId: uuid('checkout_id')
      .notNull()
      .references(() => checkouts.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    ref: text('ref').notNull(),
    txnId: text('txn_id'),
    amount: integer('amount').notNull(),
    paymentUrl: text('payment_url'),
    qrContent: text('qr_content'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    status: gatewayPaymentStatus('status').notNull().default('pending'),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    refundRequiredAt: timestamp('refund_required_at', { withTimezone: true }),
    refundedAt: timestamp('refunded_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('gateway_payments_provider_ref_uq').on(t.provider, t.ref),
    uniqueIndex('gateway_payments_one_pending_uq')
      .on(t.checkoutId)
      .where(sql`${t.status} = 'pending'`),
  ],
)

export const paymentEvents = pgTable(
  'payment_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gatewayPaymentId: uuid('gateway_payment_id').references(() => gatewayPayments.id, {
      onDelete: 'set null',
    }),
    provider: text('provider').notNull(),
    ref: text('ref').notNull(),
    dedupeKey: text('dedupe_key').notNull(),
    source: paymentEventSource('source').notNull(),
    reportedStatus: text('reported_status').notNull(),
    mappedOutcome: text('mapped_outcome').notNull(),
    reportedAmount: integer('reported_amount'),
    signatureValid: boolean('signature_valid').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>(),
    result: paymentEventResult('result'),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('payment_events_provider_dedupe_uq').on(t.provider, t.dedupeKey)],
)

export const waMessages = pgTable(
  'wa_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    waMessageId: text('wa_message_id').notNull().unique(),
    direction: waDirection('direction').notNull(),
    phone: text('phone').notNull(),
    body: text('body').notNull(),
    intent: chatIntent('intent'),
    intentConfidence: doublePrecision('intent_confidence'),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('wa_messages_phone_created_idx').on(t.phone, t.createdAt),
    check('wa_messages_phone_format', sql`${t.phone} ~ '^62[0-9]{8,13}$'`),
  ],
)

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
}))

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}))

export const dailyStocksRelations = relations(dailyStocks, ({ one }) => ({
  menu: one(menus, { fields: [dailyStocks.menuId], references: [menus.id] }),
}))

export const diningTablesRelations = relations(diningTables, ({ many }) => ({
  checkouts: many(checkouts),
}))

export const checkoutsRelations = relations(checkouts, ({ one, many }) => ({
  table: one(diningTables, { fields: [checkouts.tableId], references: [diningTables.id] }),
  order: one(orders, { fields: [checkouts.orderId], references: [orders.id] }),
  gatewayPayments: many(gatewayPayments),
}))

export const gatewayPaymentsRelations = relations(gatewayPayments, ({ one, many }) => ({
  checkout: one(checkouts, { fields: [gatewayPayments.checkoutId], references: [checkouts.id] }),
  events: many(paymentEvents),
}))

export const paymentEventsRelations = relations(paymentEvents, ({ one }) => ({
  gatewayPayment: one(gatewayPayments, {
    fields: [paymentEvents.gatewayPaymentId],
    references: [gatewayPayments.id],
  }),
}))

export const waMessagesRelations = relations(waMessages, ({ one }) => ({
  order: one(orders, { fields: [waMessages.orderId], references: [orders.id] }),
}))

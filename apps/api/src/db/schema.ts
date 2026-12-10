/**
 * Skema database untuk query bertipe (Drizzle).
 *
 * Sumber kebenaran DDL adalah `drizzle/0000_taichan_schema.sql` (asal: `taichan_kating_full.sql`):
 * tabel, CHECK, index parsial, trigger, fungsi transaksi (`create_order`, `apply_payment_event`, …),
 * dan view. File ini mencerminkan tabel & kolomnya supaya service bisa membaca data dengan tipe.
 *
 * Konvensi skema:
 * - Tidak ada kolom `status`. Tahapan = kolom `*_at` (NULL = belum terjadi). Status diturunkan
 *   oleh `deriveOrderStatus` / `derivePaymentStatus` di `@taichan/shared`.
 * - Semua penulisan bisnis lewat fungsi SQL (lihat `src/db/sql.ts`), bukan INSERT/UPDATE langsung,
 *   supaya aturan urutan tahapan, stok, nomor antrean, dan pembayaran dijaga di satu tempat.
 *
 * Ubah skema: tulis migrasi SQL baru (`bun run db:generate -- --custom`), lalu sesuaikan file ini.
 */
import { sql } from 'drizzle-orm'
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  pgView,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

const tz = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' })
const uuidv7 = sql`uuidv7()`

// ------------------------------------------------------------------ master

export const users = pgTable(
  'users',
  {
    userId: uuid('user_id').primaryKey().default(uuidv7),
    fullName: varchar('full_name', { length: 80 }).notNull(),
    username: varchar('username', { length: 30 }).notNull(),
    /** bcrypt (pgcrypto `crypt(.., gen_salt('bf'))` atau `Bun.password` bcrypt). */
    passwordHash: text('password_hash').notNull(),
    role: varchar('role', { length: 20 }).notNull().default('cashier'),
    deactivatedAt: tz('deactivated_at'),
    createdAt: tz('created_at').notNull().defaultNow(),
    updatedAt: tz('updated_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('uq_users_username').on(t.username)],
)

export const menuCategories = pgTable('menu_categories', {
  categoryId: uuid('category_id').primaryKey().default(uuidv7),
  name: varchar('name', { length: 40 }).notNull(),
  sortOrder: smallint('sort_order').notNull().default(0),
  createdAt: tz('created_at').notNull().defaultNow(),
})

export const menus = pgTable(
  'menus',
  {
    menuId: uuid('menu_id').primaryKey().default(uuidv7),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => menuCategories.categoryId, { onUpdate: 'cascade', onDelete: 'restrict' }),
    name: varchar('name', { length: 60 }).notNull(),
    /** Rupiah bulat. */
    price: integer('price').notNull(),
    deactivatedAt: tz('deactivated_at'),
    createdAt: tz('created_at').notNull().defaultNow(),
    updatedAt: tz('updated_at').notNull().defaultNow(),
  },
  (t) => [index('ix_menus_category').on(t.categoryId)],
)

export const dailyStocks = pgTable(
  'daily_stocks',
  {
    stockId: uuid('stock_id').primaryKey().default(uuidv7),
    menuId: uuid('menu_id')
      .notNull()
      .references(() => menus.menuId, { onDelete: 'cascade' }),
    stockDate: date('stock_date', { mode: 'string' }).notNull(),
    initialStock: integer('initial_stock').notNull(),
    remainingStock: integer('remaining_stock').notNull(),
    createdAt: tz('created_at').notNull().defaultNow(),
    updatedAt: tz('updated_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_daily_stocks').on(t.menuId, t.stockDate),
    index('ix_daily_stocks_date').on(t.stockDate),
  ],
)

export const condiments = pgTable('condiments', {
  condimentId: uuid('condiment_id').primaryKey().default(uuidv7),
  name: varchar('name', { length: 40 }).notNull(),
  deactivatedAt: tz('deactivated_at'),
  createdAt: tz('created_at').notNull().defaultNow(),
})

export const diningTables = pgTable(
  'dining_tables',
  {
    tableId: uuid('table_id').primaryKey().default(uuidv7),
    tableCode: varchar('table_code', { length: 10 }).notNull(),
    /** Token acak 32 hex di URL QR. Rahasia: hanya owner yang boleh melihat. */
    qrToken: varchar('qr_token', { length: 32 })
      .notNull()
      .default(sql`replace(gen_random_uuid()::text, '-', '')`),
    seats: smallint('seats').notNull().default(4),
    deactivatedAt: tz('deactivated_at'),
    createdAt: tz('created_at').notNull().defaultNow(),
    updatedAt: tz('updated_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_dining_tables_code').on(t.tableCode),
    uniqueIndex('uq_dining_tables_token').on(t.qrToken),
  ],
)

// ------------------------------------------------------------------ transaksi

export const dailyQueueCounters = pgTable('daily_queue_counters', {
  queueDate: date('queue_date', { mode: 'string' }).primaryKey(),
  lastNumber: integer('last_number').notNull().default(0),
  updatedAt: tz('updated_at').notNull().defaultNow(),
})

export const orders = pgTable(
  'orders',
  {
    orderId: uuid('order_id').primaryKey().default(uuidv7),
    businessDate: date('business_date', { mode: 'string' })
      .notNull()
      .references(() => dailyQueueCounters.queueDate),
    queueNumber: integer('queue_number'),
    customerName: varchar('customer_name', { length: 50 }).notNull(),
    customerWa: varchar('customer_wa', { length: 16 }),
    orderSource: varchar('order_source', { length: 20 }).notNull(),
    orderType: varchar('order_type', { length: 20 }).notNull(),
    /** Dijaga trigger = SUM(order_items.subtotal). */
    totalAmount: integer('total_amount').notNull().default(0),
    notes: varchar('notes', { length: 200 }),
    tableId: uuid('table_id').references(() => diningTables.tableId, { onDelete: 'restrict' }),
    guestToken: uuid('guest_token'),
    clientRequestId: uuid('client_request_id'),
    createdBy: uuid('created_by').references(() => users.userId, { onDelete: 'set null' }),
    createdAt: tz('created_at').notNull().defaultNow(),
    queuedAt: tz('queued_at'),
    processingAt: tz('processing_at'),
    readyAt: tz('ready_at'),
    completedAt: tz('completed_at'),
    cancelledAt: tz('cancelled_at'),
    cancelledBy: uuid('cancelled_by').references(() => users.userId, { onDelete: 'set null' }),
    cancelReason: varchar('cancel_reason', { length: 200 }),
    updatedAt: tz('updated_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_orders_queue').on(t.businessDate, t.queueNumber),
    index('ix_orders_date').on(t.businessDate),
  ],
)

export const orderItems = pgTable(
  'order_items',
  {
    orderItemId: uuid('order_item_id').primaryKey().default(uuidv7),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.orderId, { onDelete: 'cascade' }),
    menuId: uuid('menu_id')
      .notNull()
      .references(() => menus.menuId, { onDelete: 'restrict' }),
    quantity: smallint('quantity').notNull(),
    /** Snapshot harga saat transaksi. */
    unitPrice: integer('unit_price').notNull(),
    subtotal: integer('subtotal').generatedAlwaysAs(sql`quantity * unit_price`),
    note: varchar('note', { length: 100 }),
    createdAt: tz('created_at').notNull().defaultNow(),
  },
  (t) => [index('ix_order_items_order').on(t.orderId), index('ix_order_items_menu').on(t.menuId)],
)

export const payments = pgTable(
  'payments',
  {
    paymentId: uuid('payment_id').primaryKey().default(uuidv7),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.orderId, { onDelete: 'restrict' }),
    method: varchar('method', { length: 20 }).notNull(),
    amount: integer('amount').notNull(),
    gatewayProvider: varchar('gateway_provider', { length: 20 }),
    /** = payment_id; dikirim ke gateway sebagai `orderReference`. */
    gatewayRef: varchar('gateway_ref', { length: 64 }),
    gatewayTxnId: varchar('gateway_txn_id', { length: 100 }),
    paymentUrl: text('payment_url'),
    qrContent: text('qr_content'),
    expiresAt: tz('expires_at'),
    createdAt: tz('created_at').notNull().defaultNow(),
    paidAt: tz('paid_at'),
    failedAt: tz('failed_at'),
    expiredAt: tz('expired_at'),
    cancelledAt: tz('cancelled_at'),
    refundRequiredAt: tz('refund_required_at'),
    refundedAt: tz('refunded_at'),
    updatedAt: tz('updated_at').notNull().defaultNow(),
  },
  (t) => [index('ix_payments_order').on(t.orderId)],
)

export const paymentEvents = pgTable(
  'payment_events',
  {
    eventId: uuid('event_id').primaryKey().default(uuidv7),
    paymentId: uuid('payment_id').references(() => payments.paymentId, { onDelete: 'set null' }),
    gatewayProvider: varchar('gateway_provider', { length: 20 }).notNull(),
    gatewayRef: varchar('gateway_ref', { length: 64 }).notNull(),
    dedupeKey: varchar('dedupe_key', { length: 128 }).notNull(),
    source: varchar('source', { length: 20 }).notNull(),
    reportedStatus: varchar('reported_status', { length: 40 }).notNull(),
    mappedOutcome: varchar('mapped_outcome', { length: 20 }).notNull(),
    reportedAmount: integer('reported_amount'),
    signatureValid: boolean('signature_valid').notNull(),
    payload: jsonb('payload'),
    result: varchar('result', { length: 30 }),
    receivedAt: tz('received_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_payment_events_dedupe').on(t.gatewayProvider, t.dedupeKey),
    index('ix_payment_events_payment').on(t.paymentId, t.receivedAt),
  ],
)

export const orderCondimentChecks = pgTable(
  'order_condiment_checks',
  {
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.orderId, { onDelete: 'cascade' }),
    condimentId: uuid('condiment_id')
      .notNull()
      .references(() => condiments.condimentId, { onDelete: 'restrict' }),
    packedAt: tz('packed_at'),
    packedBy: uuid('packed_by').references(() => users.userId, { onDelete: 'set null' }),
  },
  (t) => [
    primaryKey({ columns: [t.orderId, t.condimentId] }),
    index('ix_condiment_checks_condiment').on(t.condimentId),
  ],
)

export const waMessages = pgTable(
  'wa_messages',
  {
    messageId: uuid('message_id').primaryKey().default(uuidv7),
    waMessageId: varchar('wa_message_id', { length: 128 }).notNull(),
    direction: varchar('direction', { length: 10 }).notNull(),
    waPhone: varchar('wa_phone', { length: 16 }).notNull(),
    body: text('body').notNull(),
    intent: varchar('intent', { length: 20 }),
    intentConfidence: numeric('intent_confidence', { precision: 4, scale: 3, mode: 'number' }),
    orderId: uuid('order_id').references(() => orders.orderId, { onDelete: 'set null' }),
    createdAt: tz('created_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_wa_messages_wamid').on(t.waMessageId),
    index('ix_wa_messages_phone').on(t.waPhone, t.createdAt),
  ],
)

// ------------------------------------------------------------------ view (read-only)

export const vDailySales = pgView('v_daily_sales', {
  businessDate: date('business_date', { mode: 'string' }).notNull(),
  transactionCount: integer('transaction_count').notNull(),
  totalSales: integer('total_sales').notNull(),
  avgTransaction: integer('avg_transaction').notNull(),
}).existing()

export const vPaymentIssues = pgView('v_payment_issues', {
  issue: text('issue').notNull(),
  paymentId: uuid('payment_id'),
  orderId: uuid('order_id'),
  gatewayRef: varchar('gateway_ref', { length: 64 }),
  gatewayTxnId: varchar('gateway_txn_id', { length: 100 }),
  amount: integer('amount'),
  reportedAmount: integer('reported_amount'),
  occurredAt: tz('occurred_at').notNull(),
  note: text('note'),
}).existing()

export type User = typeof users.$inferSelect
export type Menu = typeof menus.$inferSelect
export type Order = typeof orders.$inferSelect
export type OrderItem = typeof orderItems.$inferSelect
export type Payment = typeof payments.$inferSelect
export type DiningTable = typeof diningTables.$inferSelect

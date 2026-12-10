/**
 * Isi database dari data sintetis (apps/api/seed/*.csv, dulu ds/data).
 *
 *   bun run db:seed              -> menu + seluruh riwayat pesanan sintetis
 *   bun run db:seed --menus-only -> hanya menu (untuk produksi / demo bersih)
 *
 * Pembersihan data sintetis: buang pesanan dobel, samakan penulisan kanal,
 * nama kosong jadi null. Idempotent: data dengan kode yang sama dilewati.
 */
import type {
  MenuCategory,
  OrderSource,
  OrderStatus,
  OrderType,
  PaymentMethod,
  UserRole,
} from '@taichan/shared'
import { createDb, type Database } from './client.ts'
import { diningTables, menus, orderItems, orders, payments, users } from './schema.ts'

const SEED_DATA = new URL('../../seed/', import.meta.url)

async function readCsv(name: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(new URL(name, SEED_DATA)).text()
  const [header, ...lines] = text.trim().split(/\r?\n/)
  const keys = header!.split(',')
  return lines.map((line) => {
    const values = line.split(',')
    return Object.fromEntries(keys.map((key, i) => [key, values[i] ?? '']))
  })
}

/** "2026-10-05 18:02:17" (WIB, tanpa zona) -> Date */
const wib = (value: string) => new Date(`${value.replace(' ', 'T')}+07:00`)

function normalizeSource(value: string): OrderSource {
  const v = value.trim().toLowerCase()
  return v === 'wa' ? 'whatsapp' : (v as OrderSource)
}

export async function seedMenus(db: Database) {
  const rows = await readCsv('menus.csv')
  await db
    .insert(menus)
    .values(
      rows.map((row) => ({
        id: row.menu_id!,
        name: row.menu_name!,
        category: row.category as MenuCategory,
        price: Number(row.price),
        isActive: row.is_active === 'True',
      })),
    )
    .onConflictDoNothing()
  return rows.length
}

export async function seedOrders(db: Database) {
  const [orderRows, detailRows, paymentRows] = await Promise.all([
    readCsv('orders.csv'),
    readCsv('order_details.csv'),
    readCsv('payments.csv'),
  ])
  const menuNames = new Map((await db.select().from(menus)).map((m) => [m.id, m.name]))

  // Cleaning: duplikat order_id dibuang (simpan yang pertama), lalu urut per waktu.
  const seen = new Set<string>()
  const unique = orderRows
    .filter((row) => !seen.has(row.order_id!) && seen.add(row.order_id!))
    .sort((a, b) => a.order_date!.localeCompare(b.order_date!))

  const queueByDate = new Map<string, number>()
  const idByCode = new Map<string, string>()
  const orderValues = unique.map((row) => {
    const businessDate = row.order_date!.slice(0, 10)
    const queueNumber = (queueByDate.get(businessDate) ?? 0) + 1
    queueByDate.set(businessDate, queueNumber)
    const id = crypto.randomUUID()
    idByCode.set(row.order_id!, id)
    const status = row.status as OrderStatus
    const createdAt = wib(row.order_date!)
    return {
      id,
      code: row.order_id!,
      businessDate,
      queueNumber,
      customerName: row.customer_name?.trim() || null,
      source: normalizeSource(row.order_source!),
      type: row.order_type as OrderType,
      status,
      paymentStatus: status === 'selesai' ? ('lunas' as const) : ('belum_bayar' as const),
      totalPrice: Number(row.total_price),
      createdAt,
      updatedAt: createdAt,
    }
  })

  const itemValues = detailRows
    .filter((row) => idByCode.has(row.order_id!))
    .map((row) => ({
      orderId: idByCode.get(row.order_id!)!,
      menuId: row.menu_id!,
      menuName: menuNames.get(row.menu_id!) ?? row.menu_id!,
      quantity: Number(row.quantity),
      price: Number(row.price),
      subtotal: Number(row.subtotal),
    }))

  const paymentValues = paymentRows
    .filter((row) => idByCode.has(row.order_id!))
    .map((row) => ({
      orderId: idByCode.get(row.order_id!)!,
      method: row.method as PaymentMethod,
      amount: Number(row.total),
      paidAt: wib(row.paid_at!),
    }))

  const existing = await db.select({ code: orders.code }).from(orders)
  if (existing.length > 0) return { orders: 0, skipped: true }

  await db.transaction(async (tx) => {
    for (let i = 0; i < orderValues.length; i += 500) {
      await tx.insert(orders).values(orderValues.slice(i, i + 500))
    }
    for (let i = 0; i < itemValues.length; i += 1000) {
      await tx.insert(orderItems).values(itemValues.slice(i, i + 1000))
    }
    for (let i = 0; i < paymentValues.length; i += 1000) {
      await tx.insert(payments).values(paymentValues.slice(i, i + 1000))
    }
  })
  return { orders: orderValues.length, items: itemValues.length, payments: paymentValues.length }
}

export async function seedUsers(db: Database, password = 'kating123') {
  const passwordHash = await Bun.password.hash(password, { algorithm: 'bcrypt', cost: 10 })
  const rows: { username: string; fullName: string; role: UserRole }[] = [
    { username: 'owner', fullName: 'Owner Taichan Kating', role: 'owner' },
    { username: 'kasir1', fullName: 'Kasir Satu', role: 'kasir' },
    { username: 'kasir2', fullName: 'Kasir Dua', role: 'kasir' },
  ]
  const inserted = await db
    .insert(users)
    .values(rows.map((row) => ({ ...row, passwordHash })))
    .onConflictDoNothing({ target: users.username })
    .returning({ username: users.username })
  return inserted.length
}

export async function seedTables(db: Database) {
  const codes = ['M01', 'M02', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08']
  const inserted = await db
    .insert(diningTables)
    .values(
      codes.map((code) => ({
        code,
        qrToken: crypto.randomUUID().replaceAll('-', ''),
        seats: 4,
      })),
    )
    .onConflictDoNothing({ target: diningTables.code })
    .returning({ code: diningTables.code, qrToken: diningTables.qrToken })
  return inserted
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL wajib diisi')
  const { db, close } = createDb(url)
  const menuCount = await seedMenus(db)
  console.info(`Menu: ${menuCount}`)
  const userCount = await seedUsers(db, process.env.SEED_USER_PASSWORD ?? 'kating123')
  console.info(`Users baru: ${userCount}`)
  const newTables = await seedTables(db)
  if (newTables.length > 0) {
    console.info('Meja baru:', newTables.map((t) => `${t.code}=${t.qrToken}`).join(', '))
  } else {
    console.info('Meja baru: 0')
  }
  if (!process.argv.includes('--menus-only')) {
    console.info('Pesanan sintetis:', await seedOrders(db))
  }
  await close()
}

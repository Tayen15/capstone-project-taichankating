import type { UserRole } from '@taichan/shared'
import { and, asc, eq, isNull } from 'drizzle-orm'
import type { Database } from '../../db/client.ts'
import { users } from '../../db/schema.ts'
import {
  type AuthOptions,
  dummyPasswordHash,
  hashPassword,
  signToken,
  verifyPassword,
} from '../../lib/auth.ts'
import { AppError, assertNotStale, notFound } from '../../lib/errors.ts'
import { iso } from '../../lib/schema.ts'
import type { UserDto } from './model.ts'

export function toUserDto(row: typeof users.$inferSelect): UserDto {
  return {
    id: row.userId,
    username: row.username,
    fullName: row.fullName,
    role: row.role as UserRole,
    active: row.deactivatedAt === null,
    deactivatedAt: iso(row.deactivatedAt),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

const INVALID = () => new AppError(401, 'INVALID_CREDENTIALS', 'Username atau password salah')

export async function login(
  db: Database,
  options: AuthOptions,
  input: { username: string; password: string },
) {
  const username = input.username.trim().toLowerCase()
  const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1)
  // Tetap verifikasi hash dummy saat user tidak ada, supaya waktu respons tidak membocorkan username.
  const ok = await verifyPassword(input.password, user?.passwordHash ?? (await dummyPasswordHash()))
  if (!user || !ok || user.deactivatedAt) throw INVALID()
  const { token, expiresAt } = signToken(options.secret, user, options.tokenTtlHours)
  return { token, expiresAt: expiresAt.toISOString(), user: toUserDto(user) }
}

export async function getUser(db: Database, id: string) {
  const [row] = await db.select().from(users).where(eq(users.userId, id)).limit(1)
  if (!row) throw notFound('Pengguna')
  return row
}

export async function changePassword(
  db: Database,
  userId: string,
  input: { currentPassword: string; newPassword: string },
) {
  const user = await getUser(db, userId)
  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw new AppError(422, 'WRONG_PASSWORD', 'Password lama salah')
  }
  // Compare-and-swap: hanya berhasil kalau hash masih sama dengan yang barusan diverifikasi.
  const updated = await db
    .update(users)
    .set({ passwordHash: await hashPassword(input.newPassword) })
    .where(and(eq(users.userId, userId), eq(users.passwordHash, user.passwordHash)))
    .returning({ id: users.userId })
  if (updated.length === 0) {
    throw new AppError(409, 'STALE_STATE', 'Password baru saja diubah di tempat lain, login ulang')
  }
}

export async function listUsers(db: Database) {
  const rows = await db.select().from(users).orderBy(asc(users.role), asc(users.username))
  return rows.map(toUserDto)
}

export async function createUser(
  db: Database,
  input: { username: string; fullName: string; password: string; role: UserRole },
) {
  const [row] = await db
    .insert(users)
    .values({
      username: input.username,
      fullName: input.fullName.trim(),
      passwordHash: await hashPassword(input.password),
      role: input.role,
    })
    .returning()
  return toUserDto(row!)
}

export async function updateUser(
  db: Database,
  id: string,
  input: {
    fullName?: string
    role?: UserRole
    active?: boolean
    password?: string
    expectedUpdatedAt?: string
  },
  actorId: string | null,
) {
  const passwordHash = input.password ? await hashPassword(input.password) : undefined
  return db.transaction(async (tx) => {
    // Kunci semua owner aktif dulu (urutan tetap = anti deadlock), baru akun target. Dua owner yang
    // saling menurunkan role/menonaktifkan bersamaan jadi bergiliran, jadi selalu tersisa ≥1 owner.
    const owners = await tx
      .select({ id: users.userId })
      .from(users)
      .where(and(eq(users.role, 'owner'), isNull(users.deactivatedAt)))
      .orderBy(asc(users.userId))
      .for('update')
    const [current] = await tx.select().from(users).where(eq(users.userId, id)).for('update')
    if (!current) throw notFound('Pengguna')
    assertNotStale(current.updatedAt, input.expectedUpdatedAt)

    const isActiveOwner = current.role === 'owner' && current.deactivatedAt === null
    const losesOwner =
      isActiveOwner &&
      (input.active === false || (input.role !== undefined && input.role !== 'owner'))
    if (losesOwner && actorId === id) {
      throw new AppError(
        409,
        'SELF_LOCKOUT',
        'Tidak bisa menonaktifkan atau menurunkan role akun sendiri',
      )
    }
    if (losesOwner && owners.length <= 1) {
      throw new AppError(409, 'LAST_OWNER', 'Harus tersisa minimal satu owner aktif')
    }

    const [row] = await tx
      .update(users)
      .set({
        ...(input.fullName ? { fullName: input.fullName.trim() } : {}),
        ...(input.role ? { role: input.role } : {}),
        ...(input.active === undefined
          ? {}
          : { deactivatedAt: input.active ? null : (current.deactivatedAt ?? new Date()) }),
        ...(passwordHash ? { passwordHash } : {}),
      })
      .where(eq(users.userId, id))
      .returning()
    return toUserDto(row!)
  })
}

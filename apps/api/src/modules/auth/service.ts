import { and, asc, count, eq } from 'drizzle-orm'
import type { Database } from '../../db/client.ts'
import { sessions, users } from '../../db/schema.ts'
import {
  type AuthHelper,
  extractBearerToken,
  generateSessionToken,
  hashSessionToken,
} from '../../lib/auth.ts'
import { AppError, notFound } from '../../lib/errors.ts'
import type { LoginInputDto, UserCreateInput, UserDto, UserUpdateInput } from './model.ts'

function toUserDto(row: typeof users.$inferSelect): UserDto {
  return {
    id: row.id,
    username: row.username,
    fullName: row.fullName,
    role: row.role,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function login(db: Database, auth: AuthHelper, input: LoginInputDto) {
  const username = input.username.trim().toLowerCase()
  const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1)
  if (!user || !user.isActive) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Username atau password salah')
  }
  const ok = await Bun.password.verify(input.password, user.passwordHash)
  if (!ok) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Username atau password salah')
  }

  const token = generateSessionToken()
  const tokenHash = hashSessionToken(token)
  const expiresAt = new Date(Date.now() + auth.sessionTtlHours * 3_600_000)

  await db.insert(sessions).values({
    userId: user.id,
    tokenHash,
    expiresAt,
  })

  return {
    token,
    expiresAt: expiresAt.toISOString(),
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
    },
  }
}

export async function logout(db: Database, headers: Headers | Record<string, string | undefined>) {
  const token = extractBearerToken(headers)
  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, hashSessionToken(token)))
  }
  return { ok: true }
}

export async function getMe(
  auth: AuthHelper,
  headers: Headers | Record<string, string | undefined>,
) {
  const principal = await auth.resolve(headers)
  if (!principal || principal.kind !== 'user') {
    throw new AppError(401, 'UNAUTHORIZED', 'Silakan login dulu')
  }
  return principal.user
}

export async function listUsers(db: Database): Promise<UserDto[]> {
  const rows = await db.select().from(users).orderBy(asc(users.username))
  return rows.map(toUserDto)
}

export async function createUser(db: Database, input: UserCreateInput): Promise<UserDto> {
  const username = input.username.trim().toLowerCase()
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username))
    .limit(1)
  if (existing) {
    throw new AppError(409, 'USERNAME_EXISTS', `Username ${username} sudah dipakai`)
  }

  const passwordHash = await Bun.password.hash(input.password, { algorithm: 'bcrypt', cost: 10 })
  const [created] = await db
    .insert(users)
    .values({
      username,
      fullName: input.fullName.trim(),
      passwordHash,
      role: input.role,
    })
    .returning()
  return toUserDto(created!)
}

export async function updateUser(
  db: Database,
  id: string,
  input: UserUpdateInput,
): Promise<UserDto> {
  const updated = await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(users).where(eq(users.id, id)).limit(1)
    if (!existing) throw notFound('Pengguna')

    const demotingOwner =
      existing.role === 'owner' &&
      existing.isActive &&
      ((input.role !== undefined && input.role !== 'owner') || input.isActive === false)

    if (demotingOwner) {
      const [owners] = await tx
        .select({ value: count() })
        .from(users)
        .where(and(eq(users.role, 'owner'), eq(users.isActive, true)))
      if (Number(owners?.value ?? 0) <= 1) {
        throw new AppError(
          409,
          'LAST_OWNER',
          'Tidak bisa menonaktifkan atau mengubah role owner terakhir',
        )
      }
    }

    const patch: Partial<typeof users.$inferInsert> = {}
    if (input.fullName !== undefined) patch.fullName = input.fullName.trim()
    if (input.role !== undefined) patch.role = input.role
    if (input.isActive !== undefined) patch.isActive = input.isActive
    if (input.password !== undefined) {
      patch.passwordHash = await Bun.password.hash(input.password, {
        algorithm: 'bcrypt',
        cost: 10,
      })
    }

    const row =
      Object.keys(patch).length > 0
        ? (await tx.update(users).set(patch).where(eq(users.id, id)).returning())[0]!
        : existing

    if (input.isActive === false || input.password !== undefined) {
      await tx.delete(sessions).where(eq(sessions.userId, id))
    }

    return row
  })

  return toUserDto(updated)
}

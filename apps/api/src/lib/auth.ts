/**
 * Autentikasi & otorisasi.
 *
 * - Karyawan login dengan username + password (bcrypt, kompatibel dengan `crypt()` pgcrypto di seed).
 * - Token = JWT HS256 (`Authorization: Bearer <token>`), ditandatangani `AUTH_SECRET`.
 *   Setiap request tetap membaca user dari DB: akun nonaktif, ganti role, atau ganti password
 *   langsung berlaku tanpa menunggu token kedaluwarsa (klaim `pv` = sidik jari hash password).
 * - Bot (WhatsApp/Telegram) memakai `x-api-key: <SERVICE_API_KEY>` dengan hak terbatas.
 * - `AUTH_REQUIRED=false` (hanya di luar production) melewati pengecekan untuk dev lokal.
 */
import { createHash } from 'node:crypto'
import type { UserRole } from '@taichan/shared'
import { eq } from 'drizzle-orm'
import { Elysia } from 'elysia'
import type { Database } from '../db/client.ts'
import { users } from '../db/schema.ts'
import { AppError } from './errors.ts'
import { base64url, hmacSha256, safeEqual } from './security.ts'

export type GuardRole = UserRole | 'service'

export interface AuthUser {
  id: string
  username: string
  fullName: string
  role: UserRole
}

export type Principal =
  | { kind: 'user'; user: AuthUser }
  | { kind: 'service' }
  /** Auth dimatikan (dev). Diperlakukan setara owner, tanpa identitas. */
  | { kind: 'dev' }

export interface AuthOptions {
  required: boolean
  secret: string
  tokenTtlHours: number
  serviceApiKey?: string
}

interface TokenPayload {
  sub: string
  pv: string
  iat: number
  exp: number
}

const HEADER = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))

/** Sidik jari hash password: token lama otomatis tidak berlaku saat password diganti. */
export function passwordVersion(passwordHash: string): string {
  return createHash('sha256').update(passwordHash).digest('hex').slice(0, 16)
}

export async function hashPassword(password: string): Promise<string> {
  return Bun.password.hash(password, { algorithm: 'bcrypt', cost: 10 })
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await Bun.password.verify(password, hash)
  } catch {
    return false
  }
}

/** Hash dummy agar waktu respons login sama saat username tidak ada (anti user-enumeration). */
let dummyHash: Promise<string> | undefined
export function dummyPasswordHash(): Promise<string> {
  dummyHash ??= hashPassword(crypto.randomUUID())
  return dummyHash
}

export function signToken(
  secret: string,
  user: { userId: string; passwordHash: string },
  ttlHours: number,
  now = Date.now(),
): { token: string; expiresAt: Date } {
  const iat = Math.floor(now / 1000)
  const exp = iat + ttlHours * 3600
  const payload: TokenPayload = {
    sub: user.userId,
    pv: passwordVersion(user.passwordHash),
    iat,
    exp,
  }
  const body = `${HEADER}.${base64url(JSON.stringify(payload))}`
  return {
    token: `${body}.${base64url(hmacSha256(secret, body))}`,
    expiresAt: new Date(exp * 1000),
  }
}

export function verifyToken(secret: string, token: string, now = Date.now()): TokenPayload | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [header, payload, signature] = parts as [string, string, string]
  if (header !== HEADER) return null
  const expected = base64url(hmacSha256(secret, `${header}.${payload}`))
  if (!safeEqual(expected, signature)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as TokenPayload
    if (typeof data.sub !== 'string' || typeof data.exp !== 'number') return null
    if (data.exp * 1000 <= now) return null
    return data
  } catch {
    return null
  }
}

function bearer(headers: Headers): string | undefined {
  const match = /^Bearer\s+([A-Za-z0-9_\-.]+)$/i.exec(headers.get('authorization')?.trim() ?? '')
  return match?.[1]
}

export function createAuth(db: Database, options: AuthOptions) {
  async function resolve(headers: Headers): Promise<Principal | null> {
    const token = bearer(headers)
    if (token) {
      const payload = verifyToken(options.secret, token)
      if (!payload) return null
      const [row] = await db.select().from(users).where(eq(users.userId, payload.sub)).limit(1)
      if (!row || row.deactivatedAt || passwordVersion(row.passwordHash) !== payload.pv) {
        return null
      }
      return {
        kind: 'user',
        user: {
          id: row.userId,
          username: row.username,
          fullName: row.fullName,
          role: row.role as UserRole,
        },
      }
    }
    const apiKey = headers.get('x-api-key')
    if (apiKey && options.serviceApiKey && safeEqual(apiKey, options.serviceApiKey)) {
      return { kind: 'service' }
    }
    return null
  }

  /**
   * Plugin Elysia dengan macro `auth`. Pakai di route: `{ auth: ['owner', 'cashier'] }`.
   * Handler menerima `principal` dan `actorId` (id user atau null untuk bot/dev).
   */
  // Otorisasi dicek di tahap `transform` (sebelum validasi body), supaya klien tanpa hak akses
  // selalu mendapat 401/403, bukan 422 yang membocorkan bentuk input.
  const resolved = new WeakMap<Request, Principal>()

  async function authorize(request: Request, roles: readonly GuardRole[]): Promise<Principal> {
    const cached = resolved.get(request)
    if (cached) return cached
    if (!options.required) return { kind: 'dev' }
    const principal = await resolve(request.headers)
    if (!principal) throw new AppError(401, 'UNAUTHORIZED', 'Silakan login dulu')
    const allowed =
      principal.kind === 'service'
        ? roles.includes('service')
        : principal.kind === 'dev' || roles.includes(principal.user.role)
    if (!allowed) throw new AppError(403, 'FORBIDDEN', 'Anda tidak punya akses ke fitur ini')
    resolved.set(request, principal)
    return principal
  }

  /**
   * Plugin Elysia dengan macro `auth`. Pakai di route: `{ auth: ['owner', 'cashier'] }`.
   * Handler menerima `principal` dan `actorId` (id user, atau null untuk bot/dev).
   */
  const plugin = new Elysia({ name: 'auth-macro', seed: options.secret }).macro({
    auth: (roles: readonly GuardRole[]) => ({
      async transform({ request }) {
        await authorize(request, roles)
      },
      async resolve({ request }) {
        const principal = await authorize(request, roles)
        return {
          principal,
          actorId: principal.kind === 'user' ? principal.user.id : (null as string | null),
        }
      },
    }),
  })

  return { options, resolve, plugin }
}

export type Auth = ReturnType<typeof createAuth>

/** Keterangan keamanan OpenAPI untuk route yang butuh login (& opsional API key bot). */
export function security(roles: readonly GuardRole[]) {
  const list: Record<string, string[]>[] = [{ bearerAuth: [] }]
  if (roles.includes('service')) list.push({ serviceApiKey: [] })
  return list
}

export function rolesNote(roles: readonly GuardRole[]): string {
  const label: Record<GuardRole, string> = {
    owner: 'owner',
    cashier: 'kasir',
    service: 'bot (API key)',
  }
  return `**Akses:** ${roles.map((r) => label[r]).join(', ')}.`
}

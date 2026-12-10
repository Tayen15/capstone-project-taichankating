import { createHash, randomBytes } from 'node:crypto'
import type { UserRole } from '@taichan/shared'
import { and, eq, gt } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { sessions, users } from '../db/schema.ts'
import { AppError } from './errors.ts'

export type GuardRole = UserRole | 'service'

export interface AuthUser {
  id: string
  username: string
  fullName: string
  role: UserRole
}

export type AuthPrincipal = { kind: 'user'; user: AuthUser } | { kind: 'service' }

export interface AuthOptions {
  required: boolean
  serviceApiKey?: string
  sessionTtlHours: number
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function generateSessionToken(): string {
  return randomBytes(32).toString('hex')
}

function getHeader(
  headers: Headers | Record<string, string | undefined>,
  name: string,
): string | undefined {
  if (headers instanceof Headers) return headers.get(name) ?? undefined
  const lower = name.toLowerCase()
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower) return value
  }
  return undefined
}

export function extractBearerToken(
  headers: Headers | Record<string, string | undefined>,
): string | undefined {
  const auth = getHeader(headers, 'authorization')
  if (!auth) return undefined
  const match = /^Bearer\s+(.+)$/i.exec(auth.trim())
  return match?.[1]?.trim() || undefined
}

/**
 * Helper autentikasi berbasis token sesi + API key bot.
 * Berupa closure biasa (bukan plugin Elysia bernama) agar tidak ter-dedupe antar instance test.
 */
export function createAuth(db: Database, options: AuthOptions) {
  async function resolve(
    headers: Headers | Record<string, string | undefined>,
  ): Promise<AuthPrincipal | null> {
    const token = extractBearerToken(headers)
    if (token) {
      const tokenHash = hashSessionToken(token)
      const now = new Date()
      const [row] = await db
        .select({
          id: users.id,
          username: users.username,
          fullName: users.fullName,
          role: users.role,
        })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(
          and(
            eq(sessions.tokenHash, tokenHash),
            gt(sessions.expiresAt, now),
            eq(users.isActive, true),
          ),
        )
        .limit(1)
      if (row) return { kind: 'user', user: row }
    }

    const apiKey = getHeader(headers, 'x-api-key')
    if (options.serviceApiKey && apiKey && apiKey === options.serviceApiKey) {
      return { kind: 'service' }
    }

    return null
  }

  function guard(roles: readonly GuardRole[]) {
    return async ({ headers }: { headers: Record<string, string | undefined> }) => {
      if (!options.required) return
      const principal = await resolve(headers)
      if (!principal) {
        throw new AppError(401, 'UNAUTHORIZED', 'Silakan login dulu')
      }
      const allowed =
        principal.kind === 'service'
          ? roles.includes('service')
          : roles.includes(principal.user.role)
      if (!allowed) {
        throw new AppError(403, 'FORBIDDEN', 'Anda tidak punya akses ke fitur ini')
      }
    }
  }

  return {
    required: options.required,
    sessionTtlHours: options.sessionTtlHours,
    resolve,
    guard,
  }
}

export type AuthHelper = ReturnType<typeof createAuth>

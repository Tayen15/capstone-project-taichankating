import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { Elysia } from 'elysia'
import { AppError } from './errors.ts'

/** Bandingkan dua string rahasia tanpa bocor lewat waktu eksekusi. */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest()
  const hb = createHash('sha256').update(b).digest()
  return timingSafeEqual(ha, hb) && a.length === b.length
}

export function hmacSha256(secret: string, data: string): Buffer {
  return createHmac('sha256', secret).update(data).digest()
}

export function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url')
}

/**
 * Rate limiter sliding-window di memori (cukup untuk satu instance API).
 * Untuk banyak instance, ganti dengan penyimpanan bersama (mis. Redis).
 */
export class RateLimiter {
  private hits = new Map<string, number[]>()

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  /** Catat satu hit. Mengembalikan detik tunggu kalau melewati batas, atau 0 kalau boleh. */
  hit(key: string, now = Date.now()): number {
    const since = now - this.windowMs
    const list = (this.hits.get(key) ?? []).filter((at) => at > since)
    if (list.length >= this.limit) {
      this.hits.set(key, list)
      return Math.max(1, Math.ceil((list[0]! + this.windowMs - now) / 1000))
    }
    list.push(now)
    this.hits.set(key, list)
    if (this.hits.size > 10_000) this.sweep(now)
    return 0
  }

  reset(key: string) {
    this.hits.delete(key)
  }

  private sweep(now: number) {
    const since = now - this.windowMs
    for (const [key, list] of this.hits) {
      if (!list.some((at) => at > since)) this.hits.delete(key)
    }
  }
}

export function enforceRateLimit(
  limiter: RateLimiter,
  key: string,
  set: { headers: Record<string, unknown> },
  message = 'Terlalu banyak permintaan, coba lagi sebentar',
) {
  const wait = limiter.hit(key)
  if (wait > 0) {
    set.headers['retry-after'] = String(wait)
    throw new AppError(429, 'RATE_LIMITED', message, { retryAfterSeconds: wait })
  }
}

/**
 * IP klien untuk rate limit. Header proxy hanya dipercaya kalau API di belakang proxy
 * (TRUST_PROXY=true). Urutan: `cf-connecting-ip` (diisi Cloudflare, tidak bisa dipalsukan
 * lewat Cloudflare) → `x-real-ip` (diisi nginx) → entri pertama `x-forwarded-for`.
 */
export function clientIp(
  request: Request,
  server: { requestIP?: (r: Request) => { address: string } | null } | null | undefined,
  trustProxy: boolean,
): string {
  if (trustProxy) {
    for (const name of ['cf-connecting-ip', 'x-real-ip']) {
      const value = request.headers.get(name)?.trim()
      if (value && value.length <= 45) return value
    }
    const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    if (forwarded && forwarded.length <= 45) return forwarded
  }
  return server?.requestIP?.(request)?.address ?? 'unknown'
}

/** Header keamanan standar untuk respons API (bukan halaman HTML). */
export const securityHeaders = (production: boolean) =>
  new Elysia({ name: 'security-headers' }).onRequest(({ set }) => {
    set.headers['x-content-type-options'] = 'nosniff'
    set.headers['x-frame-options'] = 'DENY'
    set.headers['referrer-policy'] = 'no-referrer'
    set.headers['cross-origin-resource-policy'] = 'same-site'
    set.headers['cache-control'] = 'no-store'
    if (production) {
      set.headers['strict-transport-security'] = 'max-age=31536000; includeSubDomains'
    }
  })

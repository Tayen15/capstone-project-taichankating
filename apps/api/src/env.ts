/**
 * Konfigurasi dari environment. Gagal cepat saat start kalau ada yang wajib tapi kosong, dan
 * menolak pengaturan tidak aman di production. Daftar lengkap ada di `.env.example` (root repo).
 */

export type PaymentProvider = 'mock' | 'ngonlenin'

function list(value: string | undefined, fallback: string[]): string[] {
  if (!value) return fallback
  return value
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean)
}

function int(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name]
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} harus bilangan bulat ${min}–${max}`)
  }
  return value
}

const opt = (name: string) => process.env[name]?.trim() || undefined

export function loadEnv() {
  const production = process.env.NODE_ENV === 'production'
  const problems: string[] = []

  const databaseUrl = opt('DATABASE_URL')
  if (!databaseUrl) problems.push('DATABASE_URL wajib diisi')

  let authSecret = opt('AUTH_SECRET')
  if (!authSecret || authSecret.length < 32) {
    if (production) problems.push('AUTH_SECRET wajib diisi minimal 32 karakter acak')
    else {
      authSecret = crypto.randomUUID() + crypto.randomUUID()
      console.warn('AUTH_SECRET kosong: memakai secret acak sementara (token hilang saat restart)')
    }
  }

  const authRequired = process.env.AUTH_REQUIRED !== 'false'
  if (!authRequired && production) problems.push('AUTH_REQUIRED=false tidak boleh di production')

  const serviceApiKey = opt('SERVICE_API_KEY')
  if (serviceApiKey && serviceApiKey.length < 32) {
    problems.push('SERVICE_API_KEY minimal 32 karakter acak')
  }

  const paymentProvider = (opt('PAYMENT_PROVIDER') ?? 'mock') as PaymentProvider
  if (paymentProvider !== 'mock' && paymentProvider !== 'ngonlenin') {
    problems.push('PAYMENT_PROVIDER harus mock atau ngonlenin')
  }
  if (paymentProvider === 'mock' && production) {
    problems.push('PAYMENT_PROVIDER=mock tidak boleh di production (pakai ngonlenin)')
  }
  const ngonlenin = {
    apiUrl: (opt('NGONLENIN_API_URL') ?? 'https://api.ngonlenin.id').replace(/\/+$/, ''),
    merchantId: opt('NGONLENIN_MERCHANT_ID'),
    apiKey: opt('NGONLENIN_API_KEY'),
    webhookSecret: opt('NGONLENIN_WEBHOOK_SECRET'),
    webhookSecretNext: opt('NGONLENIN_WEBHOOK_SECRET_NEXT'),
    customerEmail: opt('NGONLENIN_CUSTOMER_EMAIL') ?? 'pembeli@taichankating.id',
  }
  if (paymentProvider === 'ngonlenin') {
    if (!ngonlenin.merchantId) problems.push('NGONLENIN_MERCHANT_ID wajib untuk provider ngonlenin')
    if (!ngonlenin.apiKey) problems.push('NGONLENIN_API_KEY wajib untuk provider ngonlenin')
    if (production && !ngonlenin.webhookSecret) {
      problems.push('NGONLENIN_WEBHOOK_SECRET wajib di production')
    }
    if (!ngonlenin.apiUrl.startsWith('https://') && production) {
      problems.push('NGONLENIN_API_URL harus https di production')
    }
  }

  const corsOrigins = list(process.env.CORS_ORIGINS, ['http://localhost:4321'])
  if (production && corsOrigins.includes('*'))
    problems.push('CORS_ORIGINS tidak boleh * di production')

  if (problems.length > 0) {
    throw new Error(`Konfigurasi tidak valid:\n- ${problems.join('\n- ')}\nLihat .env.example`)
  }

  return {
    production,
    databaseUrl: databaseUrl!,
    port: int('API_PORT', int('PORT', 3000, 1, 65535), 1, 65535),
    corsOrigins,
    runMigrations: process.env.RUN_MIGRATIONS === 'true',
    trustProxy: process.env.TRUST_PROXY === 'true',
    publicWebUrl: (opt('PUBLIC_WEB_URL') ?? 'http://localhost:4321').replace(/\/+$/, ''),
    auth: {
      required: authRequired,
      secret: authSecret!,
      tokenTtlHours: int('AUTH_TOKEN_TTL_HOURS', 12, 1, 168),
      serviceApiKey,
    },
    payments: {
      provider: paymentProvider,
      ngonlenin,
      qrTtlMinutes: int('QR_CHECKOUT_TTL_MINUTES', 15, 5, 120),
      qrMaxPendingPerTable: int('QR_MAX_PENDING_PER_TABLE', 3, 1, 20),
    },
    jobsEnabled: process.env.JOBS_ENABLED !== 'false',
  }
}

export type Env = ReturnType<typeof loadEnv>

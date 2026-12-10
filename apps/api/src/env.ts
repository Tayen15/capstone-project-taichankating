/**
 * Konfigurasi dari environment. Gagal cepat saat start kalau ada yang wajib tapi kosong.
 * Daftar lengkap variabel ada di .env.example (root repo).
 */

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Environment variable ${name} wajib diisi (lihat .env.example)`)
  return value
}

function list(value: string | undefined, fallback: string[]): string[] {
  if (!value) return fallback
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function loadEnv() {
  const paymentWebhookSecret = process.env.PAYMENT_WEBHOOK_SECRET ?? 'dev-webhook-secret'
  if (
    process.env.NODE_ENV === 'production' &&
    (!process.env.PAYMENT_WEBHOOK_SECRET || paymentWebhookSecret === 'dev-webhook-secret')
  ) {
    console.warn(
      'Peringatan: PAYMENT_WEBHOOK_SECRET memakai nilai default di production; segera ganti dengan secret aman.',
    )
  }

  return {
    databaseUrl: required('DATABASE_URL'),
    port: Number(process.env.API_PORT ?? process.env.PORT ?? 3000),
    corsOrigins: list(process.env.CORS_ORIGINS, ['http://localhost:4321']),
    runMigrations: process.env.RUN_MIGRATIONS === 'true',
    authRequired: process.env.AUTH_REQUIRED === 'true',
    serviceApiKey: process.env.SERVICE_API_KEY?.trim() || undefined,
    sessionTtlHours: Number(process.env.SESSION_TTL_HOURS ?? 12),
    paymentProvider: process.env.PAYMENT_PROVIDER ?? 'mock',
    paymentWebhookSecret,
    ngonleninApiUrl: (process.env.NGONLENIN_API_URL ?? 'https://api.ngonlenin.id').replace(
      /\/+$/,
      '',
    ),
    ngonleninMerchantId: process.env.NGONLENIN_MERCHANT_ID?.trim() || undefined,
    ngonleninApiKey: process.env.NGONLENIN_API_KEY?.trim() || undefined,
    ngonleninDefaultCustomerEmail:
      process.env.NGONLENIN_DEFAULT_CUSTOMER_EMAIL?.trim() || 'kasir@taichankating.id',
    checkoutTtlMinutes: Number(process.env.CHECKOUT_TTL_MINUTES ?? 15),
    checkoutMaxPendingPerTable: Number(process.env.CHECKOUT_MAX_PENDING_PER_TABLE ?? 3),
  }
}

export type Env = ReturnType<typeof loadEnv>

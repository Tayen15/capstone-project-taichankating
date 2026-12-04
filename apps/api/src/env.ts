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
  return {
    databaseUrl: required('DATABASE_URL'),
    port: Number(process.env.API_PORT ?? process.env.PORT ?? 3000),
    corsOrigins: list(process.env.CORS_ORIGINS, ['http://localhost:4321']),
    runMigrations: process.env.RUN_MIGRATIONS === 'true',
  }
}

export type Env = ReturnType<typeof loadEnv>

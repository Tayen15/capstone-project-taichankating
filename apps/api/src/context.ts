import type { Database } from './db/client.ts'
import type { Auth } from './lib/auth.ts'
import type { PaymentGateway } from './lib/payment-gateway.ts'

/** Dependensi yang dibagikan ke semua modul (dibuat sekali di `createApp`). */
export interface AppContext {
  db: Database
  auth: Auth
  gateway: PaymentGateway
  config: {
    production: boolean
    trustProxy: boolean
    publicWebUrl: string
    qrTtlMinutes: number
    qrMaxPendingPerTable: number
  }
}

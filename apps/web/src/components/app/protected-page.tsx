import type { ReactNode } from 'react'
import { AuthGate } from './auth-gate'
import { Providers } from './providers'
import type { StaffRole } from '@/lib/session'

/**
 * Setiap halaman Astro menghidrasi island-nya sendiri, jadi provider React
 * harus berada di dalam island halaman — bukan di layout.
 */
export function ProtectedPage({
  children,
  allow,
}: {
  children: ReactNode
  allow?: StaffRole[]
}) {
  return (
    <Providers>
      <AuthGate allow={allow}>
        <div className="space-y-4">{children}</div>
      </AuthGate>
    </Providers>
  )
}

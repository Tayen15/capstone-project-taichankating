import { useEffect, useState, type ReactNode } from 'react'
import { readSession, type StaffRole } from '@/lib/session'

/** Penjaga halaman staf: tanpa sesi → /login, role salah → /kasir. */
export function AuthGate({
  children,
  allow = ['owner', 'cashier'],
}: {
  children: ReactNode
  allow?: StaffRole[]
}) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const session = readSession()
    if (!session) {
      location.replace(`/login?next=${encodeURIComponent(location.pathname + location.search)}`)
      return
    }
    if (!allow.includes(session.user.role)) {
      location.replace('/kasir')
      return
    }
    setReady(true)
  }, [allow])

  if (!ready) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-sm text-muted-foreground">
        Memeriksa sesi…
      </div>
    )
  }
  return <>{children}</>
}

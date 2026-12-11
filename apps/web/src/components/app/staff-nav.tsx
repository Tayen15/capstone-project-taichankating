import { LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { readSession, writeSession, type StaffSession } from '@/lib/session'

const LINKS = [
  { href: '/kasir', label: 'Kasir' },
  { href: '/dapur', label: 'Dapur' },
  { href: '/rekap', label: 'Rekap' },
  { href: '/dasbor', label: 'Dasbor', owner: true },
  { href: '/stok', label: 'Stok', owner: true },
  { href: '/meja', label: 'Meja', owner: true },
  { href: '/kelola', label: 'Kelola', owner: true },
]

export function StaffNav() {
  const [session, setSession] = useState<StaffSession | null>(null)
  const [path, setPath] = useState('')

  useEffect(() => {
    setSession(readSession())
    setPath(location.pathname)
  }, [])

  const owner = session?.user.role === 'owner'

  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5">
        <a href="/kasir" className="flex shrink-0 items-center gap-2">
          <img src="/favicon.svg" alt="" className="size-8" />
          <span className="font-display text-sm font-bold whitespace-nowrap">Taichan Kating</span>
        </a>

        <nav className="no-scrollbar -mx-1 flex flex-1 items-center gap-1 overflow-x-auto px-1">
          {LINKS.filter((link) => !link.owner || owner).map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={`rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
                path === link.href
                  ? 'bg-charcoal text-charcoal-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden text-right leading-tight sm:block">
            <p className="max-w-[10rem] truncate text-xs font-semibold">{session?.user.fullName ?? '—'}</p>
            <p className="text-[11px] text-muted-foreground">
              {session?.user.role === 'owner' ? 'Owner' : 'Kasir / Dapur'}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Keluar"
            onClick={() => {
              writeSession(null)
              location.assign('/login')
            }}
          >
            <LogOut />
          </Button>
        </div>
      </div>
    </header>
  )
}

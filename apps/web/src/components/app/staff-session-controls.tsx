import { LogOut } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { type StaffSession, clearStaffSession, getStaffSession } from '@/lib/auth'

const noSubscribe = () => () => {}

function getSnapshot(): string | null {
  return window.localStorage.getItem('tk_staff_user')
}

function logout() {
  clearStaffSession()
  window.location.assign('/login')
}

export function StaffSessionControls() {
  const raw = useSyncExternalStore(noSubscribe, getSnapshot, () => null)
  const session: StaffSession | null = raw ? getStaffSession() : null

  return (
    <button
      type="button"
      onClick={logout}
      title={session ? `Keluar (${session.id} · ${session.label})` : 'Keluar'}
      aria-label="Keluar akun staf"
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-display text-xs font-semibold text-white/85 transition-colors hover:bg-primary hover:text-white"
    >
      <LogOut className="size-3.5" />
      <span className="hidden sm:inline">{session?.id ?? 'Keluar'}</span>
      {session && (
        <span className="hidden rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] md:inline">
          {session.role === 'owner' ? 'Owner' : 'Kasir'}
        </span>
      )}
    </button>
  )
}

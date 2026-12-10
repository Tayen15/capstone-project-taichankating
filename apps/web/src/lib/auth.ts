export type StaffRole = 'kasir' | 'owner'

export interface StaffSession {
  id: string
  role: StaffRole
  label: string
}

export const STAFF_SESSION_KEY = 'tk_staff_user'

export function defaultRouteForRole(role: StaffRole): string {
  return role === 'owner' ? '/rekap' : '/kasir'
}

export function canAccessStaffPath(role: StaffRole, pathname: string): boolean {
  const clean = pathname.replace(/\/$/, '') || '/'
  if (role === 'kasir' && (clean === '/rekap' || clean === '/dasbor')) {
    return false
  }
  return true
}

export function validateLoginInput(input: {
  username: string
  pin: string
  role: StaffRole
}): { ok: true; session: StaffSession } | { ok: false; error: string } {
  const cleanId = input.username.trim()
  const cleanPin = input.pin.trim()

  if (!cleanId) {
    return { ok: false, error: 'ID Pegawai / Username wajib diisi.' }
  }
  if (!cleanPin) {
    return { ok: false, error: 'PIN / Kata Sandi wajib diisi.' }
  }
  if (cleanPin.length < 4) {
    return { ok: false, error: 'PIN / Kata Sandi minimal 4 karakter.' }
  }

  const resolvedRole: StaffRole =
    input.role === 'owner' || cleanId.toLowerCase().includes('owner') ? 'owner' : 'kasir'

  return {
    ok: true,
    session: {
      id: cleanId,
      role: resolvedRole,
      label: resolvedRole === 'owner' ? 'Owner' : 'Kasir / Dapur',
    },
  }
}

export function getStaffSession(): StaffSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STAFF_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StaffSession>
    if (!parsed.id || (parsed.role !== 'kasir' && parsed.role !== 'owner')) return null
    return {
      id: parsed.id,
      role: parsed.role,
      label: parsed.label || (parsed.role === 'owner' ? 'Owner' : 'Kasir / Dapur'),
    }
  } catch {
    return null
  }
}

export function saveStaffSession(session: StaffSession): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STAFF_SESSION_KEY, JSON.stringify(session))
}

export function clearStaffSession(): void {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(STAFF_SESSION_KEY)
}

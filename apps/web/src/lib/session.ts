const KEY = 'taichan.session'

export type StaffRole = 'owner' | 'cashier'

export type StaffSession = {
  token: string
  expiresAt: string
  user: { id: string; username: string; fullName: string; role: StaffRole }
}

export function readSession(): StaffSession | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as StaffSession
    if (!session.token || !session.user) return null
    if (new Date(session.expiresAt).getTime() < Date.now()) {
      localStorage.removeItem(KEY)
      return null
    }
    return session
  } catch {
    return null
  }
}

export function writeSession(session: StaffSession | null) {
  if (typeof localStorage === 'undefined') return
  if (session) localStorage.setItem(KEY, JSON.stringify(session))
  else localStorage.removeItem(KEY)
}

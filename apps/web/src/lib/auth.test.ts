import { describe, expect, test } from 'bun:test'
import { canAccessStaffPath, defaultRouteForRole, validateLoginInput } from './auth'

describe('staff auth helpers', () => {
  test('rejects empty username or short PIN', () => {
    expect(validateLoginInput({ username: '   ', pin: '1234', role: 'kasir' })).toEqual({
      ok: false,
      error: 'ID Pegawai / Username wajib diisi.',
    })
    expect(validateLoginInput({ username: 'kasir01', pin: '', role: 'kasir' })).toEqual({
      ok: false,
      error: 'PIN / Kata Sandi wajib diisi.',
    })
    expect(validateLoginInput({ username: 'kasir01', pin: '123', role: 'kasir' })).toEqual({
      ok: false,
      error: 'PIN / Kata Sandi minimal 4 karakter.',
    })
  })

  test('resolves role and default routes correctly', () => {
    const kasir = validateLoginInput({ username: 'kasir01', pin: '1234', role: 'kasir' })
    expect(kasir).toEqual({
      ok: true,
      session: { id: 'kasir01', role: 'kasir', label: 'Kasir / Dapur' },
    })

    const ownerById = validateLoginInput({ username: 'owner01', pin: '123456', role: 'kasir' })
    expect(ownerById).toEqual({
      ok: true,
      session: { id: 'owner01', role: 'owner', label: 'Owner' },
    })

    expect(defaultRouteForRole('kasir')).toBe('/kasir')
    expect(defaultRouteForRole('owner')).toBe('/rekap')
  })

  test('restricts owner-only routes for kasir role', () => {
    expect(canAccessStaffPath('kasir', '/kasir')).toBe(true)
    expect(canAccessStaffPath('kasir', '/dapur')).toBe(true)
    expect(canAccessStaffPath('kasir', '/rekap')).toBe(false)
    expect(canAccessStaffPath('kasir', '/dasbor')).toBe(false)
    expect(canAccessStaffPath('owner', '/rekap')).toBe(true)
    expect(canAccessStaffPath('owner', '/dasbor')).toBe(true)
  })
})

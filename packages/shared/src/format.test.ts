import { describe, expect, test } from 'bun:test'
import { canTransition } from './domain.ts'
import { formatQueueNumber, formatRupiah, formatTime, toBusinessDate } from './format.ts'

describe('format', () => {
  test('formatRupiah', () => {
    expect(formatRupiah(25000)).toBe('Rp 25.000')
    expect(formatRupiah(0)).toBe('Rp 0')
  })

  test('formatQueueNumber pads to 3 digits', () => {
    expect(formatQueueNumber(7)).toBe('#007')
    expect(formatQueueNumber(123)).toBe('#123')
  })

  test('toBusinessDate uses WIB, not UTC', () => {
    // 2026-12-04 18:30 UTC = 2026-12-05 01:30 WIB
    expect(toBusinessDate(new Date('2026-12-04T18:30:00Z'))).toBe('2026-12-05')
    expect(toBusinessDate(new Date('2026-12-04T12:00:00Z'))).toBe('2026-12-04')
  })

  test('formatTime renders WIB clock', () => {
    expect(formatTime('2026-12-04T14:14:00Z')).toBe('21:14')
  })
})

describe('status transitions', () => {
  test('follows antre -> diproses -> siap -> selesai', () => {
    expect(canTransition('antre', 'diproses')).toBe(true)
    expect(canTransition('diproses', 'siap')).toBe(true)
    expect(canTransition('siap', 'selesai')).toBe(true)
  })

  test('rejects skipping and reopening', () => {
    expect(canTransition('antre', 'selesai')).toBe(false)
    expect(canTransition('selesai', 'antre')).toBe(false)
    expect(canTransition('siap', 'dibatalkan')).toBe(false)
  })
})

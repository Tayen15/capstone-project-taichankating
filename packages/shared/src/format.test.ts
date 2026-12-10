import { describe, expect, test } from 'bun:test'
import { canTransition, deriveOrderStatus, derivePaymentStatus } from './domain.ts'
import { formatQueueNumber, formatRupiah, formatTime, toBusinessDate } from './format.ts'

describe('format', () => {
  test('formatRupiah', () => {
    expect(formatRupiah(25000)).toBe('Rp 25.000')
    expect(formatRupiah(1805000)).toBe('Rp 1.805.000')
    expect(formatRupiah(0)).toBe('Rp 0')
    expect(formatRupiah(-5000)).toBe('-Rp 5.000')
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

describe('order status', () => {
  const none = {
    queuedAt: null,
    processingAt: null,
    readyAt: null,
    completedAt: null,
    cancelledAt: null,
  }
  const at = '2026-12-04T12:00:00Z'

  test('derives status from stage timestamps', () => {
    expect(deriveOrderStatus(none)).toBe('awaiting_payment')
    expect(deriveOrderStatus({ ...none, queuedAt: at })).toBe('queued')
    expect(deriveOrderStatus({ ...none, queuedAt: at, processingAt: at, readyAt: at })).toBe(
      'ready',
    )
    expect(deriveOrderStatus({ ...none, queuedAt: at, cancelledAt: at })).toBe('cancelled')
  })

  test('follows queued -> processing -> ready -> completed', () => {
    expect(canTransition('queued', 'processing')).toBe(true)
    expect(canTransition('processing', 'ready')).toBe(true)
    expect(canTransition('ready', 'completed')).toBe(true)
  })

  test('rejects skipping and reopening', () => {
    expect(canTransition('queued', 'completed')).toBe(false)
    expect(canTransition('completed', 'processing')).toBe(false)
    expect(canTransition('ready', 'cancelled')).toBe(false)
  })
})

describe('payment status', () => {
  const none = {
    paidAt: null,
    failedAt: null,
    expiredAt: null,
    cancelledAt: null,
    refundRequiredAt: null,
    refundedAt: null,
  }
  test('derives payment status', () => {
    expect(derivePaymentStatus(none)).toBe('pending')
    expect(derivePaymentStatus({ ...none, paidAt: 'x' })).toBe('paid')
    expect(derivePaymentStatus({ ...none, paidAt: 'x', refundRequiredAt: 'x' })).toBe(
      'refund_required',
    )
    expect(derivePaymentStatus({ ...none, expiredAt: 'x' })).toBe('expired')
  })
})

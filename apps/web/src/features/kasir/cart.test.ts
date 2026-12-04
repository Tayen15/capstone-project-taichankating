import { describe, expect, test } from 'bun:test'
import type { Menu } from '@/lib/queries'
import { cartCount, cartTotal, emptyLine, toOrderBody } from './cart'

const menus: Menu[] = [
  { id: 'M01', name: 'Taichan Original', category: 'sate', price: 20000, isActive: true },
  { id: 'M09', name: 'Jeruk', category: 'minuman', price: 7000, isActive: true },
]

describe('cart', () => {
  const cart = {
    M01: { ...emptyLine(), quantity: 2, spiceLevel: 'pedas' as const, note: ' garing ' },
    M09: { ...emptyLine(), quantity: 1 },
  }

  test('total and count', () => {
    expect(cartTotal(cart, menus)).toBe(47000)
    expect(cartCount(cart)).toBe(3)
  })

  test('order body: spice only for sate, no price sent, payment optional', () => {
    const body = toOrderBody(
      cart,
      { type: 'makan_di_tempat', customerName: ' ', payment: 'belum_bayar', checklist: {} },
      menus,
    )
    expect(body).toEqual({
      type: 'makan_di_tempat',
      source: 'kasir',
      items: [
        { menuId: 'M01', quantity: 2, spiceLevel: 'pedas', sambalDipisah: false, note: 'garing' },
        { menuId: 'M09', quantity: 1 },
      ],
    })
  })

  test('takeaway sends checklist and paid method', () => {
    const body = toOrderBody(
      cart,
      { type: 'bungkus', customerName: 'Raka', payment: 'qris', checklist: { sambal: true } },
      menus,
    )
    expect(body.takeawayChecklist).toEqual({ sambal: true })
    expect(body.payment).toEqual({ method: 'qris' })
    expect(body.customerName).toBe('Raka')
  })
})

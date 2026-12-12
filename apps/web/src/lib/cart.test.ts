import { describe, expect, test } from 'bun:test'
import { addToCart, cartCount, cartTotal, changeQuantity } from './cart'
import { addDays, formatDate, percent, rupiah, todayWib } from './format'

describe('format', () => {
  test('rupiah selalu integer rupiah', () => {
    expect(rupiah(25000)).toContain('25.000')
    expect(rupiah('1500')).toContain('1.500')
    expect(rupiah(null)).toContain('0')
  })

  test('percent null jadi strip', () => {
    expect(percent(null)).toBe('—')
    expect(percent(12.34)).toBe('12,3%')
  })

  test('addDays tidak bergeser zona waktu', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  test('todayWib berbentuk YYYY-MM-DD', () => {
    expect(todayWib()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  test('formatDate memakai tanggal bisnis apa adanya', () => {
    expect(formatDate('2026-11-21')).toBe('21 Nov 2026')
  })
})

describe('cart', () => {
  const sate = { id: 'm1', name: 'Sate Taichan', price: '22000' }

  test('tambah menu baru lalu naikkan kuantitas', () => {
    const once = addToCart([], sate)
    const twice = addToCart(once, sate)
    expect(twice).toHaveLength(1)
    expect(cartCount(twice)).toBe(2)
    expect(cartTotal(twice)).toBe(44000)
  })

  test('kuantitas 0 membuang baris', () => {
    expect(changeQuantity(addToCart([], sate), 'm1', -1)).toHaveLength(0)
  })

  test('kuantitas dibatasi 99', () => {
    const line = [{ menuId: 'm1', name: sate.name, price: 1, quantity: 99, note: '' }]
    expect(cartCount(addToCart(line, sate))).toBe(99)
  })
})

import { describe, expect, test } from 'bun:test'
import { qrTokenFromPath } from './links'

describe('qrTokenFromPath', () => {
  test('mengambil token dari /qr/<token>', () => {
    expect(qrTokenFromPath('/qr/abc123')).toBe('abc123')
  })

  test('mengabaikan garis miring penutup dan segmen sesudahnya', () => {
    expect(qrTokenFromPath('/qr/abc123/')).toBe('abc123')
    expect(qrTokenFromPath('/qr/abc123/lain')).toBe('abc123')
  })

  test('men-decode karakter ter-encode', () => {
    expect(qrTokenFromPath('/qr/a%2Db')).toBe('a-b')
  })

  test('kosong kalau tidak ada token atau encoding rusak', () => {
    expect(qrTokenFromPath('/qr/')).toBe('')
    expect(qrTokenFromPath('/kasir')).toBe('')
    expect(qrTokenFromPath('/qr/%E0%A4%A')).toBe('')
  })
})

import { expect, test } from 'bun:test'
import { toCsv } from './csv'

test('toCsv escapes commas and quotes', () => {
  expect(toCsv([{ menu: 'Teh Manis/Tawar', catatan: 'a, "b"', porsi: 3 }])).toBe(
    'menu,catatan,porsi\nTeh Manis/Tawar,"a, ""b""",3',
  )
  expect(toCsv([])).toBe('')
})

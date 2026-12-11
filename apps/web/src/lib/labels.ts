import type { OrderType } from './api/types'

export const ORDER_TYPES: { value: OrderType; label: string }[] = [
  { value: 'dine_in', label: 'Makan sini' },
  { value: 'takeaway', label: 'Bungkus' },
  { value: 'gojek_pickup', label: 'Gojek' },
]

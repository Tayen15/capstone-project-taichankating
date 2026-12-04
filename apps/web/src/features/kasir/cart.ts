import type { OrderType, PaymentMethod, SpiceLevel, TakeawayCondiment } from '@taichan/shared'
import type { Menu, OrderCreateBody } from '@/lib/queries'

export interface CartLine {
  quantity: number
  spiceLevel: SpiceLevel
  sambalDipisah: boolean
  note: string
}

export type Cart = Record<string, CartLine>

export type PaymentChoice = PaymentMethod | 'belum_bayar'

export interface CheckoutForm {
  type: OrderType
  customerName: string
  payment: PaymentChoice
  checklist: Partial<Record<TakeawayCondiment, boolean>>
}

export const emptyLine = (): CartLine => ({
  quantity: 0,
  spiceLevel: 'sedang',
  sambalDipisah: false,
  note: '',
})

export function cartTotal(cart: Cart, menus: Menu[]): number {
  return menus.reduce((sum, menu) => sum + (cart[menu.id]?.quantity ?? 0) * menu.price, 0)
}

export function cartCount(cart: Cart): number {
  return Object.values(cart).reduce((sum, line) => sum + line.quantity, 0)
}

/** Ubah keranjang + form jadi body POST /v1/orders. Harga tidak dikirim: server yang hitung. */
export function toOrderBody(cart: Cart, form: CheckoutForm, menus: Menu[]): OrderCreateBody {
  const byId = new Map(menus.map((menu) => [menu.id, menu]))
  const items = Object.entries(cart)
    .filter(([, line]) => line.quantity > 0)
    .map(([menuId, line]) => {
      const isSate = byId.get(menuId)?.category === 'sate'
      return {
        menuId,
        quantity: line.quantity,
        ...(isSate ? { spiceLevel: line.spiceLevel, sambalDipisah: line.sambalDipisah } : {}),
        ...(line.note.trim() ? { note: line.note.trim() } : {}),
      }
    })
  const takeaway = form.type !== 'makan_di_tempat'
  return {
    type: form.type,
    source: 'kasir',
    items,
    ...(form.customerName.trim() ? { customerName: form.customerName.trim() } : {}),
    ...(takeaway ? { takeawayChecklist: form.checklist } : {}),
    ...(form.payment !== 'belum_bayar' ? { payment: { method: form.payment } } : {}),
  }
}

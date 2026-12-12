export type CartLine = {
  menuId: string
  name: string
  price: number
  quantity: number
  note: string
}

export type MenuLike = { id: string; name: string; price: string | number }

export function addToCart(lines: CartLine[], menu: MenuLike): CartLine[] {
  const existing = lines.find((line) => line.menuId === menu.id)
  if (existing) {
    return lines.map((line) =>
      line.menuId === menu.id ? { ...line, quantity: Math.min(99, line.quantity + 1) } : line,
    )
  }
  return [...lines, { menuId: menu.id, name: menu.name, price: Number(menu.price), quantity: 1, note: '' }]
}

export function changeQuantity(lines: CartLine[], menuId: string, delta: number): CartLine[] {
  return lines
    .map((line) =>
      line.menuId === menuId
        ? { ...line, quantity: Math.max(0, Math.min(99, line.quantity + delta)) }
        : line,
    )
    .filter((line) => line.quantity > 0)
}

export function cartTotal(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0)
}

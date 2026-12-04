import { formatQueueNumber, formatRupiah } from '@taichan/shared'
import { ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AppProviders } from '@/components/app/app-providers'
import { ErrorState, GridSkeleton } from '@/components/app/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { errorMessage } from '@/lib/api'
import { useCreateOrder, useMenus } from '@/lib/queries'
import { buyerLink } from '@/lib/links'
import {
  type Cart,
  type CartLine,
  type CheckoutForm,
  cartCount,
  cartTotal,
  emptyLine,
  toOrderBody,
} from './cart'
import { CartPanel } from './cart-panel'
import { MenuGrid } from './menu-grid'

const initialForm: CheckoutForm = {
  type: 'makan_di_tempat',
  customerName: '',
  payment: 'qris',
  checklist: {},
}

function Kasir() {
  const menus = useMenus()
  const createOrder = useCreateOrder()
  const [cart, setCart] = useState<Cart>({})
  const [form, setForm] = useState<CheckoutForm>(initialForm)
  const [cartOpen, setCartOpen] = useState(false)

  const menuList = menus.data ?? []
  const total = cartTotal(cart, menuList)
  const count = cartCount(cart)

  const changeQty = (menuId: string, delta: number) =>
    setCart((prev) => {
      const line = prev[menuId] ?? emptyLine()
      return { ...prev, [menuId]: { ...line, quantity: Math.max(0, line.quantity + delta) } }
    })

  const changeLine = (menuId: string, patch: Partial<CartLine>) =>
    setCart((prev) => ({ ...prev, [menuId]: { ...(prev[menuId] ?? emptyLine()), ...patch } }))

  const submit = () => {
    if (count === 0) {
      toast.error('Pilih minimal 1 menu dulu.')
      return
    }
    createOrder.mutate(toOrderBody(cart, form, menuList), {
      onSuccess: (order) => {
        setCart({})
        setForm(initialForm)
        setCartOpen(false)
        toast.success(`Pesanan tersimpan · Antrean ${formatQueueNumber(order.queueNumber)}`, {
          description: `${formatRupiah(order.totalPrice)} · diteruskan ke dapur`,
          duration: 8000,
          action: {
            label: 'Salin link pembeli',
            onClick: () => void navigator.clipboard?.writeText(buyerLink(order.id)),
          },
        })
      },
      onError: (error) =>
        toast.error('Gagal menyimpan pesanan', { description: errorMessage(error) }),
    })
  }

  if (menus.isPending) return <GridSkeleton count={9} />
  if (menus.isError) return <ErrorState error={menus.error} onRetry={() => menus.refetch()} />

  const panel = (
    <CartPanel
      menus={menuList}
      cart={cart}
      form={form}
      total={total}
      submitting={createOrder.isPending}
      onQty={changeQty}
      onLine={changeLine}
      onForm={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
      onSubmit={submit}
    />
  )

  return (
    <div className="grid grid-cols-1 gap-6 pb-24 lg:grid-cols-[minmax(0,1fr)_380px] lg:pb-0">
      <MenuGrid menus={menuList} cart={cart} onChange={changeQty} />

      <Card className="sticky top-20 hidden self-start lg:flex">
        <CardHeader>
          <CardTitle>Pesanan baru</CardTitle>
        </CardHeader>
        <CardContent>{panel}</CardContent>
      </Card>

      {/* Mobile: ringkasan keranjang di bawah, buka dialog untuk checkout */}
      <div className="fixed inset-x-0 bottom-16 z-30 px-4 lg:hidden">
        <Button
          size="lg"
          variant="dark"
          className="w-full justify-between shadow-xl"
          onClick={() => setCartOpen(true)}
        >
          <span className="flex items-center gap-2">
            <ShoppingCart /> {count} item
          </span>
          <span className="font-mono tabular">{formatRupiah(total)}</span>
        </Button>
      </div>
      <Dialog open={cartOpen} onOpenChange={setCartOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pesanan baru</DialogTitle>
            <DialogDescription>Cek item, jenis pesanan, dan pembayaran.</DialogDescription>
          </DialogHeader>
          {panel}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function KasirApp() {
  return (
    <AppProviders>
      <Kasir />
    </AppProviders>
  )
}

import { CheckCircle2, Printer } from 'lucide-react'
import type { Order } from '@/lib/api/types'
import { TYPE_LABEL, formatTime, rupiah } from '@/lib/format'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { QrDialog } from '@/components/app/qr-dialog'

export function OrderSuccess({
  order,
  link,
  onClose,
}: {
  order: Order
  link: string
  onClose: () => void
}) {
  const awaiting = order.status === 'awaiting_payment'

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="size-5 text-primary" /> Pesanan dibuat
          </DialogTitle>
          <DialogDescription>
            {awaiting
              ? 'Pesanan menunggu pembayaran. Nomor antrean terbit setelah lunas.'
              : 'Bagikan QR ke pembeli agar bisa memantau antrean.'}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Nomor antrean</p>
            <p className="tabular font-display text-2xl font-bold">
              {order.queueNumber == null ? '—' : `#${order.queueNumber}`}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="tabular font-display text-2xl font-bold">{rupiah(order.totalAmount)}</p>
          </div>
        </div>

        <div className="space-y-1 text-sm">
          <p className="font-semibold">{order.customerName}</p>
          <p className="text-muted-foreground">
            {TYPE_LABEL[order.type]} · {formatTime(order.createdAt)} · {order.items.length} item
          </p>
        </div>

        <Separator />
        <div className="flex flex-wrap gap-2">
          <QrDialog
            value={link}
            description="Pindai untuk memantau posisi antrean."
            trigger={
              <Button variant="default" className="flex-1">
                <Printer /> QR antrean
              </Button>
            }
          />
          <Button variant="outline" onClick={onClose} className="flex-1">
            Pesanan berikutnya
          </Button>
        </div>
        <a href={`/antrean?order=${order.id}`} className="text-center text-xs text-primary underline">
          Buka halaman pantau antrean
        </a>
      </DialogContent>
    </Dialog>
  )
}

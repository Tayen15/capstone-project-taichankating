import {
  ORDER_SOURCE_LABEL,
  type OrderStatus,
  SPICE_LEVEL_LABEL,
  TAKEAWAY_CONDIMENT_LABEL,
  TAKEAWAY_CONDIMENTS,
  formatQueueNumber,
  formatRupiah,
  formatTime,
} from '@taichan/shared'
import { Ban, ChefHat, CircleCheck, Copy, HandPlatter, QrCode, Wallet } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { OrderQrDialog } from '@/components/app/order-qr-dialog'
import { OrderStatusBadge, OrderTypeBadge, PaymentBadge } from '@/components/app/status-badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { buyerLink } from '@/lib/links'
import { type Order, useRecordPayment, useUpdateChecklist, useUpdateStatus } from '@/lib/query'
import { cn } from '@/lib/utils'

const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string; icon: typeof ChefHat }>> =
  {
    antre: { to: 'diproses', label: 'Mulai masak', icon: ChefHat },
    diproses: { to: 'siap', label: 'Tandai siap', icon: HandPlatter },
    siap: { to: 'selesai', label: 'Sudah diambil', icon: CircleCheck },
  }

/** Border kiri per status; yang sedang dikerjakan / siap diambil diberi ring agar menonjol saat ramai. */
const accent: Record<OrderStatus, string> = {
  antre: 'border-l-status-antre',
  diproses: 'border-l-status-diproses ring-2 ring-status-diproses/30',
  siap: 'border-l-status-siap ring-2 ring-status-siap/40',
  selesai: 'border-l-status-selesai',
  dibatalkan: 'border-l-status-dibatalkan',
}

export function OrderCard({ order }: { order: Order }) {
  const [qrOpen, setQrOpen] = useState(false)
  const updateStatus = useUpdateStatus()
  const recordPayment = useRecordPayment()
  const updateChecklist = useUpdateChecklist()
  const next = NEXT[order.status]
  const busy = updateStatus.isPending || recordPayment.isPending

  const changeStatus = (to: OrderStatus) => updateStatus.mutate({ id: order.id, status: to })

  const cancel = () => {
    if (window.confirm(`Batalkan pesanan ${formatQueueNumber(order.queueNumber)}?`)) {
      changeStatus('dibatalkan')
    }
  }

  const copyLink = async () => {
    await navigator.clipboard?.writeText(buyerLink(order.id))
    toast.success('Link cek antrean disalin', { description: 'Kirim ke pembeli lewat WhatsApp.' })
  }

  return (
    <Card className={cn('gap-3 border-l-4 py-4', accent[order.status])}>
      <div className="flex items-start justify-between gap-3 px-4">
        <div>
          <p className="font-display text-3xl font-extrabold text-primary tabular">
            {formatQueueNumber(order.queueNumber)}
          </p>
          <p className="text-sm font-semibold">{order.customerName ?? 'Tanpa nama'}</p>
          <p className="text-xs text-muted-foreground">
            {formatTime(order.createdAt)} · {ORDER_SOURCE_LABEL[order.source]}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <OrderStatusBadge status={order.status} />
          <OrderTypeBadge type={order.type} />
          <PaymentBadge status={order.paymentStatus} method={order.payment?.method} />
        </div>
      </div>

      <ul className="flex flex-col gap-1.5 border-y bg-muted/40 px-4 py-3 text-sm">
        {order.items.map((item, index) => (
          <li key={`${item.menuId}-${index}`}>
            <div className="flex justify-between gap-2">
              <span>
                <span className="font-mono font-bold tabular">{item.quantity}×</span>{' '}
                <span className="font-semibold">{item.menuName}</span>
              </span>
              <span className="font-mono text-muted-foreground tabular">
                {formatRupiah(item.subtotal)}
              </span>
            </div>
            {(item.spiceLevel || item.sambalDipisah || item.note) && (
              <p className="text-xs text-muted-foreground">
                {[
                  item.spiceLevel && SPICE_LEVEL_LABEL[item.spiceLevel],
                  item.sambalDipisah && 'sambal dipisah',
                  item.note,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </li>
        ))}
        <li className="flex justify-between border-t pt-1.5 font-semibold">
          <span>Total</span>
          <span className="font-mono tabular">{formatRupiah(order.totalPrice)}</span>
        </li>
      </ul>

      {order.takeawayChecklist && order.status !== 'dibatalkan' && (
        <div className="grid grid-cols-2 gap-2 px-4">
          {TAKEAWAY_CONDIMENTS.map((key) => (
            <Label key={key} className="text-foreground">
              <Checkbox
                checked={Boolean(order.takeawayChecklist?.[key])}
                disabled={updateChecklist.isPending || order.status === 'selesai'}
                onCheckedChange={(checked) =>
                  updateChecklist.mutate({ id: order.id, patch: { [key]: checked === true } })
                }
              />
              {TAKEAWAY_CONDIMENT_LABEL[key]}
            </Label>
          ))}
        </div>
      )}

      {order.status !== 'dibatalkan' && order.status !== 'selesai' && (
        <div className="flex flex-wrap gap-2 px-4">
          {order.paymentStatus === 'belum_bayar' && (
            <>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => recordPayment.mutate({ id: order.id, method: 'tunai' })}
              >
                <Wallet /> Bayar tunai
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => recordPayment.mutate({ id: order.id, method: 'qris' })}
              >
                <QrCode /> Bayar QRIS
              </Button>
            </>
          )}
          {next && (
            <Button
              size="sm"
              className="ml-auto"
              variant={next.to === 'selesai' ? 'dark' : 'default'}
              disabled={busy || (next.to === 'selesai' && order.paymentStatus !== 'lunas')}
              title={
                next.to === 'selesai' && order.paymentStatus !== 'lunas'
                  ? 'Catat pembayaran dulu'
                  : undefined
              }
              onClick={() => changeStatus(next.to)}
            >
              <next.icon /> {next.label}
            </Button>
          )}
        </div>
      )}

      <div className="flex justify-between gap-2 px-4">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={copyLink}>
            <Copy /> Link pembeli
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setQrOpen(true)}>
            <QrCode /> QR
          </Button>
        </div>
        {(order.status === 'antre' || order.status === 'diproses') && (
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive"
            disabled={busy}
            onClick={cancel}
          >
            <Ban /> Batalkan
          </Button>
        )}
      </div>
      <OrderQrDialog
        open={qrOpen}
        onOpenChange={setQrOpen}
        orderId={order.id}
        queueNumber={order.queueNumber}
        customerName={order.customerName}
      />
    </Card>
  )
}

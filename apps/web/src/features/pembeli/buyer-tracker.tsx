import { useQuery } from '@tanstack/react-query'
import {
  ORDER_TYPE_LABEL,
  type OrderStatus,
  formatLongDate,
  formatQueueNumber,
  formatRupiah,
  formatTime,
} from '@taichan/shared'
import { Check, ChefHat, Clock, HandPlatter, PartyPopper, QrCode, RefreshCw } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { AppProviders } from '@/components/app/app-providers'
import { EmptyState, ErrorState } from '@/components/app/states'
import { PaymentBadge } from '@/components/app/status-badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { queueQueries } from '@/lib/query'
import { cn } from '@/lib/utils'

const STEPS: { status: OrderStatus; label: string; icon: typeof Clock }[] = [
  { status: 'antre', label: 'Antre', icon: Clock },
  { status: 'diproses', label: 'Dibakar', icon: ChefHat },
  { status: 'siap', label: 'Siap diambil', icon: HandPlatter },
  { status: 'selesai', label: 'Selesai', icon: PartyPopper },
]

function headline(status: OrderStatus, ahead: number) {
  if (status === 'siap') return 'Pesanan kamu siap! Ambil di kasir.'
  if (status === 'selesai') return 'Terima kasih, selamat menikmati!'
  if (status === 'dibatalkan') return 'Pesanan ini dibatalkan. Hubungi kasir.'
  if (ahead === 0) return status === 'diproses' ? 'Sedang dibakar…' : 'Kamu antrean berikutnya'
  return `${ahead} antrean lagi di depan kamu`
}

const noSubscribe = () => () => {}

/** `?order=` dari URL. `undefined` saat prerender (belum ada window), '' kalau kosong. */
function useOrderParam(): string | undefined {
  return useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get('order') ?? '',
    () => undefined,
  )
}

function Tracker() {
  const orderId = useOrderParam()
  const ticket = useQuery(queueQueries.ticket(orderId ?? ''))
  const [qrisOpen, setQrisOpen] = useState(false)
  const [qrisImg, setQrisImg] = useState('')

  useEffect(() => {
    if (!qrisOpen || !ticket.data) return
    let active = true
    const payload = `TAICHAN-KATING|${ticket.data.id}|${ticket.data.totalPrice}`
    void QRCode.toDataURL(payload, { width: 220, margin: 2 }).then((url) => {
      if (active) setQrisImg(url)
    })
    return () => {
      active = false
    }
  }, [qrisOpen, ticket.data])

  if (orderId === undefined) return <Skeleton className="h-96" />
  if (orderId === '') {
    return (
      <EmptyState
        title="Link antrean tidak lengkap"
        description="Buka link yang dikirim kasir, atau scan QR di struk."
      />
    )
  }
  if (ticket.isPending) return <Skeleton className="h-96" />
  if (ticket.isError) return <ErrorState error={ticket.error} onRetry={() => ticket.refetch()} />

  const t = ticket.data
  const stepIndex = STEPS.findIndex((s) => s.status === t.status)

  return (
    <div className="flex flex-col gap-4">
      <Card className="items-center gap-2 py-8 text-center">
        <p className="text-sm font-semibold text-muted-foreground">Nomor antrean kamu</p>
        <p className="font-display text-7xl font-extrabold text-primary tabular md:text-8xl">
          {formatQueueNumber(t.queueNumber)}
        </p>
        <p
          className={cn(
            'rounded-full px-4 py-1.5 text-sm font-bold',
            t.status === 'siap'
              ? 'bg-status-siap-bg text-status-siap-fg'
              : t.status === 'dibatalkan'
                ? 'bg-status-dibatalkan-bg text-status-dibatalkan-fg'
                : 'bg-accent text-accent-foreground',
          )}
          aria-live="polite"
        >
          {headline(t.status, t.ordersAhead)}
        </p>
        <p className="text-xs text-muted-foreground">
          {t.customerName ?? 'Pembeli'} · {ORDER_TYPE_LABEL[t.type]} ·{' '}
          {formatLongDate(t.businessDate)} {formatTime(t.createdAt)}
        </p>
      </Card>

      {t.status !== 'dibatalkan' && (
        <ol className="grid grid-cols-4 gap-2" aria-label="Progres pesanan">
          {STEPS.map((step, index) => {
            const done = index < stepIndex
            const current = index === stepIndex
            return (
              <li key={step.status} className="flex flex-col items-center gap-1.5 text-center">
                <span
                  className={cn(
                    'flex size-11 items-center justify-center rounded-full border-2',
                    done && 'border-status-siap bg-status-siap text-white',
                    current && 'border-primary bg-primary text-primary-foreground',
                    !done && !current && 'bg-card text-muted-foreground',
                  )}
                >
                  {done ? <Check className="size-5" /> : <step.icon className="size-5" />}
                </span>
                <span className={cn('text-xs', current ? 'font-bold' : 'text-muted-foreground')}>
                  {step.label}
                </span>
              </li>
            )
          })}
        </ol>
      )}

      <Card>
        <CardContent className="flex flex-col gap-2 text-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Detail pesanan</h2>
            <PaymentBadge status={t.paymentStatus} />
          </div>
          <ul className="divide-y">
            {t.items.map((item, index) => (
              <li key={index} className="flex justify-between py-1.5">
                <span>
                  {item.quantity}× {item.menuName}
                </span>
                <span className="font-mono tabular">{formatRupiah(item.subtotal)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t pt-2 font-bold">
            <span>Total</span>
            <span className="font-mono tabular">{formatRupiah(t.totalPrice)}</span>
          </div>
          {t.paymentStatus === 'belum_bayar' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-1 w-full"
              onClick={() => setQrisOpen(true)}
            >
              <QrCode className="size-4 text-primary" /> Lihat QRIS Pembayaran
            </Button>
          )}
        </CardContent>
      </Card>

      <Dialog open={qrisOpen} onOpenChange={setQrisOpen}>
        <DialogContent className="max-w-xs text-center">
          <DialogHeader className="items-center text-center">
            <DialogTitle>QRIS Taichan Kating</DialogTitle>
            <DialogDescription>
              Tunjukkan bukti bayar ke kasir untuk verifikasi antrean{' '}
              {formatQueueNumber(t.queueNumber)}.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3 py-2">
            {qrisImg ? (
              <img
                src={qrisImg}
                alt="QRIS Taichan Kating"
                className="size-52 rounded-2xl border bg-white p-2"
              />
            ) : (
              <div className="size-52 animate-pulse rounded-2xl bg-muted" />
            )}
            <p className="font-mono text-lg font-extrabold text-primary tabular">
              {formatRupiah(t.totalPrice)}
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <RefreshCw className={cn('size-3', ticket.isFetching && 'animate-spin')} />
        Halaman diperbarui otomatis. Tunjukkan nomor ini saat dipanggil.
      </p>
    </div>
  )
}

export default function BuyerTracker() {
  return (
    <AppProviders>
      <Tracker />
    </AppProviders>
  )
}

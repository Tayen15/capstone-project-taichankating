import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, Hourglass, Radio } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, unwrap } from '@/lib/api/client'
import type { OrderStatus } from '@/lib/api/types'
import { STATUS_LABEL, TYPE_LABEL, formatTime, num, rupiah } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/app/status-badge'

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'queued', label: 'Masuk antrean' },
  { status: 'processing', label: 'Sedang dimasak' },
  { status: 'ready', label: 'Siap diambil' },
  { status: 'completed', label: 'Selesai' },
]

export function AntreanApp() {
  const [orderId, setOrderId] = useState('')
  const [input, setInput] = useState('')

  useEffect(() => {
    const param = new URLSearchParams(location.search).get('order')
    if (param) setOrderId(param)
  }, [])

  const position = useQuery({
    queryKey: ['queue', orderId],
    queryFn: () =>
      unwrap(api.GET('/v1/queue/orders/{id}', { params: { path: { id: orderId } } })),
    enabled: Boolean(orderId),
    refetchInterval: 10_000,
  })

  if (!orderId) {
    return (
      <Card className="mx-auto max-w-md">
        <CardContent className="space-y-3 py-8">
          <h1 className="font-display text-lg font-bold">Lacak pesanan</h1>
          <p className="text-sm text-muted-foreground">
            Tempel link atau kode pesanan dari kasir untuk melihat posisi antrean.
          </p>
          <Input
            placeholder="Kode/link pesanan"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <Button
            className="w-full"
            onClick={() => {
              const value = input.trim()
              const id = value.includes('order=') ? (value.split('order=')[1] ?? '') : value
              if (id) setOrderId(id)
            }}
          >
            Lacak
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (position.isLoading) {
    return (
      <div className="mx-auto max-w-md space-y-3">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  }

  const data = position.data
  if (position.error || !data) {
    return (
      <Card className="mx-auto max-w-md">
        <CardContent className="space-y-3 py-8 text-center">
          <p className="font-semibold">Pesanan tidak ditemukan</p>
          <p className="text-sm text-muted-foreground">
            Pastikan link benar, atau tanyakan ke kasir.
          </p>
          <Button variant="outline" onClick={() => setOrderId('')}>
            Coba kode lain
          </Button>
        </CardContent>
      </Card>
    )
  }

  const stepIndex = STEPS.findIndex((step) => step.status === data.status)
  const cancelled = data.status === 'cancelled'

  return (
    <div className="mx-auto max-w-md space-y-3">
      <div className="flex items-center justify-between">
        <a href="/qr" className="flex items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Menu
        </a>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Radio className="size-3 text-primary" /> diperbarui otomatis
        </span>
      </div>

      <Card className="overflow-hidden">
        <div className="bg-charcoal px-5 py-6 text-center text-charcoal-foreground">
          <p className="text-xs tracking-wide uppercase opacity-70">Nomor antrean</p>
          <p className="tabular font-display text-6xl font-bold">
            {data.queueNumber == null ? '—' : data.queueNumber}
          </p>
          <p className="mt-1 text-sm">
            {data.queueNumber == null
              ? 'Menunggu pembayaran'
              : data.ordersAhead === 0
                ? 'Kamu yang berikutnya'
                : `${num(data.ordersAhead)} pesanan di depanmu`}
          </p>
        </div>
        <CardContent className="space-y-4 py-4">
          <div className="flex items-center justify-between">
            <StatusBadge status={data.status} />
            <span className="text-sm font-semibold">
              {data.paid ? 'Sudah dibayar' : 'Belum dibayar'}
            </span>
          </div>

          {!data.paid ? (
            <p className="flex items-start gap-2 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-accent-foreground">
              <Hourglass className="mt-0.5 size-3.5 shrink-0" />
              Selesaikan pembayaran di kasir. Nomor antrean terbit setelah lunas.
            </p>
          ) : null}

          {!cancelled ? (
            <ol className="space-y-3">
              {STEPS.map((step, index) => {
                const done = stepIndex >= index
                return (
                  <li key={step.status} className="flex items-center gap-3">
                    <span
                      className={cn(
                        'grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold',
                        done ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {index + 1}
                    </span>
                    <span className={cn('text-sm', done ? 'font-semibold' : 'text-muted-foreground')}>
                      {step.label}
                    </span>
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
              Pesanan dibatalkan. Silakan hubungi kasir.
            </p>
          )}

          <div className="space-y-1 border-t pt-3 text-sm">
            <p className="text-xs text-muted-foreground">
              {TYPE_LABEL[data.type]} · {formatTime(data.createdAt)}
            </p>
            {data.items.map((item) => (
              <p key={item.menuName} className="flex justify-between gap-2">
                <span>
                  {num(item.quantity)}× {item.menuName}
                </span>
                <span className="tabular text-muted-foreground">{rupiah(item.subtotal)}</span>
              </p>
            ))}
            <p className="flex justify-between border-t pt-1 font-bold">
              <span>Total</span>
              <span className="tabular">{rupiah(data.totalAmount)}</span>
            </p>
          </div>

          {cancelled ? null : (
            <p className="text-center text-xs text-muted-foreground">
              Status: {STATUS_LABEL[data.status]}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

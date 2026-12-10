import { formatQueueNumber } from '@taichan/shared'
import { Copy } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { buyerLink } from '@/lib/links'

export function OrderQrDialog({
  open,
  onOpenChange,
  orderId,
  queueNumber,
  customerName,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  orderId: string | null
  queueNumber?: number
  customerName?: string | null
}) {
  const [dataUrl, setDataUrl] = useState<string>('')
  const url = orderId ? buyerLink(orderId) : ''

  useEffect(() => {
    if (!open || !url) return
    let active = true
    void QRCode.toDataURL(url, { width: 240, margin: 2 }).then((next) => {
      if (active) setDataUrl(next)
    })
    return () => {
      active = false
    }
  }, [open, url])

  const copyLink = async () => {
    if (!url) return
    await navigator.clipboard?.writeText(url)
    toast.success('Link antrean disalin')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs text-center">
        <DialogHeader className="items-center text-center">
          <DialogTitle>QR Antrean {queueNumber ? formatQueueNumber(queueNumber) : ''}</DialogTitle>
          <DialogDescription>
            {customerName
              ? `Scan untuk pantau pesanan ${customerName}`
              : 'Minta pembeli scan QR ini dari HP untuk cek antrean.'}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3 py-2">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR Code antrean ${queueNumber ?? ''}`}
              className="size-56 rounded-2xl border bg-white p-2"
            />
          ) : (
            <div className="size-56 animate-pulse rounded-2xl bg-muted" />
          )}
          <Button type="button" variant="outline" size="sm" className="w-full" onClick={copyLink}>
            <Copy className="size-4" /> Salin link pembeli
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

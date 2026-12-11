import { Copy, QrCode } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

/** Dialog berisi QR dari sebuah URL (link antrean / QR meja) + tombol salin. */
export function QrDialog({
  value,
  title = 'QR Pembeli',
  description,
  trigger,
}: {
  value: string
  title?: string
  description?: string
  trigger?: ReactNode
}) {
  const [src, setSrc] = useState('')

  useEffect(() => {
    QRCode.toDataURL(value, { width: 512, margin: 1 }).then(setSrc, () => setSrc(''))
  }, [value])

  return (
    <Dialog>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="sm">
            <QrCode /> QR
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <div className="grid place-items-center gap-3">
          {src ? (
            <img src={src} alt="Kode QR" className="size-64 rounded-xl border bg-white p-2" />
          ) : (
            <div className="grid size-64 place-items-center rounded-xl border text-sm text-muted-foreground">
              Membuat QR…
            </div>
          )}
          <p className="w-full truncate rounded-lg bg-muted px-3 py-2 text-center font-mono text-xs">
            {value}
          </p>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              navigator.clipboard.writeText(value).then(
                () => toast.success('Link disalin'),
                () => toast.error('Gagal menyalin link'),
              )
            }}
          >
            <Copy /> Salin link
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

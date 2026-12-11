import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

/** Render isi QRIS (string) jadi gambar QR. */
export function QrImage({ value, className }: { value: string; className?: string }) {
  const [src, setSrc] = useState('')

  useEffect(() => {
    QRCode.toDataURL(value, { width: 320, margin: 1 }).then(setSrc, () => setSrc(''))
  }, [value])

  if (!src) return <div className={className} />
  return <img src={src} alt="Kode QRIS" className={className} />
}

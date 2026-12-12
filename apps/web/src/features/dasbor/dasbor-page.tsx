// Satu file per halaman supaya Vite memecah bundle: tiap halaman hanya memuat fiturnya sendiri.
// Astro tetap merender slot `client:only` di server (dan gagal di hook React), jadi halaman
// dibungkus komponen utuh di sini.
import { ProtectedPage } from '@/components/app/protected-page'
import { DasborApp } from './dasbor-app'

export const DasborPage = () => (
  <ProtectedPage>
    <DasborApp />
  </ProtectedPage>
)

// Satu file per halaman supaya Vite memecah bundle: tiap halaman hanya memuat fiturnya sendiri.
// Astro tetap merender slot `client:only` di server (dan gagal di hook React), jadi halaman
// dibungkus komponen utuh di sini.
import { ProtectedPage } from '@/components/app/protected-page'
import { KelolaApp } from './kelola-app'

export const KelolaPage = () => (
  <ProtectedPage allow={['owner']}>
    <KelolaApp />
  </ProtectedPage>
)

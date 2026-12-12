// Satu file per halaman supaya Vite memecah bundle: tiap halaman hanya memuat fiturnya sendiri.
// Astro tetap merender slot `client:only` di server (dan gagal di hook React), jadi halaman
// dibungkus komponen utuh di sini.
import { Providers } from '@/components/app/providers'
import { LayarApp } from './layar-app'

export const LayarPage = () => (
  <Providers>
    <LayarApp />
  </Providers>
)

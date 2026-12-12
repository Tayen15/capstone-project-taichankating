import { Providers } from '@/components/app/providers'
import { ProtectedPage } from '@/components/app/protected-page'
import { qrTokenFromPath } from '@/lib/links'
import { AntreanApp } from './antrean/antrean-app'
import { DasborApp } from './dasbor/dasbor-app'
import { DapurApp } from './dapur/dapur-app'
import { KasirApp } from './kasir/kasir-app'
import { LayarApp } from './layar/layar-app'
import { KelolaApp } from './kelola/kelola-app'
import { MejaApp } from './meja/meja-app'
import { QrApp } from './qr/qr-app'
import { RekapApp } from './rekap/rekap-app'
import { StokApp } from './stok/stok-app'

/**
 * Astro tetap merender slot `client:only` di server (dan gagal di hook React),
 * jadi setiap halaman staf dibungkus komponen utuh di sini.
 */
export const KasirPage = () => (
  <ProtectedPage>
    <KasirApp />
  </ProtectedPage>
)

export const DapurPage = () => (
  <ProtectedPage>
    <DapurApp />
  </ProtectedPage>
)

export const RekapPage = () => (
  <ProtectedPage>
    <RekapApp />
  </ProtectedPage>
)

export const DasborPage = () => (
  <ProtectedPage>
    <DasborApp />
  </ProtectedPage>
)

export const StokPage = () => (
  <ProtectedPage>
    <StokApp />
  </ProtectedPage>
)

export const MejaPage = () => (
  <ProtectedPage>
    <MejaApp />
  </ProtectedPage>
)

export const KelolaPage = () => (
  <ProtectedPage allow={['owner']}>
    <KelolaApp />
  </ProtectedPage>
)

export const AntreanPage = () => (
  <Providers>
    <AntreanApp />
  </Providers>
)

export const LayarPage = () => (
  <Providers>
    <LayarApp />
  </Providers>
)

export const QrPage = ({ token }: { token?: string }) => (
  <Providers>
    <QrApp token={token || qrTokenFromPath(window.location.pathname)} />
  </Providers>
)

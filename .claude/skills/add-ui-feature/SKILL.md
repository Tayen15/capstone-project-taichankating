---
name: add-ui-feature
description: Tambah halaman atau fitur UI di apps/web (Astro + React island + Tailwind v4 + komponen gaya shadcn + TanStack Query/Table + Eden). Pakai saat diminta membuat halaman, komponen, atau tampilan baru.
---

# Tambah fitur UI

1. **Halaman**: `apps/web/src/pages/<nama>.astro` memakai `StaffLayout` (staf) atau `BaseLayout` (publik), lalu render island:
   ```astro
   <StaffLayout title="Judul"><FiturApp client:load /></StaffLayout>
   ```
   Halaman staf baru: tambah ke array `nav` di `src/layouts/StaffLayout.astro`.
2. **Island**: `src/features/<nama>/<nama>-app.tsx`. Bungkus dengan `<AppProviders>` (QueryClient + Toaster).
3. **Data**: `useQuery(xxxQueries.yyy(params))` dan hook mutasi dari `@/lib/query`. Belum ada? Ikuti skill `add-api-endpoint` langkah 6. Tabel: `DataTable` dari `@/components/app/data-table`.
4. **Komponen**: pakai `src/components/ui/*` dan `src/components/app/*` (`StatCard`, `EmptyState`, `ErrorState`, `GridSkeleton`, badge status). Komponen shadcn baru: tulis manual di `components/ui` mengikuti pola yang ada (radix-ui + cva + `cn`), karena CLI shadcn tidak cocok dengan workspace bun.
5. **Gaya**: token Tailwind dari `src/styles/global.css` (`bg-primary`, `bg-secondary`, `bg-charcoal`, `bg-status-<status>-bg`, `text-status-<status>-fg`, `chart-1..5`). Angka: `font-mono tabular`. Tanpa hex di komponen.
6. **Teks**: Bahasa Indonesia. Label enum dari `@taichan/shared` (`ORDER_STATUS_LABEL`, dll.), uang dari `formatRupiah`.
7. **State wajib**: loading, kosong, error dengan tombol coba lagi; tombol aksi disabled saat mutasi berjalan; toast sukses/gagal (`sonner`).
8. **Mobile**: cek lebar 375px. Navigasi bawah mobile tingginya 64px (konten sudah diberi `pb-24`).
9. Logika murni (hitung keranjang, CSV) taruh di file `.ts` terpisah dengan `*.test.ts`.
10. `bun run check` lalu `bun run --filter @taichan/web build`.

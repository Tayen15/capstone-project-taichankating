# Frontend — Taichan Kating Web App (`frontend/`)

Aplikasi web front-end untuk sistem digitalisasi pesanan dan antrean UMKM **Taichan Kating** (Capstone Project Dicoding Asah 2026).

## Tech Stack
* **Framework**: React 19
* **Build Tool**: Vite
* **Styling**: Tailwind CSS v4
* **Icons**: Lucide React
* **Hosting Target**: Vercel / Netlify

## Cara Menjalankan Secara Lokal

1. Masuk ke direktori `frontend`:
   ```bash
   cd frontend
   ```

2. Pasang dependencies:
   ```bash
   npm install
   ```

3. Jalankan server pengembangan (dev server):
   ```bash
   npm run dev
   ```
   Aplikasi akan berjalan di `http://localhost:5173`.

4. Untuk build produksi:
   ```bash
   npm run build
   ```

## Struktur Halaman (Berdasarkan Dokumen Capstone)
1. **Halaman Kasir (Minggu 1)**: Form input pesanan (pilihan menu, jumlah, jenis pesanan) dan kalkulasi total harga.
2. **Halaman Antrean Karyawan (Minggu 2)**: Mengatur status pesanan (`antre` → `diproses` → `siap` → `selesai`).
3. **Halaman Cek Antrean Pembeli (Minggu 2)**: Tampilan posisi antrean pelanggan via link/QR.
4. **Checklist Pelengkap (Fitur Tambahan)**: Checklist bumbu untuk pesanan bungkus/pick-up.


<!-- Input Pesanan Kasir -->
<!DOCTYPE html><html lang="id"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Input Pesanan Kasir — Taichan Kating</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#E80000',
        'on-primary': '#FFFFFF',
        'primary-soft': '#FFEDEA',
        'on-primary-soft': '#930100',
        'secondary': '#DE1819',
        'on-secondary': '#FFFFFF',
        'butter-cream': '#FCD695',
        'on-butter-cream': '#271900',
        'charcoal': '#121212',
        'on-charcoal': '#FFFFFF',
        'background': '#F8FAFC',
        'on-background': '#121212',
        'surface': '#FFFFFF',
        'on-surface': '#121212',
        'surface-muted': '#F1F5F9',
        'on-surface-muted': '#475569',
        'outline': '#E2E8F0',
        'outline-strong': '#CBD5E1',
        'status-antre': '#F59E0B',
        'on-status-antre': '#121212',
        'status-antre-bg': '#FEF3C7',
        'on-status-antre-bg': '#78350F',
        'status-diproses': '#2563EB',
        'on-status-diproses': '#FFFFFF',
        'status-diproses-bg': '#DBEAFE',
        'on-status-diproses-bg': '#1E40AF',
        'status-siap': '#10B981',
        'on-status-siap': '#121212',
        'status-siap-bg': '#D1FAE5',
        'on-status-siap-bg': '#065F46',
        'status-selesai': '#64748B',
        'on-status-selesai': '#FFFFFF',
        'status-selesai-bg': '#F1F5F9',
        'on-status-selesai-bg': '#334155',
      },
      borderRadius: {
        'sm': '8px',
        'DEFAULT': '12px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '24px',
        'section': '32px',
        'page-margin': '16px',
      },
      fontFamily: {
        'display': ['"Plus Jakarta Sans"', 'sans-serif'],
        'headline': ['"Plus Jakarta Sans"', 'sans-serif'],
        'title': ['"Plus Jakarta Sans"', 'sans-serif'],
        'body': ['"Instrument Sans"', 'sans-serif'],
        'label': ['"Instrument Sans"', 'sans-serif'],
        'mono': ['"Spline Sans Mono"', 'monospace'],
      },
      fontSize: {
        'display-xl': ['56px', { lineHeight: '60px', letterSpacing: '-1.5px', fontWeight: '800' }],
        'display-xl-mobile': ['32px', { lineHeight: '36px', letterSpacing: '-0.75px', fontWeight: '800' }],
        'headline-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.4px', fontWeight: '800' }],
        'headline-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'title-sm': ['16px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '500' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '600' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '600' }],
      },
      transitionDuration: {
        'tap-feedback': '100ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'tap-feedback': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'tap-feedback': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&amp;family=Plus+Jakarta+Sans:wght@600;700;800&amp;family=Spline+Sans+Mono:wght@600&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }
    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
  </style>
</head>
<body class="bg-background text-on-background font-body antialiased">
  <div class="min-h-[884px] flex flex-col pb-20 lg:pb-0" data-stitch-vh="min-h-[884px]===min-h-screen">

    <!-- Shared Staff Top Header -->
    <header class="sticky top-0 z-30 bg-charcoal text-on-charcoal border-b border-outline-strong/20">
      <div class="max-w-7xl mx-auto px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
        <div class="flex items-center gap-gutter-md">
          <div class="w-10 h-10 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[22px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">local_fire_department</span>
          </div>
          <div>
            <div class="flex items-center gap-gutter-sm">
              <span data-design-text-token="title-sm" class="font-headline text-title-sm text-on-charcoal">Taichan Kating</span>
              <span data-component-id="badge-dot-status" class="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg">
                <span class="w-2 h-2 rounded-full bg-status-siap" aria-hidden="true"></span>
                <span data-design-text-token="label-md" class="font-label text-label-md">Buka</span>
              </span>
            </div>
            <p data-design-text-token="label-md" class="font-label text-label-md text-outline-strong">Dramaga, Bogor • 23 Nov 2026</p>
          </div>
        </div>

        <!-- Desktop Navigation (1280px) -->
        <nav aria-label="Navigasi Staf Desktop" class="hidden lg:flex items-center gap-gutter-sm">
          <a href="../kasir-pos/InputPesananKasir.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary">
            <span class="material-symbols-outlined text-[18px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">point_of_sale</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Kasir</span>
          </a>
          <a href="../antrean-karyawan/AntreanKaryawan.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">receipt_long</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Antrean</span>
          </a>
          <a href="../rekap-penjualan/RekapPenjualanHarian.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">bar_chart</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Rekap</span>
          </a>
        </nav>
      </div>
    </header>

    <!-- Toast Preview State for Queue #015 -->
    <div id="queue-toast" role="status" aria-live="polite" class="max-w-7xl w-full mx-auto px-gutter-lg pt-gutter-md">
      <div class="bg-charcoal text-on-charcoal rounded-lg p-gutter-md shadow-lg border border-outline-strong/20 flex items-center justify-between gap-gutter-md">
        <div class="flex items-center gap-gutter-md">
          <div class="w-10 h-10 rounded-full bg-status-siap-bg text-on-status-siap-bg flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[22px]" aria-hidden="true">check_circle</span>
          </div>
          <div>
            <p data-design-text-token="label-lg" class="font-headline text-label-lg text-on-charcoal">
              Pesanan tersimpan! Antrean <span class="text-butter-cream tabular-nums">#015</span>
            </p>
            <p data-design-text-token="body-md" class="font-body text-body-md text-outline-strong">
              Siap diteruskan ke panggangan dapur.
            </p>
          </div>
        </div>
        <button type="button" onclick="document.getElementById(&#39;queue-toast&#39;).classList.add(&#39;hidden&#39;)" aria-label="Tutup notifikasi" class="w-8 h-8 rounded-full flex items-center justify-center text-outline-strong hover:bg-surface/10">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
        </button>
      </div>
    </div>

    <!-- Main POS Workspace (1 col mobile, 2 col split on 1280px laptop) -->
    <main class="flex-1 max-w-7xl w-full mx-auto px-gutter-lg py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">

      <!-- Left Column: Category Filters + Menu Grid -->
      <section class="lg:col-span-7 xl:col-span-8 flex flex-col gap-gutter-lg">
        <!-- Category Filter Pills -->
        <div class="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar pb-gutter-xs" role="tablist" aria-label="Kategori Menu">
          <button data-component-id="chip-action" data-component-type="chip" data-component-variant="action" data-cat="all" type="button" onclick="filterCategory(&#39;all&#39;, this)" class="cat-pill inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary whitespace-nowrap transition-colors duration-tap-feedback">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Semua</span>
          </button>
          <button data-component-id="chip-filter-unselected" data-component-type="chip" data-component-variant="filter" aria-pressed="false" data-cat="sate" type="button" onclick="filterCategory(&#39;sate&#39;, this)" class="cat-pill inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Sate Taichan</span>
          </button>
          <button data-component-id="chip-filter-unselected" data-component-type="chip" data-component-variant="filter" aria-pressed="false" data-cat="pelengkap" type="button" onclick="filterCategory(&#39;pelengkap&#39;, this)" class="cat-pill inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Pelengkap</span>
          </button>
          <button data-component-id="chip-filter-unselected" data-component-type="chip" data-component-variant="filter" aria-pressed="false" data-cat="minuman" type="button" onclick="filterCategory(&#39;minuman&#39;, this)" class="cat-pill inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Minuman</span>
          </button>
        </div>

        <!-- 2-Column Mobile Food Menu Grid -->
        <div id="menu-grid" class="grid grid-cols-2 sm:grid-cols-3 gap-gutter-md items-stretch">

          <!-- Item 1: Sate Taichan Original -->
          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-category="sate" class="menu-card bg-surface text-on-surface rounded-lg border border-outline p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md h-full">
            <div class="flex flex-col gap-gutter-sm">
              <div class="relative rounded overflow-hidden bg-surface-muted aspect-[4/3]">
                <img src="https://lh3.googleusercontent.com/aida/ALJJyrD49kI2jamOrwRYTKU6NIygag_UHNu5y8pJoPFYqkZwXjPiDtGmRtkHfHdIZ6r7Xdcmfauex34_y9e6OJkxeobcJ8cJssykiAhFM2WZ6eQclRl3n2hN2W7YWkp2Hk2THVdloj_lnt65WplJWsJqezfRECaKK4UOY6Mf6XfxZ10d-6ZvwbnZucAawiNwdB3odgoY4bKE2e2OvCHMczTHg83ED5tAyrT73pg3Kc-YPT_qIwRxGemz9W9Y4i1nCKAISw" alt="Sate Taichan Original" class="w-full h-full object-cover">
              </div>
              <h3 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface leading-snug">Sate Taichan Original</h3>
              <span data-design-text-token="label-lg" class="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-headline text-label-lg tabular-nums">Rp 25.000</span>
            </div>
            <div class="flex items-center justify-between gap-gutter-xs pt-gutter-xs border-t border-outline">
              <button type="button" onclick="updateQty(&#39;orig&#39;, -1)" aria-label="Kurangi Sate Taichan Original" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
              </button>
              <span id="qty-orig" data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[24px] text-center">1</span>
              <button type="button" onclick="updateQty(&#39;orig&#39;, 1)" aria-label="Tambah Sate Taichan Original" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              </button>
            </div>
          </article>

          <!-- Item 2: Taichan Crispy (Viral) -->
          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-category="sate" class="menu-card bg-surface text-on-surface rounded-lg border-2 border-primary p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md h-full">
            <div class="flex flex-col gap-gutter-sm">
              <div class="relative rounded overflow-hidden bg-surface-muted aspect-[4/3]">
                <img src="https://lh3.googleusercontent.com/aida/ALJJyrBL2jTKJ_P4NKSkuXWb3vewXRxWwKgYOGUuGuLkmDUp_uDdtzWdzTGyKM08MMYtON5OoXSdJJAk9XcsPnSxqk1Qa7C3PAgyfpTkREAkPOyIEizOL-7jbk1LnOnDTzozaBFd9dG3We-V0EukIEIGxDlL3lSisXQDcj6R2lW3cNr6ssuOQUTofIaC6oca1IvoIsXmDsgObz50UfCdJWTMMXRrGiajG_cr0Xf7ATz2gtmfnZF3eblTP6RP" alt="Taichan Crispy" class="w-full h-full object-cover">
                <span data-component-id="badge-viral" data-component-type="badge" data-component-variant="status" class="absolute top-gutter-sm left-gutter-sm inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream shadow-sm">
                  <span class="material-symbols-outlined text-[14px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">local_fire_department</span>
                  <span data-design-text-token="label-md" class="font-label text-label-md">Viral</span>
                </span>
              </div>
              <h3 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface leading-snug">Taichan Crispy</h3>
              <span data-design-text-token="label-lg" class="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-headline text-label-lg tabular-nums">Rp 28.000</span>
            </div>
            <div class="flex items-center justify-between gap-gutter-xs pt-gutter-xs border-t border-outline">
              <button type="button" onclick="updateQty(&#39;crispy&#39;, -1)" aria-label="Kurangi Taichan Crispy" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
              </button>
              <span id="qty-crispy" data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[24px] text-center">1</span>
              <button type="button" onclick="updateQty(&#39;crispy&#39;, 1)" aria-label="Tambah Taichan Crispy" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              </button>
            </div>
          </article>

          <!-- Item 3: Sate Kulit -->
          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-category="sate" class="menu-card bg-surface text-on-surface rounded-lg border border-outline p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md h-full">
            <div class="flex flex-col gap-gutter-sm">
              <div class="relative rounded overflow-hidden bg-surface-muted aspect-[4/3]">
                <img src="https://lh3.googleusercontent.com/aida/ALJJyrA7UeXEh3mVhsEuLDK5Fnn80RQrCO9iJS_Spt7N0RrwxbzAXYk54nlndbEJkOkFd44GcKFRqAwQfILC1c31ZXurN2IiZYpe3aDT-Skl43mzhRcU0040erBMGXS2yR7v2ekCGzpFvqUtKddMxH-dkTSpuNOiafz3sBLIu91eUVbqwwxFX639pa0TqrgghfVr9krScuie-YfUWihX394R4yoOr6XazP652SLaR7MFgU_9taMn_Q" alt="Sate Kulit" class="w-full h-full object-cover">
              </div>
              <h3 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface leading-snug">Sate Kulit</h3>
              <span data-design-text-token="label-lg" class="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-headline text-label-lg tabular-nums">Rp 25.000</span>
            </div>
            <div class="flex items-center justify-between gap-gutter-xs pt-gutter-xs border-t border-outline">
              <button type="button" onclick="updateQty(&#39;kulit&#39;, -1)" aria-label="Kurangi Sate Kulit" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
              </button>
              <span id="qty-kulit" data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[24px] text-center">0</span>
              <button type="button" onclick="updateQty(&#39;kulit&#39;, 1)" aria-label="Tambah Sate Kulit" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              </button>
            </div>
          </article>

          <!-- Item 4: Lontong -->
          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-category="pelengkap" class="menu-card bg-surface text-on-surface rounded-lg border border-outline p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md h-full">
            <div class="flex flex-col gap-gutter-sm">
              <div class="relative rounded overflow-hidden bg-surface-muted aspect-[4/3]">
                <img src="https://lh3.googleusercontent.com/aida/ALJJyrDIxquMPJeW5aPHnHKa_VfzUAJ8H6y9hY5gWlNThIWWGZeccfalECLauRVWuoqQcQGuj_hgmfVqAm_2mmL5rLBN6YZAE5PrKgEWHz45BDWZMew5QtWg5XE24Kp5-UTtsHGW4qa_oMo7cZPRKLHzKwBSozQ8Xqm9O9PDedItIusCUy0XmtVPMxu3fVhyHQKh4mCSQC55Ic_pR2Wf6qTG18UFIWZnOIC4hUL1YNHwht81Ww" alt="Lontong" class="w-full h-full object-cover">
              </div>
              <h3 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface leading-snug">Lontong</h3>
              <span data-design-text-token="label-lg" class="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-headline text-label-lg tabular-nums">Rp 5.000</span>
            </div>
            <div class="flex items-center justify-between gap-gutter-xs pt-gutter-xs border-t border-outline">
              <button type="button" onclick="updateQty(&#39;lontong&#39;, -1)" aria-label="Kurangi Lontong" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
              </button>
              <span id="qty-lontong" data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[24px] text-center">1</span>
              <button type="button" onclick="updateQty(&#39;lontong&#39;, 1)" aria-label="Tambah Lontong" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              </button>
            </div>
          </article>

          <!-- Item 5: Es Jeruk -->
          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-category="minuman" class="menu-card bg-surface text-on-surface rounded-lg border border-outline p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md h-full">
            <div class="flex flex-col gap-gutter-sm">
              <div class="relative rounded overflow-hidden bg-surface-muted aspect-[4/3]">
                <img src="https://lh3.googleusercontent.com/aida/ALJJyrCPta2Pls-BWijQiOaG_StwqyfdgWajCqqJqABkHidMi9P_C0VSpaYdPqQris2FudUnc2YAaJpuu-Rz6IjTgOewP70WQrKOlsrKYP3gR4_9ORCiQdjUmP-H8jI8zuiLRDGnr92efl1rmsEGHuvagj7TqtVq62a036x6YqJ10Q_RT7dg_CO4EZAkyMqw0olRT_MsYXIbHKd3Ld58wHDkLBStKbpiH4f-qcDxUI_Nm90WqWI" alt="Es Jeruk" class="w-full h-full object-cover">
              </div>
              <h3 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface leading-snug">Es Jeruk</h3>
              <span data-design-text-token="label-lg" class="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-headline text-label-lg tabular-nums">Rp 8.000</span>
            </div>
            <div class="flex items-center justify-between gap-gutter-xs pt-gutter-xs border-t border-outline">
              <button type="button" onclick="updateQty(&#39;jeruk&#39;, -1)" aria-label="Kurangi Es Jeruk" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
              </button>
              <span id="qty-jeruk" data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[24px] text-center">0</span>
              <button type="button" onclick="updateQty(&#39;jeruk&#39;, 1)" aria-label="Tambah Es Jeruk" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              </button>
            </div>
          </article>

        </div>
      </section>

      <!-- Right Column / Bottom Sticky Order Summary Sheet -->
      <aside class="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
        <div class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-lg flex flex-col gap-gutter-md">
          <div class="flex items-center justify-between">
            <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface">Ringkasan Pesanan</h2>
            <span data-design-text-token="label-md" class="font-label text-label-md px-gutter-sm py-0.5 rounded-full bg-primary-soft text-on-primary-soft tabular-nums" id="item-count-badge">3 item</span>
          </div>

          <!-- Order Type Segmented Switcher -->
          <div data-component-id="tabs-horizontal" data-component-type="tabs" data-component-variant="horizontal" role="tablist" aria-label="Jenis Pesanan" class="grid grid-cols-3 gap-gutter-xs p-gutter-xs bg-surface-muted rounded border border-outline">
            <button role="tab" aria-selected="true" type="button" onclick="selectOrderType(this)" class="order-type-btn px-gutter-xs py-gutter-sm rounded-sm bg-butter-cream text-on-butter-cream shadow-sm transition-colors duration-tap-feedback text-center">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Makan di Tempat</span>
            </button>
            <button role="tab" aria-selected="false" type="button" onclick="selectOrderType(this)" class="order-type-btn px-gutter-xs py-gutter-sm rounded-sm text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback text-center">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Bungkus</span>
            </button>
            <button role="tab" aria-selected="false" type="button" onclick="selectOrderType(this)" class="order-type-btn px-gutter-xs py-gutter-sm rounded-sm text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback text-center">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Pick-up Gojek</span>
            </button>
          </div>

          <!-- Optional Customer Name Input -->
          <div>
            <label for="customer-name" class="sr-only">Nama Pemesan / Driver</label>
            <div class="relative">
              <span class="material-symbols-outlined text-[18px] text-on-surface-muted absolute left-gutter-md top-1/2 -translate-y-1/2" aria-hidden="true">person</span>
              <input id="customer-name" type="text" placeholder="Nama Pemesan / Driver (Opsional)" class="w-full pl-10 pr-gutter-md py-gutter-sm rounded border border-outline bg-background text-on-surface font-body text-body-md placeholder:text-on-surface-muted focus:border-primary focus:ring-1 focus:ring-primary">
            </div>
          </div>

          <!-- Compact Itemized Summary -->
          <div id="cart-items" class="flex flex-col gap-gutter-xs py-gutter-sm border-y border-outline">
            <div class="flex items-center justify-between text-body-md font-body">
              <span class="text-on-surface">1x Taichan Crispy</span>
              <span class="text-on-surface font-headline tabular-nums">Rp 28.000</span>
            </div>
            <div class="flex items-center justify-between text-body-md font-body">
              <span class="text-on-surface">1x Sate Taichan Original</span>
              <span class="text-on-surface font-headline tabular-nums">Rp 25.000</span>
            </div>
            <div class="flex items-center justify-between text-body-md font-body">
              <span class="text-on-surface">1x Lontong</span>
              <span class="text-on-surface font-headline tabular-nums">Rp 5.000</span>
            </div>
          </div>

          <!-- Live Subtotal -->
          <div class="flex items-center justify-between">
            <span data-design-text-token="body-lg" class="font-body text-body-lg text-on-surface-muted">Total</span>
            <span id="cart-total" data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">Rp 58.000</span>
          </div>

          <!-- Primary CTA -->
          <button data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" onclick="saveOrder()" class="w-full inline-flex items-center justify-center gap-gutter-sm min-h-[52px] px-gutter-lg py-gutter-md rounded bg-primary text-on-primary shadow-sm transition-colors duration-tap-feedback hover:bg-secondary active:scale-[0.98]">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">confirmation_number</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Simpan Pesanan &amp; Ambil Antrean</span>
          </button>
        </div>
      </aside>
    </main>

    <!-- Shared Staff Sticky Bottom Navigation (Mobile 390px) -->
    <nav aria-label="Navigasi Staf" class="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-outline shadow-lg">
      <div class="grid grid-cols-3 h-16">
        <a href="../kasir-pos/InputPesananKasir.html" class="flex flex-col items-center justify-center gap-1 text-primary">
          <span class="material-symbols-outlined text-[22px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">point_of_sale</span>
          <span data-design-text-token="label-md" class="font-headline text-label-md">Kasir</span>
        </a>
        <a href="../antrean-karyawan/AntreanKaryawan.html" class="flex flex-col items-center justify-center gap-1 text-on-surface-muted hover:text-on-surface">
          <span class="material-symbols-outlined text-[22px]" aria-hidden="true">receipt_long</span>
          <span data-design-text-token="label-md" class="font-headline text-label-md">Antrean</span>
        </a>
        <a href="../rekap-penjualan/RekapPenjualanHarian.html" class="flex flex-col items-center justify-center gap-1 text-on-surface-muted hover:text-on-surface">
          <span class="material-symbols-outlined text-[22px]" aria-hidden="true">bar_chart</span>
          <span data-design-text-token="label-md" class="font-headline text-label-md">Rekap</span>
        </a>
      </div>
    </nav>

  </div>

  <script>
    const menuData = {
      orig: { name: 'Sate Taichan Original', price: 25000, qty: 1 },
      crispy: { name: 'Taichan Crispy', price: 28000, qty: 1 },
      kulit: { name: 'Sate Kulit', price: 25000, qty: 0 },
      lontong: { name: 'Lontong', price: 5000, qty: 1 },
      jeruk: { name: 'Es Jeruk', price: 8000, qty: 0 }
    };

    function formatRp(num) {
      return 'Rp ' + num.toLocaleString('id-ID');
    }

    function updateQty(key, delta) {
      menuData[key].qty = Math.max(0, menuData[key].qty + delta);
      document.getElementById('qty-' + key).textContent = menuData[key].qty;
      renderCart();
    }

    function renderCart() {
      const container = document.getElementById('cart-items');
      let total = 0;
      let count = 0;
      let html = '';
      for (const key in menuData) {
        const item = menuData[key];
        if (item.qty > 0) {
          const sub = item.qty * item.price;
          total += sub;
          count += item.qty;
          html += `<div class="flex items-center justify-between text-body-md font-body"><span class="text-on-surface">${item.qty}x ${item.name}</span><span class="text-on-surface font-headline tabular-nums">${formatRp(sub)}</span></div>`;
        }
      }
      if (!html) {
        html = '<p class="text-body-md text-on-surface-muted">Belum ada menu dipilih.</p>';
      }
      container.innerHTML = html;
      document.getElementById('cart-total').textContent = formatRp(total);
      document.getElementById('item-count-badge').textContent = count + ' item';
    }

    function filterCategory(cat, btn) {
      document.querySelectorAll('.cat-pill').forEach(el => {
        el.className = 'cat-pill inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted';
        el.setAttribute('aria-pressed', 'false');
      });
      btn.className = 'cat-pill inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary whitespace-nowrap transition-colors duration-tap-feedback';
      btn.setAttribute('aria-pressed', 'true');

      document.querySelectorAll('.menu-card').forEach(card => {
        if (cat === 'all' || card.dataset.category === cat) {
          card.classList.remove('hidden');
        } else {
          card.classList.add('hidden');
        }
      });
    }

    function selectOrderType(btn) {
      document.querySelectorAll('.order-type-btn').forEach(el => {
        el.className = 'order-type-btn px-gutter-xs py-gutter-sm rounded-sm text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback text-center';
        el.setAttribute('aria-selected', 'false');
      });
      btn.className = 'order-type-btn px-gutter-xs py-gutter-sm rounded-sm bg-butter-cream text-on-butter-cream shadow-sm transition-colors duration-tap-feedback text-center';
      btn.setAttribute('aria-selected', 'true');
    }

    function saveOrder() {
      const toast = document.getElementById('queue-toast');
      toast.classList.remove('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  </script>


</body></html>

<!-- Antrean Karyawan -->
<!DOCTYPE html><html lang="id"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Antrean Karyawan — Taichan Kating</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#E80000',
        'on-primary': '#FFFFFF',
        'primary-soft': '#FFEDEA',
        'on-primary-soft': '#930100',
        'secondary': '#DE1819',
        'on-secondary': '#FFFFFF',
        'butter-cream': '#FCD695',
        'on-butter-cream': '#271900',
        'charcoal': '#121212',
        'on-charcoal': '#FFFFFF',
        'background': '#F8FAFC',
        'on-background': '#121212',
        'surface': '#FFFFFF',
        'on-surface': '#121212',
        'surface-muted': '#F1F5F9',
        'on-surface-muted': '#475569',
        'outline': '#E2E8F0',
        'outline-strong': '#CBD5E1',
        'status-antre': '#F59E0B',
        'on-status-antre': '#121212',
        'status-antre-bg': '#FEF3C7',
        'on-status-antre-bg': '#78350F',
        'status-diproses': '#2563EB',
        'on-status-diproses': '#FFFFFF',
        'status-diproses-bg': '#DBEAFE',
        'on-status-diproses-bg': '#1E40AF',
        'status-siap': '#10B981',
        'on-status-siap': '#121212',
        'status-siap-bg': '#D1FAE5',
        'on-status-siap-bg': '#065F46',
        'status-selesai': '#64748B',
        'on-status-selesai': '#FFFFFF',
        'status-selesai-bg': '#F1F5F9',
        'on-status-selesai-bg': '#334155',
      },
      borderRadius: {
        'sm': '8px',
        'DEFAULT': '12px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '24px',
        'section': '32px',
        'page-margin': '16px',
      },
      fontFamily: {
        'display': ['"Plus Jakarta Sans"', 'sans-serif'],
        'headline': ['"Plus Jakarta Sans"', 'sans-serif'],
        'title': ['"Plus Jakarta Sans"', 'sans-serif'],
        'body': ['"Instrument Sans"', 'sans-serif'],
        'label': ['"Instrument Sans"', 'sans-serif'],
        'mono': ['"Spline Sans Mono"', 'monospace'],
      },
      fontSize: {
        'display-xl': ['56px', { lineHeight: '60px', letterSpacing: '-1.5px', fontWeight: '800' }],
        'display-xl-mobile': ['32px', { lineHeight: '36px', letterSpacing: '-0.75px', fontWeight: '800' }],
        'headline-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.4px', fontWeight: '800' }],
        'headline-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'title-sm': ['16px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '500' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '600' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '600' }],
      },
      transitionDuration: {
        'tap-feedback': '100ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'tap-feedback': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'tap-feedback': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&amp;family=Plus+Jakarta+Sans:wght@600;700;800&amp;family=Spline+Sans+Mono:wght@600&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }
    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
  </style>
</head>
<body class="bg-background text-on-background font-body antialiased">
  <div class="min-h-[884px] flex flex-col pb-20 lg:pb-0" data-stitch-vh="min-h-[884px]===min-h-screen">

    <!-- Shared Staff Top Header -->
    <header class="sticky top-0 z-30 bg-charcoal text-on-charcoal border-b border-outline-strong/20">
      <div class="max-w-7xl mx-auto px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
        <div class="flex items-center gap-gutter-md">
          <div class="w-10 h-10 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[22px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">local_fire_department</span>
          </div>
          <div>
            <div class="flex items-center gap-gutter-sm">
              <span data-design-text-token="title-sm" class="font-headline text-title-sm text-on-charcoal">Taichan Kating</span>
              <span data-component-id="badge-dot-status" class="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg">
                <span class="w-2 h-2 rounded-full bg-status-siap" aria-hidden="true"></span>
                <span data-design-text-token="label-md" class="font-label text-label-md">Buka</span>
              </span>
            </div>
            <p data-design-text-token="label-md" class="font-label text-label-md text-outline-strong">Dramaga, Bogor • 23 Nov 2026</p>
          </div>
        </div>

        <!-- Desktop Navigation (1280px) -->
        <nav aria-label="Navigasi Staf Desktop" class="hidden lg:flex items-center gap-gutter-sm">
          <a href="../kasir-pos/InputPesananKasir.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">point_of_sale</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Kasir</span>
          </a>
          <a href="../antrean-karyawan/AntreanKaryawan.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary">
            <span class="material-symbols-outlined text-[18px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">receipt_long</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Antrean</span>
          </a>
          <a href="../rekap-penjualan/RekapPenjualanHarian.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">bar_chart</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Rekap</span>
          </a>
        </nav>
      </div>
    </header>

    <!-- Main Kitchen Board -->
    <main class="flex-1 max-w-7xl w-full mx-auto px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">

      <!-- Top Summary + Status Filter Tabs -->
      <section class="flex flex-col gap-gutter-md">
        <div class="flex items-center justify-between gap-gutter-md">
          <div>
            <h1 data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface">Antrean Dapur</h1>
            <p data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted">Diurutkan berdasarkan waktu masuk pesanan</p>
          </div>
          <span class="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-status-diproses-bg text-on-status-diproses-bg tabular-nums">
            <span class="w-2 h-2 rounded-full bg-status-diproses" aria-hidden="true"></span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">6 Aktif</span>
          </span>
        </div>

        <div class="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar pb-gutter-xs" role="tablist" aria-label="Filter Status Antrean">
          <button data-component-id="chip-action" data-component-type="chip" data-component-variant="action" type="button" onclick="filterStatus(&#39;all&#39;, this)" class="status-tab inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary whitespace-nowrap transition-colors duration-tap-feedback">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Semua</span>
          </button>
          <button type="button" onclick="filterStatus(&#39;antre&#39;, this)" class="status-tab inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted tabular-nums">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Antre (3)</span>
          </button>
          <button type="button" onclick="filterStatus(&#39;diproses&#39;, this)" class="status-tab inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted tabular-nums">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Diproses (2)</span>
          </button>
          <button type="button" onclick="filterStatus(&#39;siap&#39;, this)" class="status-tab inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted tabular-nums">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Siap (1)</span>
          </button>
          <button type="button" onclick="filterStatus(&#39;selesai&#39;, this)" class="status-tab inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Selesai</span>
          </button>
        </div>
      </section>

      <!-- Queue Cards Stack (1 col mobile, 2 col split on 1280px laptop) -->
      <section class="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-start">

        <!-- Card #014 (Highlight) -->
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-status="diproses" class="queue-card bg-surface text-on-surface rounded-lg border-2 border-status-diproses p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <!-- Card Header -->
          <header class="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div class="flex items-center gap-gutter-sm">
              <span data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">#014</span>
              <span class="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg">
                <span data-design-text-token="label-md" class="font-label text-label-md">WhatsApp</span>
              </span>
              <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream">
                <span data-design-text-token="label-md" class="font-label text-label-md">Bungkus</span>
              </span>
            </div>
            <span class="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg">
              <span class="material-symbols-outlined text-[14px]" aria-hidden="true">verified</span>
              <span data-design-text-token="label-md" class="font-label text-label-md">Lunas - QRIS</span>
            </span>
          </header>

          <!-- Customer & Items -->
          <div class="flex flex-col gap-gutter-xs">
            <p data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Pemesan: Raka</p>
            <p data-design-text-token="body-lg" class="font-body text-body-lg text-on-surface">2x Taichan Crispy, 1x Lontong, 1x Es Jeruk</p>
          </div>

          <!-- Highlighted Takeaway Condiment Checklist Box -->
          <div class="bg-background rounded border border-outline p-gutter-md flex flex-col gap-gutter-sm">
            <div class="flex items-center justify-between">
              <span data-design-text-token="label-lg" class="font-headline text-label-lg text-on-surface">Checklist Bumbu Bungkus</span>
              <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Wajib cek sebelum ikat</span>
            </div>
            <div class="grid grid-cols-2 gap-gutter-sm">
              <label class="flex items-center gap-gutter-sm cursor-pointer">
                <input type="checkbox" checked class="w-5 h-5 rounded-sm text-primary border-outline-strong focus:ring-primary">
                <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Sambal Taichan</span>
              </label>
              <label class="flex items-center gap-gutter-sm cursor-pointer">
                <input type="checkbox" checked class="w-5 h-5 rounded-sm text-primary border-outline-strong focus:ring-primary">
                <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Jeruk Nipis</span>
              </label>
              <label class="flex items-center gap-gutter-sm cursor-pointer">
                <input type="checkbox" class="w-5 h-5 rounded-sm text-primary border-outline-strong focus:ring-primary">
                <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Bumbu Asin</span>
              </label>
              <label class="flex items-center gap-gutter-sm cursor-pointer">
                <input type="checkbox" class="w-5 h-5 rounded-sm text-primary border-outline-strong focus:ring-primary">
                <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Bawang Goreng</span>
              </label>
            </div>
          </div>

          <!-- Step-by-step Status Progress Buttons -->
          <footer class="grid grid-cols-4 gap-gutter-xs pt-gutter-xs">
            <button type="button" onclick="setCardStatus(this, &#39;antre&#39;)" class="step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Antre</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;diproses&#39;)" class="step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-status-diproses text-on-status-diproses shadow-sm transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Diproses</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;siap&#39;)" class="step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Siap</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;selesai&#39;)" class="step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Selesai</span>
            </button>
          </footer>
        </article>

        <!-- Card #015 -->
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-status="antre" class="queue-card bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header class="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div class="flex items-center gap-gutter-sm">
              <span data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">#015</span>
              <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-surface-muted text-on-surface">
                <span data-design-text-token="label-md" class="font-label text-label-md">Kasir</span>
              </span>
              <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-surface-muted text-on-surface-muted">
                <span data-design-text-token="label-md" class="font-label text-label-md">Makan di Tempat</span>
              </span>
            </div>
            <span id="pay-badge-015" class="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-status-antre-bg text-on-status-antre-bg">
              <span data-design-text-token="label-md" class="font-label text-label-md">Belum Bayar</span>
            </span>
          </header>

          <div class="flex flex-col gap-gutter-xs">
            <p data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Pemesan: Meja 2 (Budi)</p>
            <p data-design-text-token="body-lg" class="font-body text-body-lg text-on-surface">1x Taichan Crispy, 1x Sate Taichan Original, 1x Lontong</p>
          </div>

          <div class="flex items-center justify-between gap-gutter-sm bg-status-antre-bg/40 rounded p-gutter-sm border border-status-antre/30">
            <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Tagihan: <strong class="font-headline tabular-nums">Rp 58.000</strong></span>
            <button id="btn-lunas-015" data-component-id="button-with-icon" data-component-type="button" data-component-variant="with-icon" type="button" onclick="markPaid015()" class="inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md py-gutter-xs rounded bg-status-siap-bg text-on-status-siap-bg border border-status-siap hover:bg-status-siap hover:text-on-status-siap transition-colors duration-tap-feedback">
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">payments</span>
              <span data-design-text-token="label-md" class="font-headline text-label-md">Tandai Lunas</span>
            </button>
          </div>

          <footer class="grid grid-cols-4 gap-gutter-xs pt-gutter-xs">
            <button type="button" onclick="setCardStatus(this, &#39;antre&#39;)" class="step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-status-antre text-on-status-antre shadow-sm transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Antre</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;diproses&#39;)" class="step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Diproses</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;siap&#39;)" class="step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Siap</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;selesai&#39;)" class="step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Selesai</span>
            </button>
          </footer>
        </article>

        <!-- Card #013 (Siap) -->
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-status="siap" class="queue-card bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header class="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div class="flex items-center gap-gutter-sm">
              <span data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">#013</span>
              <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-surface-muted text-on-surface">
                <span data-design-text-token="label-md" class="font-label text-label-md">Kasir</span>
              </span>
              <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream">
                <span data-design-text-token="label-md" class="font-label text-label-md">Pick-up Gojek</span>
              </span>
            </div>
            <span class="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg">
              <span data-design-text-token="label-md" class="font-label text-label-md">Lunas - Tunai</span>
            </span>
          </header>

          <div class="flex flex-col gap-gutter-xs">
            <p data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Driver: Pak Hendra</p>
            <p data-design-text-token="body-lg" class="font-body text-body-lg text-on-surface">2x Sate Kulit, 1x Lontong</p>
          </div>

          <footer class="grid grid-cols-4 gap-gutter-xs pt-gutter-xs">
            <button type="button" onclick="setCardStatus(this, &#39;antre&#39;)" class="step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Antre</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;diproses&#39;)" class="step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Diproses</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;siap&#39;)" class="step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-status-siap text-on-status-siap shadow-sm transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Siap</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;selesai&#39;)" class="step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Selesai</span>
            </button>
          </footer>
        </article>

      </section>
    </main>

    <!-- Shared Staff Sticky Bottom Navigation (Mobile 390px) -->
    <nav aria-label="Navigasi Staf" class="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-outline shadow-lg">
      <div class="grid grid-cols-3 h-16">
        <a href="../kasir-pos/InputPesananKasir.html" class="flex flex-col items-center justify-center gap-1 text-on-surface-muted hover:text-on-surface">
          <span class="material-symbols-outlined text-[22px]" aria-hidden="true">point_of_sale</span>
          <span data-design-text-token="label-md" class="font-headline text-label-md">Kasir</span>
        </a>
        <a href="../antrean-karyawan/AntreanKaryawan.html" class="flex flex-col items-center justify-center gap-1 text-primary">
          <span class="material-symbols-outlined text-[22px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">receipt_long</span>
          <span data-design-text-token="label-md" class="font-headline text-label-md">Antrean</span>
        </a>
        <a href="../rekap-penjualan/RekapPenjualanHarian.html" class="flex flex-col items-center justify-center gap-1 text-on-surface-muted hover:text-on-surface">
          <span class="material-symbols-outlined text-[22px]" aria-hidden="true">bar_chart</span>
          <span data-design-text-token="label-md" class="font-headline text-label-md">Rekap</span>
        </a>
      </div>
    </nav>

  </div>

  <script>
    function filterStatus(status, btn) {
      document.querySelectorAll('.status-tab').forEach(el => {
        el.className = 'status-tab inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted';
      });
      btn.className = 'status-tab inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary whitespace-nowrap transition-colors duration-tap-feedback';

      document.querySelectorAll('.queue-card').forEach(card => {
        if (status === 'all' || card.dataset.status === status) {
          card.classList.remove('hidden');
        } else {
          card.classList.add('hidden');
        }
      });
    }

    function setCardStatus(btn, status) {
      const footer = btn.parentElement;
      const card = btn.closest('.queue-card');
      card.dataset.status = status;

      footer.querySelectorAll('.step-btn').forEach(el => {
        el.className = 'step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback';
      });

      const activeClasses = {
        antre: 'bg-status-antre text-on-status-antre',
        diproses: 'bg-status-diproses text-on-status-diproses',
        siap: 'bg-status-siap text-on-status-siap',
        selesai: 'bg-status-selesai text-on-status-selesai'
      };
      btn.className = 'step-btn min-h-[40px] px-gutter-xs py-gutter-sm rounded-sm shadow-sm transition-colors duration-tap-feedback ' + activeClasses[status];
    }

    function markPaid015() {
      const badge = document.getElementById('pay-badge-015');
      badge.className = 'inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg';
      badge.innerHTML = '<span data-design-text-token="label-md" class="font-label text-label-md">Lunas - Tunai</span>';
      const btn = document.getElementById('btn-lunas-015');
      btn.textContent = 'Sudah Lunas';
      btn.disabled = true;
      btn.classList.add('opacity-70', 'cursor-default');
    }
  </script>


</body></html>

<!-- Posisi Antrean Pembeli -->
<!DOCTYPE html><html lang="id"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Posisi Antrean Pembeli — Taichan Kating</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#E80000',
        'on-primary': '#FFFFFF',
        'primary-soft': '#FFEDEA',
        'on-primary-soft': '#930100',
        'secondary': '#DE1819',
        'on-secondary': '#FFFFFF',
        'butter-cream': '#FCD695',
        'on-butter-cream': '#271900',
        'charcoal': '#121212',
        'on-charcoal': '#FFFFFF',
        'background': '#F8FAFC',
        'on-background': '#121212',
        'surface': '#FFFFFF',
        'on-surface': '#121212',
        'surface-muted': '#F1F5F9',
        'on-surface-muted': '#475569',
        'outline': '#E2E8F0',
        'outline-strong': '#CBD5E1',
        'status-antre': '#F59E0B',
        'on-status-antre': '#121212',
        'status-antre-bg': '#FEF3C7',
        'on-status-antre-bg': '#78350F',
        'status-diproses': '#2563EB',
        'on-status-diproses': '#FFFFFF',
        'status-diproses-bg': '#DBEAFE',
        'on-status-diproses-bg': '#1E40AF',
        'status-siap': '#10B981',
        'on-status-siap': '#121212',
        'status-siap-bg': '#D1FAE5',
        'on-status-siap-bg': '#065F46',
        'status-selesai': '#64748B',
        'on-status-selesai': '#FFFFFF',
        'status-selesai-bg': '#F1F5F9',
        'on-status-selesai-bg': '#334155',
      },
      borderRadius: {
        'sm': '8px',
        'DEFAULT': '12px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '24px',
        'section': '32px',
        'page-margin': '16px',
      },
      fontFamily: {
        'display': ['"Plus Jakarta Sans"', 'sans-serif'],
        'headline': ['"Plus Jakarta Sans"', 'sans-serif'],
        'title': ['"Plus Jakarta Sans"', 'sans-serif'],
        'body': ['"Instrument Sans"', 'sans-serif'],
        'label': ['"Instrument Sans"', 'sans-serif'],
        'mono': ['"Spline Sans Mono"', 'monospace'],
      },
      fontSize: {
        'display-xl': ['56px', { lineHeight: '60px', letterSpacing: '-1.5px', fontWeight: '800' }],
        'display-xl-mobile': ['32px', { lineHeight: '36px', letterSpacing: '-0.75px', fontWeight: '800' }],
        'headline-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.4px', fontWeight: '800' }],
        'headline-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'title-sm': ['16px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '500' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '600' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '600' }],
      },
      transitionDuration: {
        'tap-feedback': '100ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'tap-feedback': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'tap-feedback': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&amp;family=Plus+Jakarta+Sans:wght@600;700;800&amp;family=Spline+Sans+Mono:wght@600&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }
  </style>
</head>
<body class="bg-background text-on-background font-body antialiased">
  <div class="min-h-[884px] flex flex-col" data-stitch-vh="min-h-[884px]===min-h-screen">

    <!-- Compact Standalone Public Header -->
    <header class="bg-charcoal text-on-charcoal border-b border-outline-strong/20">
      <div class="max-w-5xl mx-auto px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
        <div class="flex items-center gap-gutter-sm">
          <div class="w-9 h-9 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[20px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">local_fire_department</span>
          </div>
          <span data-design-text-token="title-sm" class="font-headline text-title-sm text-on-charcoal">Taichan Kating • Dramaga</span>
        </div>
        <span class="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg">
          <span class="w-2 h-2 rounded-full bg-status-siap" aria-hidden="true"></span>
          <span data-design-text-token="label-md" class="font-label text-label-md">Live</span>
        </span>
      </div>
    </header>

    <!-- Main Public Tracker Content (1 col mobile, 2 col split on 1280px laptop) -->
    <main class="flex-1 max-w-5xl w-full mx-auto px-gutter-lg py-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">

      <!-- Hero Queue Card -->
      <section data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="lg:col-span-7 bg-surface text-on-surface rounded-lg border border-outline p-gutter-xl shadow-sm flex flex-col items-center text-center gap-gutter-lg">
        <div class="flex flex-col items-center gap-gutter-xs">
          <span data-design-text-token="label-lg" class="font-headline text-label-lg text-on-surface-muted">Nomor Antrean Anda</span>
          <h1 data-component-id="typography-display" data-component-type="typography" data-component-variant="display" data-design-text-token="display-xl" class="font-display text-display-xl-mobile sm:text-display-xl text-primary tabular-nums">#014</h1>
        </div>

        <!-- Live Position Pill -->
        <div class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-status-antre-bg text-on-status-antre-bg">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">hourglass_top</span>
          <span data-design-text-token="label-lg" class="font-headline text-label-lg">3 antrean lagi di depan Anda</span>
        </div>

        <!-- Visual 4-Step Progress Tracker -->
        <div class="w-full pt-gutter-md border-t border-outline">
          <div class="grid grid-cols-4 gap-gutter-xs items-start">
            <!-- Step 1: Antre (Done) -->
            <div class="flex flex-col items-center gap-gutter-sm">
              <div class="w-10 h-10 rounded-full bg-status-siap-bg text-on-status-siap-bg flex items-center justify-center">
                <span class="material-symbols-outlined text-[20px]" aria-hidden="true">check</span>
              </div>
              <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface">Antre</span>
            </div>

            <!-- Step 2: Sedang Dibakar (Active Glowing State) -->
            <div class="flex flex-col items-center gap-gutter-sm">
              <div class="w-10 h-10 rounded-full bg-status-diproses text-on-status-diproses ring-4 ring-status-diproses-bg flex items-center justify-center shadow-sm">
                <span class="material-symbols-outlined text-[20px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">outdoor_grill</span>
              </div>
              <span data-design-text-token="label-md" class="font-headline text-label-md text-status-diproses">Sedang Dibakar</span>
            </div>

            <!-- Step 3: Siap Diambil -->
            <div class="flex flex-col items-center gap-gutter-sm">
              <div class="w-10 h-10 rounded-full bg-surface-muted text-on-surface-muted border border-outline flex items-center justify-center">
                <span class="material-symbols-outlined text-[20px]" aria-hidden="true">takeout_dining</span>
              </div>
              <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Siap Diambil</span>
            </div>

            <!-- Step 4: Selesai -->
            <div class="flex flex-col items-center gap-gutter-sm">
              <div class="w-10 h-10 rounded-full bg-surface-muted text-on-surface-muted border border-outline flex items-center justify-center">
                <span class="material-symbols-outlined text-[20px]" aria-hidden="true">task_alt</span>
              </div>
              <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Selesai</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Order Detail Card -->
      <section data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="lg:col-span-5 bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header class="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-outline">
          <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface">Detail Pesanan</h2>
          <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream">
            <span data-design-text-token="label-md" class="font-label text-label-md">Bungkus</span>
          </span>
        </header>

        <div class="flex flex-col gap-gutter-sm">
          <div class="flex items-center justify-between text-body-md font-body">
            <span class="text-on-surface">2x Taichan Crispy</span>
            <span class="font-headline text-on-surface tabular-nums">Rp 56.000</span>
          </div>
          <div class="flex items-center justify-between text-body-md font-body">
            <span class="text-on-surface">1x Lontong</span>
            <span class="font-headline text-on-surface tabular-nums">Rp 5.000</span>
          </div>
          <div class="flex items-center justify-between text-body-md font-body">
            <span class="text-on-surface">1x Es Jeruk</span>
            <span class="font-headline text-on-surface tabular-nums">Rp 8.000</span>
          </div>
        </div>

        <div class="pt-gutter-md border-t border-outline flex items-center justify-between">
          <span data-design-text-token="body-lg" class="font-body text-body-lg text-on-surface-muted">Total Pembayaran</span>
          <span data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">Rp 69.000</span>
        </div>

        <!-- Payment Status + Secondary Unpaid Preview State -->
        <div class="flex flex-col gap-gutter-sm pt-gutter-xs">
          <div id="tracker-payment-status" class="flex items-center justify-between gap-gutter-sm">
            <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted">Status Bayar</span>
            <span class="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full bg-status-siap-bg text-on-status-siap-bg">
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">verified</span>
              <span data-design-text-token="label-lg" class="font-headline text-label-lg">Lunas - QRIS</span>
            </span>
          </div>

          <button data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" class="w-full inline-flex items-center justify-center gap-gutter-sm min-h-[44px] px-gutter-lg py-gutter-sm rounded bg-surface text-on-surface border border-outline-strong hover:bg-surface-muted transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">qr_code_2</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Bayar Sekarang (Jika Belum Lunas)</span>
          </button>
        </div>
      </section>

    </main>

    <!-- Subtle Footer Note -->
    <footer class="max-w-5xl w-full mx-auto px-gutter-lg pb-gutter-xl text-center">
      <p data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted text-pretty">
        Halaman diperbarui otomatis. Tunjukkan nomor ini saat pesanan siap.
      </p>
    </footer>

  </div>


</body></html>

<!-- Rekap Penjualan Harian -->
<!DOCTYPE html><html lang="id"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Rekap Penjualan Harian — Taichan Kating</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#E80000',
        'on-primary': '#FFFFFF',
        'primary-soft': '#FFEDEA',
        'on-primary-soft': '#930100',
        'secondary': '#DE1819',
        'on-secondary': '#FFFFFF',
        'butter-cream': '#FCD695',
        'on-butter-cream': '#271900',
        'charcoal': '#121212',
        'on-charcoal': '#FFFFFF',
        'background': '#F8FAFC',
        'on-background': '#121212',
        'surface': '#FFFFFF',
        'on-surface': '#121212',
        'surface-muted': '#F1F5F9',
        'on-surface-muted': '#475569',
        'outline': '#E2E8F0',
        'outline-strong': '#CBD5E1',
        'status-antre': '#F59E0B',
        'on-status-antre': '#121212',
        'status-antre-bg': '#FEF3C7',
        'on-status-antre-bg': '#78350F',
        'status-diproses': '#2563EB',
        'on-status-diproses': '#FFFFFF',
        'status-diproses-bg': '#DBEAFE',
        'on-status-diproses-bg': '#1E40AF',
        'status-siap': '#10B981',
        'on-status-siap': '#121212',
        'status-siap-bg': '#D1FAE5',
        'on-status-siap-bg': '#065F46',
        'status-selesai': '#64748B',
        'on-status-selesai': '#FFFFFF',
        'status-selesai-bg': '#F1F5F9',
        'on-status-selesai-bg': '#334155',
      },
      borderRadius: {
        'sm': '8px',
        'DEFAULT': '12px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '24px',
        'section': '32px',
        'page-margin': '16px',
      },
      fontFamily: {
        'display': ['"Plus Jakarta Sans"', 'sans-serif'],
        'headline': ['"Plus Jakarta Sans"', 'sans-serif'],
        'title': ['"Plus Jakarta Sans"', 'sans-serif'],
        'body': ['"Instrument Sans"', 'sans-serif'],
        'label': ['"Instrument Sans"', 'sans-serif'],
        'mono': ['"Spline Sans Mono"', 'monospace'],
      },
      fontSize: {
        'display-xl': ['56px', { lineHeight: '60px', letterSpacing: '-1.5px', fontWeight: '800' }],
        'display-xl-mobile': ['32px', { lineHeight: '36px', letterSpacing: '-0.75px', fontWeight: '800' }],
        'headline-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.4px', fontWeight: '800' }],
        'headline-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'title-sm': ['16px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '500' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '600' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '600' }],
      },
      transitionDuration: {
        'tap-feedback': '100ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'tap-feedback': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'tap-feedback': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&amp;family=Plus+Jakarta+Sans:wght@600;700;800&amp;family=Spline+Sans+Mono:wght@600&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }
  </style>
</head>
<body class="bg-background text-on-background font-body antialiased">
  <div class="min-h-[884px] flex flex-col pb-20 lg:pb-0" data-stitch-vh="min-h-[884px]===min-h-screen">

    <!-- Shared Staff Top Header -->
    <header class="sticky top-0 z-30 bg-charcoal text-on-charcoal border-b border-outline-strong/20">
      <div class="max-w-7xl mx-auto px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
        <div class="flex items-center gap-gutter-md">
          <div class="w-10 h-10 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[22px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">local_fire_department</span>
          </div>
          <div>
            <div class="flex items-center gap-gutter-sm">
              <span data-design-text-token="title-sm" class="font-headline text-title-sm text-on-charcoal">Taichan Kating</span>
              <span data-component-id="badge-dot-status" class="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg">
                <span class="w-2 h-2 rounded-full bg-status-siap" aria-hidden="true"></span>
                <span data-design-text-token="label-md" class="font-label text-label-md">Buka</span>
              </span>
            </div>
            <p data-design-text-token="label-md" class="font-label text-label-md text-outline-strong">Dramaga, Bogor • 23 Nov 2026</p>
          </div>
        </div>

        <!-- Desktop Navigation (1280px) -->
        <nav aria-label="Navigasi Staf Desktop" class="hidden lg:flex items-center gap-gutter-sm">
          <a href="../kasir-pos/InputPesananKasir.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">point_of_sale</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Kasir</span>
          </a>
          <a href="../antrean-karyawan/AntreanKaryawan.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">receipt_long</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Antrean</span>
          </a>
          <a href="../rekap-penjualan/RekapPenjualanHarian.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary">
            <span class="material-symbols-outlined text-[18px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">bar_chart</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Rekap</span>
          </a>
        </nav>
      </div>
    </header>

    <!-- Main Recap Content (1 col mobile, 2 col split on 1280px laptop) -->
    <main class="flex-1 max-w-7xl w-full mx-auto px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">

      <!-- Top Bar with Title & Date Picker Pill -->
      <section class="flex flex-wrap items-center justify-between gap-gutter-md">
        <h1 data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface">Rekap Penjualan</h1>
        <button data-component-id="chip-with-icon" data-component-type="chip" data-component-variant="with-icon" type="button" class="inline-flex items-center gap-gutter-sm min-h-[40px] px-gutter-md py-gutter-xs rounded-full bg-surface text-on-surface border border-outline shadow-sm hover:bg-surface-muted transition-colors duration-tap-feedback">
          <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">calendar_today</span>
          <span data-design-text-token="label-md" class="font-headline text-label-md">Hari Ini, 23 Nov 2026</span>
          <span class="material-symbols-outlined text-[18px] text-on-surface-muted" aria-hidden="true">expand_more</span>
        </button>
      </section>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">

        <!-- Left Column: 2x2 KPI Cards + Order Channel Breakdown -->
        <div class="lg:col-span-6 flex flex-col gap-gutter-lg">
          <!-- 2x2 KPI Summary Cards -->
          <section class="grid grid-cols-2 gap-gutter-md items-stretch">
            <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
              <header class="flex items-center justify-between gap-gutter-xs">
                <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Total Omzet</span>
                <span class="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">payments</span>
              </header>
              <p data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface tabular-nums">Rp 1.450.000</p>
            </article>

            <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
              <header class="flex items-center justify-between gap-gutter-xs">
                <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Total Transaksi</span>
                <span class="material-symbols-outlined text-[20px] text-status-diproses" aria-hidden="true">receipt_long</span>
              </header>
              <p data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface tabular-nums">28 Pesanan</p>
            </article>

            <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
              <header class="flex items-center justify-between gap-gutter-xs">
                <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Pesanan Kasir vs WA</span>
                <span class="material-symbols-outlined text-[20px] text-status-siap" aria-hidden="true">hub</span>
              </header>
              <p data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums">18 Kasir • 10 WA</p>
            </article>

            <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
              <header class="flex items-center justify-between gap-gutter-xs">
                <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Menu Terlaris</span>
                <span class="material-symbols-outlined text-[20px] text-status-antre" aria-hidden="true">local_fire_department</span>
              </header>
              <p data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Taichan Crispy (42 porsi)</p>
            </article>
          </section>

          <!-- Horizontal Bar Breakdown Card -->
          <section data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface">Rincian Kanal Pesanan</h2>

            <div class="flex flex-col gap-gutter-md">
              <div class="flex flex-col gap-gutter-xs">
                <div class="flex items-center justify-between text-body-md">
                  <span class="font-body text-on-surface">Makan di Tempat</span>
                  <span class="font-headline text-on-surface tabular-nums">12 pesanan (43%)</span>
                </div>
                <div class="w-full h-3 rounded-full bg-surface-muted overflow-hidden">
                  <div class="h-full bg-primary rounded-full" style="width: 43%;"></div>
                </div>
              </div>

              <div class="flex flex-col gap-gutter-xs">
                <div class="flex items-center justify-between text-body-md">
                  <span class="font-body text-on-surface">Bungkus</span>
                  <span class="font-headline text-on-surface tabular-nums">10 pesanan (36%)</span>
                </div>
                <div class="w-full h-3 rounded-full bg-surface-muted overflow-hidden">
                  <div class="h-full bg-butter-cream rounded-full" style="width: 36%;"></div>
                </div>
              </div>

              <div class="flex flex-col gap-gutter-xs">
                <div class="flex items-center justify-between text-body-md">
                  <span class="font-body text-on-surface">Pick-up Gojek</span>
                  <span class="font-headline text-on-surface tabular-nums">6 pesanan (21%)</span>
                </div>
                <div class="w-full h-3 rounded-full bg-surface-muted overflow-hidden">
                  <div class="h-full bg-status-diproses rounded-full" style="width: 21%;"></div>
                </div>
              </div>
            </div>
          </section>
        </div>

        <!-- Right Column: Daily Transaction History List -->
        <section data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="lg:col-span-6 bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div class="flex items-center justify-between">
            <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface">Riwayat Transaksi</h2>
            <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted tabular-nums">28 hari ini</span>
          </div>

          <div class="flex flex-col divide-y divide-outline">
            <div class="py-gutter-md flex items-center justify-between gap-gutter-sm">
              <div class="flex items-center gap-gutter-md">
                <span class="font-headline text-title-sm text-on-surface tabular-nums">#014</span>
                <div class="flex flex-col">
                  <div class="flex items-center gap-gutter-xs">
                    <span class="font-mono text-mono-md text-on-surface-muted tabular-nums">21:14</span>
                    <span class="px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">WA</span>
                  </div>
                  <span class="font-body text-body-md text-on-surface-muted">Raka • Bungkus</span>
                </div>
              </div>
              <div class="flex flex-col items-end gap-gutter-xs">
                <span class="font-headline text-title-sm text-on-surface tabular-nums">Rp 69.000</span>
                <span class="px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">Lunas</span>
              </div>
            </div>

            <div class="py-gutter-md flex items-center justify-between gap-gutter-sm">
              <div class="flex items-center gap-gutter-md">
                <span class="font-headline text-title-sm text-on-surface tabular-nums">#013</span>
                <div class="flex flex-col">
                  <div class="flex items-center gap-gutter-xs">
                    <span class="font-mono text-mono-md text-on-surface-muted tabular-nums">21:08</span>
                    <span class="px-gutter-sm py-0.5 rounded-full bg-surface-muted text-on-surface font-label text-label-md">Kasir</span>
                  </div>
                  <span class="font-body text-body-md text-on-surface-muted">Pak Hendra • Pick-up Gojek</span>
                </div>
              </div>
              <div class="flex flex-col items-end gap-gutter-xs">
                <span class="font-headline text-title-sm text-on-surface tabular-nums">Rp 55.000</span>
                <span class="px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">Lunas</span>
              </div>
            </div>

            <div class="py-gutter-md flex items-center justify-between gap-gutter-sm">
              <div class="flex items-center gap-gutter-md">
                <span class="font-headline text-title-sm text-on-surface tabular-nums">#012</span>
                <div class="flex flex-col">
                  <div class="flex items-center gap-gutter-xs">
                    <span class="font-mono text-mono-md text-on-surface-muted tabular-nums">20:55</span>
                    <span class="px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">WA</span>
                  </div>
                  <span class="font-body text-body-md text-on-surface-muted">Nadia • Bungkus</span>
                </div>
              </div>
              <div class="flex flex-col items-end gap-gutter-xs">
                <span class="font-headline text-title-sm text-on-surface tabular-nums">Rp 81.000</span>
                <span class="px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">Lunas</span>
              </div>
            </div>

            <div class="py-gutter-md flex items-center justify-between gap-gutter-sm">
              <div class="flex items-center gap-gutter-md">
                <span class="font-headline text-title-sm text-on-surface tabular-nums">#011</span>
                <div class="flex flex-col">
                  <div class="flex items-center gap-gutter-xs">
                    <span class="font-mono text-mono-md text-on-surface-muted tabular-nums">20:42</span>
                    <span class="px-gutter-sm py-0.5 rounded-full bg-surface-muted text-on-surface font-label text-label-md">Kasir</span>
                  </div>
                  <span class="font-body text-body-md text-on-surface-muted">Meja 4 • Makan di Tempat</span>
                </div>
              </div>
              <div class="flex flex-col items-end gap-gutter-xs">
                <span class="font-headline text-title-sm text-on-surface tabular-nums">Rp 33.000</span>
                <span class="px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">Lunas</span>
              </div>
            </div>
          </div>
        </section>

      </div>
    </main>

    <!-- Shared Staff Sticky Bottom Navigation (Mobile 390px) -->
    <nav aria-label="Navigasi Staf" class="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-outline shadow-lg">
      <div class="grid grid-cols-3 h-16">
        <a href="../kasir-pos/InputPesananKasir.html" class="flex flex-col items-center justify-center gap-1 text-on-surface-muted hover:text-on-surface">
          <span class="material-symbols-outlined text-[22px]" aria-hidden="true">point_of_sale</span>
          <span data-design-text-token="label-md" class="font-headline text-label-md">Kasir</span>
        </a>
        <a href="../antrean-karyawan/AntreanKaryawan.html" class="flex flex-col items-center justify-center gap-1 text-on-surface-muted hover:text-on-surface">
          <span class="material-symbols-outlined text-[22px]" aria-hidden="true">receipt_long</span>
          <span data-design-text-token="label-md" class="font-headline text-label-md">Antrean</span>
        </a>
        <a href="../rekap-penjualan/RekapPenjualanHarian.html" class="flex flex-col items-center justify-center gap-1 text-primary">
          <span class="material-symbols-outlined text-[22px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">bar_chart</span>
          <span data-design-text-token="label-md" class="font-headline text-label-md">Rekap</span>
        </a>
      </div>
    </nav>

  </div>


</body></html>

<!-- Input Pesanan Kasir - Web -->
<!DOCTYPE html><html lang="id"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Input Pesanan Kasir - Web — Taichan Kating</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#E80000',
        'on-primary': '#FFFFFF',
        'primary-soft': '#FFEDEA',
        'on-primary-soft': '#930100',
        'secondary': '#DE1819',
        'on-secondary': '#FFFFFF',
        'butter-cream': '#FCD695',
        'on-butter-cream': '#271900',
        'charcoal': '#121212',
        'on-charcoal': '#FFFFFF',
        'background': '#F8FAFC',
        'on-background': '#121212',
        'surface': '#FFFFFF',
        'on-surface': '#121212',
        'surface-muted': '#F1F5F9',
        'on-surface-muted': '#475569',
        'outline': '#E2E8F0',
        'outline-strong': '#CBD5E1',
        'status-antre': '#F59E0B',
        'on-status-antre': '#121212',
        'status-antre-bg': '#FEF3C7',
        'on-status-antre-bg': '#78350F',
        'status-diproses': '#2563EB',
        'on-status-diproses': '#FFFFFF',
        'status-diproses-bg': '#DBEAFE',
        'on-status-diproses-bg': '#1E40AF',
        'status-siap': '#10B981',
        'on-status-siap': '#121212',
        'status-siap-bg': '#D1FAE5',
        'on-status-siap-bg': '#065F46',
        'status-selesai': '#64748B',
        'on-status-selesai': '#FFFFFF',
        'status-selesai-bg': '#F1F5F9',
        'on-status-selesai-bg': '#334155',
      },
      borderRadius: {
        'sm': '8px',
        'DEFAULT': '12px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '24px',
        'section': '32px',
        'page-margin': '16px',
      },
      fontFamily: {
        'display': ['"Plus Jakarta Sans"', 'sans-serif'],
        'headline': ['"Plus Jakarta Sans"', 'sans-serif'],
        'title': ['"Plus Jakarta Sans"', 'sans-serif'],
        'body': ['"Instrument Sans"', 'sans-serif'],
        'label': ['"Instrument Sans"', 'sans-serif'],
        'mono': ['"Spline Sans Mono"', 'monospace'],
      },
      fontSize: {
        'display-xl': ['56px', { lineHeight: '60px', letterSpacing: '-1.5px', fontWeight: '800' }],
        'display-xl-mobile': ['32px', { lineHeight: '36px', letterSpacing: '-0.75px', fontWeight: '800' }],
        'headline-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.4px', fontWeight: '800' }],
        'headline-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'title-sm': ['16px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '500' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '600' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '600' }],
      },
      transitionDuration: {
        'tap-feedback': '100ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'tap-feedback': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'tap-feedback': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&amp;family=Plus+Jakarta+Sans:wght@600;700;800&amp;family=Spline+Sans+Mono:wght@600&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }
  </style>
</head>
<body class="bg-background text-on-background font-body antialiased">
  <div class="min-h-[1024px] flex flex-col" data-stitch-vh="min-h-[1024px]===min-h-screen">

    <!-- Shared Desktop Top Horizontal Navbar -->
    <header class="sticky top-0 z-30 bg-charcoal text-on-charcoal border-b border-outline-strong/20">
      <div class="max-w-[1440px] mx-auto px-gutter-xl h-16 flex items-center justify-between gap-gutter-lg">
        <!-- Brand Logo -->
        <div class="flex items-center gap-gutter-md">
          <div class="w-10 h-10 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[22px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">local_fire_department</span>
          </div>
          <span data-design-text-token="headline-md" class="font-headline text-headline-md text-on-charcoal whitespace-nowrap">Taichan Kating • Dramaga</span>
        </div>

        <!-- 3 Navigation Tabs -->
        <nav aria-label="Navigasi Staf Desktop" class="flex items-center gap-gutter-sm">
          <a href="../kasir-pos-web/InputPesananKasirWeb.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary">
            <span class="material-symbols-outlined text-[18px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">point_of_sale</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Kasir</span>
          </a>
          <a href="../antrean-karyawan-web/AntreanKaryawanWeb.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">receipt_long</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Antrean</span>
          </a>
          <a href="../rekap-penjualan-web/RekapPenjualanHarianWeb.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">bar_chart</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Rekap</span>
          </a>
        </nav>

        <!-- Date & Stall Status Pill -->
        <div class="flex items-center gap-gutter-md">
          <span data-design-text-token="body-md" class="font-body text-body-md text-outline-strong whitespace-nowrap">Senin, 23 Nov 2026</span>
          <span class="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-status-siap-bg text-on-status-siap-bg">
            <span class="w-2 h-2 rounded-full bg-status-siap" aria-hidden="true"></span>
            <span data-design-text-token="label-md" class="font-headline text-label-md">Buka</span>
          </span>
        </div>
      </div>
    </header>

    <!-- Main 2-Column Split Layout (65% Left / 35% Right) -->
    <main class="flex-1 max-w-[1440px] w-full mx-auto px-gutter-xl py-gutter-xl grid grid-cols-12 gap-gutter-xl items-start">

      <!-- Left Column (65% -> 8 cols): Search + Category Tabs + 3-Col Menu Grid -->
      <section class="col-span-8 flex flex-col gap-gutter-lg">

        <!-- Search Bar + Category Filter Tabs -->
        <div class="flex flex-wrap items-center justify-between gap-gutter-md">
          <div class="relative flex-1 min-w-[260px]">
            <span class="material-symbols-outlined text-[20px] text-on-surface-muted absolute left-gutter-md top-1/2 -translate-y-1/2" aria-hidden="true">search</span>
            <label for="menu-search" class="sr-only">Cari menu</label>
            <input id="menu-search" type="text" oninput="searchMenu(this.value)" placeholder="Cari menu sate, pelengkap, atau minuman..." class="w-full pl-10 pr-gutter-md py-gutter-sm min-h-10 rounded-full border border-outline bg-surface text-on-surface font-body text-body-md placeholder:text-on-surface-muted focus:border-primary focus:ring-1 focus:ring-primary">
          </div>

          <div class="flex items-center gap-gutter-sm" role="tablist" aria-label="Kategori Menu">
            <button data-component-id="chip-action" data-component-type="chip" data-component-variant="action" type="button" onclick="filterCategory(&#39;all&#39;, this)" class="cat-pill inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary whitespace-nowrap transition-colors duration-tap-feedback">
              <span data-design-text-token="label-lg" class="font-headline text-label-lg">Semua</span>
            </button>
            <button type="button" onclick="filterCategory(&#39;sate&#39;, this)" class="cat-pill inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted">
              <span data-design-text-token="label-lg" class="font-headline text-label-lg">Sate Taichan</span>
            </button>
            <button type="button" onclick="filterCategory(&#39;pelengkap&#39;, this)" class="cat-pill inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted">
              <span data-design-text-token="label-lg" class="font-headline text-label-lg">Pelengkap</span>
            </button>
            <button type="button" onclick="filterCategory(&#39;minuman&#39;, this)" class="cat-pill inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted">
              <span data-design-text-token="label-lg" class="font-headline text-label-lg">Minuman</span>
            </button>
          </div>
        </div>

        <!-- 3-Column Food Menu Grid -->
        <div id="menu-grid" class="grid grid-cols-3 gap-gutter-lg items-stretch">

          <!-- Item 1: Sate Taichan Original -->
          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-category="sate" data-name="sate taichan original" class="menu-card bg-surface text-on-surface rounded-lg border border-outline p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md h-full">
            <div class="flex flex-col gap-gutter-sm">
              <div class="relative rounded overflow-hidden bg-surface-muted aspect-[4/3]">
                <img src="https://lh3.googleusercontent.com/aida/ALJJyrD49kI2jamOrwRYTKU6NIygag_UHNu5y8pJoPFYqkZwXjPiDtGmRtkHfHdIZ6r7Xdcmfauex34_y9e6OJkxeobcJ8cJssykiAhFM2WZ6eQclRl3n2hN2W7YWkp2Hk2THVdloj_lnt65WplJWsJqezfRECaKK4UOY6Mf6XfxZ10d-6ZvwbnZucAawiNwdB3odgoY4bKE2e2OvCHMczTHg83ED5tAyrT73pg3Kc-YPT_qIwRxGemz9W9Y4i1nCKAISw" alt="Sate Taichan Original" class="w-full h-full object-cover">
              </div>
              <h3 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Sate Taichan Original</h3>
              <span data-design-text-token="label-lg" class="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-headline text-label-lg tabular-nums">Rp 25.000</span>
            </div>
            <div class="flex items-center justify-between gap-gutter-xs pt-gutter-sm border-t border-outline">
              <button type="button" onclick="updateQty(&#39;orig&#39;, -1)" aria-label="Kurangi Sate Taichan Original" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
              </button>
              <span id="qty-orig" data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[24px] text-center">1</span>
              <button type="button" onclick="updateQty(&#39;orig&#39;, 1)" aria-label="Tambah Sate Taichan Original" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              </button>
            </div>
          </article>

          <!-- Item 2: Taichan Crispy (Viral) -->
          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-category="sate" data-name="taichan crispy" class="menu-card bg-surface text-on-surface rounded-lg border-2 border-primary p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md h-full">
            <div class="flex flex-col gap-gutter-sm">
              <div class="relative rounded overflow-hidden bg-surface-muted aspect-[4/3]">
                <img src="https://lh3.googleusercontent.com/aida/ALJJyrBBK-b0BuiMDlDtb5CA-xLLT0Yhl6b-FtMaPUlEQx7bn-z4nkzz3YNAKnfe4butiw5uVQuI4bg8oyfhJp_BXuMaf9rahaBMGKuOqIoMN5QgCm5DHp63ljHrJXPgK7_-WE4KPcFTDkTGgGUni94vMNsa-35P3TsSPABJvIA6LCks8j_VP9TBEW4-KG2GRXtcHcqLd0HVuOuv5L3l9cKsEx7FnkxlMx_fNFJx8qC3TuO08-BOdoWWy8gC" alt="Taichan Crispy" class="w-full h-full object-cover">
                <span data-component-id="badge-viral" data-component-type="badge" data-component-variant="status" class="absolute top-gutter-sm left-gutter-sm inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream shadow-sm">
                  <span class="material-symbols-outlined text-[14px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">local_fire_department</span>
                  <span data-design-text-token="label-md" class="font-label text-label-md">Viral</span>
                </span>
              </div>
              <h3 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Taichan Crispy</h3>
              <span data-design-text-token="label-lg" class="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-headline text-label-lg tabular-nums">Rp 28.000</span>
            </div>
            <div class="flex items-center justify-between gap-gutter-xs pt-gutter-sm border-t border-outline">
              <button type="button" onclick="updateQty(&#39;crispy&#39;, -1)" aria-label="Kurangi Taichan Crispy" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
              </button>
              <span id="qty-crispy" data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[24px] text-center">1</span>
              <button type="button" onclick="updateQty(&#39;crispy&#39;, 1)" aria-label="Tambah Taichan Crispy" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              </button>
            </div>
          </article>

          <!-- Item 3: Sate Kulit -->
          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-category="sate" data-name="sate kulit" class="menu-card bg-surface text-on-surface rounded-lg border border-outline p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md h-full">
            <div class="flex flex-col gap-gutter-sm">
              <div class="relative rounded overflow-hidden bg-surface-muted aspect-[4/3]">
                <img src="https://lh3.googleusercontent.com/aida/ALJJyrA7UeXEh3mVhsEuLDK5Fnn80RQrCO9iJS_Spt7N0RrwxbzAXYk54nlndbEJkOkFd44GcKFRqAwQfILC1c31ZXurN2IiZYpe3aDT-Skl43mzhRcU0040erBMGXS2yR7v2ekCGzpFvqUtKddMxH-dkTSpuNOiafz3sBLIu91eUVbqwwxFX639pa0TqrgghfVr9krScuie-YfUWihX394R4yoOr6XazP652SLaR7MFgU_9taMn_Q" alt="Sate Kulit" class="w-full h-full object-cover">
              </div>
              <h3 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Sate Kulit</h3>
              <span data-design-text-token="label-lg" class="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-headline text-label-lg tabular-nums">Rp 25.000</span>
            </div>
            <div class="flex items-center justify-between gap-gutter-xs pt-gutter-sm border-t border-outline">
              <button type="button" onclick="updateQty(&#39;kulit&#39;, -1)" aria-label="Kurangi Sate Kulit" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
              </button>
              <span id="qty-kulit" data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[24px] text-center">0</span>
              <button type="button" onclick="updateQty(&#39;kulit&#39;, 1)" aria-label="Tambah Sate Kulit" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              </button>
            </div>
          </article>

          <!-- Item 4: Lontong -->
          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-category="pelengkap" data-name="lontong" class="menu-card bg-surface text-on-surface rounded-lg border border-outline p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md h-full">
            <div class="flex flex-col gap-gutter-sm">
              <div class="relative rounded overflow-hidden bg-surface-muted aspect-[4/3]">
                <img src="https://lh3.googleusercontent.com/aida/ALJJyrDIxquMPJeW5aPHnHKa_VfzUAJ8H6y9hY5gWlNThIWWGZeccfalECLauRVWuoqQcQGuj_hgmfVqAm_2mmL5rLBN6YZAE5PrKgEWHz45BDWZMew5QtWg5XE24Kp5-UTtsHGW4qa_oMo7cZPRKLHzKwBSozQ8Xqm9O9PDedItIusCUy0XmtVPMxu3fVhyHQKh4mCSQC55Ic_pR2Wf6qTG18UFIWZnOIC4hUL1YNHwht81Ww" alt="Lontong" class="w-full h-full object-cover">
              </div>
              <h3 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Lontong</h3>
              <span data-design-text-token="label-lg" class="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-headline text-label-lg tabular-nums">Rp 5.000</span>
            </div>
            <div class="flex items-center justify-between gap-gutter-xs pt-gutter-sm border-t border-outline">
              <button type="button" onclick="updateQty(&#39;lontong&#39;, -1)" aria-label="Kurangi Lontong" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
              </button>
              <span id="qty-lontong" data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[24px] text-center">1</span>
              <button type="button" onclick="updateQty(&#39;lontong&#39;, 1)" aria-label="Tambah Lontong" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              </button>
            </div>
          </article>

          <!-- Item 5: Es Jeruk -->
          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-category="minuman" data-name="es jeruk" class="menu-card bg-surface text-on-surface rounded-lg border border-outline p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md h-full">
            <div class="flex flex-col gap-gutter-sm">
              <div class="relative rounded overflow-hidden bg-surface-muted aspect-[4/3]">
                <img src="https://lh3.googleusercontent.com/aida/ALJJyrCPta2Pls-BWijQiOaG_StwqyfdgWajCqqJqABkHidMi9P_C0VSpaYdPqQris2FudUnc2YAaJpuu-Rz6IjTgOewP70WQrKOlsrKYP3gR4_9ORCiQdjUmP-H8jI8zuiLRDGnr92efl1rmsEGHuvagj7TqtVq62a036x6YqJ10Q_RT7dg_CO4EZAkyMqw0olRT_MsYXIbHKd3Ld58wHDkLBStKbpiH4f-qcDxUI_Nm90WqWI" alt="Es Jeruk" class="w-full h-full object-cover">
              </div>
              <h3 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Es Jeruk</h3>
              <span data-design-text-token="label-lg" class="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-headline text-label-lg tabular-nums">Rp 8.000</span>
            </div>
            <div class="flex items-center justify-between gap-gutter-xs pt-gutter-sm border-t border-outline">
              <button type="button" onclick="updateQty(&#39;jeruk&#39;, -1)" aria-label="Kurangi Es Jeruk" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
              </button>
              <span id="qty-jeruk" data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[24px] text-center">0</span>
              <button type="button" onclick="updateQty(&#39;jeruk&#39;, 1)" aria-label="Tambah Es Jeruk" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary transition-colors duration-tap-feedback active:scale-90">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              </button>
            </div>
          </article>

        </div>
      </section>

      <!-- Right Column (35% -> 4 cols, sticky): Order Summary Panel -->
      <aside class="col-span-4 sticky top-24 flex flex-col gap-gutter-md">
        <div class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-lg flex flex-col gap-gutter-md">
          <div class="flex items-center justify-between">
            <h1 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface">Ringkasan Pesanan</h1>
            <span data-design-text-token="label-md" class="font-label text-label-md px-gutter-sm py-0.5 rounded-full bg-primary-soft text-on-primary-soft tabular-nums" id="item-count-badge">3 item</span>
          </div>

          <!-- Order Type Segmented Switcher -->
          <div data-component-id="tabs-horizontal" data-component-type="tabs" data-component-variant="horizontal" role="tablist" aria-label="Jenis Pesanan" class="grid grid-cols-3 gap-gutter-xs p-gutter-xs bg-surface-muted rounded border border-outline">
            <button role="tab" aria-selected="true" type="button" onclick="selectOrderType(this)" class="order-type-btn px-gutter-xs py-gutter-sm rounded-sm bg-butter-cream text-on-butter-cream shadow-sm transition-colors duration-tap-feedback text-center">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Makan di Tempat</span>
            </button>
            <button role="tab" aria-selected="false" type="button" onclick="selectOrderType(this)" class="order-type-btn px-gutter-xs py-gutter-sm rounded-sm text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback text-center">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Bungkus</span>
            </button>
            <button role="tab" aria-selected="false" type="button" onclick="selectOrderType(this)" class="order-type-btn px-gutter-xs py-gutter-sm rounded-sm text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback text-center">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Pick-up Gojek</span>
            </button>
          </div>

          <!-- Customer Name Input -->
          <div>
            <label for="customer-name" class="sr-only">Nama Pemesan / Driver</label>
            <div class="relative">
              <span class="material-symbols-outlined text-[18px] text-on-surface-muted absolute left-gutter-md top-1/2 -translate-y-1/2" aria-hidden="true">person</span>
              <input id="customer-name" type="text" placeholder="Nama Pemesan / Driver (Opsional)" class="w-full pl-10 pr-gutter-md py-gutter-sm rounded border border-outline bg-background text-on-surface font-body text-body-md placeholder:text-on-surface-muted focus:border-primary focus:ring-1 focus:ring-primary">
            </div>
          </div>

          <!-- Itemized Order List -->
          <div id="cart-items" class="flex flex-col gap-gutter-sm py-gutter-md border-y border-outline">
            <div class="flex items-center justify-between text-body-md font-body">
              <span class="text-on-surface">1x Taichan Crispy</span>
              <span class="text-on-surface font-headline tabular-nums">Rp 28.000</span>
            </div>
            <div class="flex items-center justify-between text-body-md font-body">
              <span class="text-on-surface">1x Sate Taichan Original</span>
              <span class="text-on-surface font-headline tabular-nums">Rp 25.000</span>
            </div>
            <div class="flex items-center justify-between text-body-md font-body">
              <span class="text-on-surface">1x Lontong</span>
              <span class="text-on-surface font-headline tabular-nums">Rp 5.000</span>
            </div>
          </div>

          <!-- Live Subtotal -->
          <div class="flex items-center justify-between">
            <span data-design-text-token="body-lg" class="font-body text-body-lg text-on-surface-muted">Total</span>
            <span id="cart-total" data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">Rp 58.000</span>
          </div>

          <!-- Primary CTA -->
          <button data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" onclick="saveOrder()" class="w-full inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-lg py-gutter-md rounded bg-primary text-on-primary shadow-sm transition-colors duration-tap-feedback hover:bg-secondary active:scale-[0.98]">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">confirmation_number</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Simpan Pesanan &amp; Ambil Antrean</span>
          </button>
        </div>

        <!-- Compact Confirmation Banner -->
        <div id="queue-toast" role="status" aria-live="polite" class="hidden bg-charcoal text-on-charcoal rounded-lg p-gutter-md shadow-lg border border-outline-strong/20 flex items-center justify-between gap-gutter-md">
          <div class="flex items-center gap-gutter-md">
            <div class="w-9 h-9 rounded-full bg-status-siap-bg text-on-status-siap-bg flex items-center justify-center shrink-0">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">check_circle</span>
            </div>
            <div>
              <p data-design-text-token="label-lg" class="font-headline text-label-lg text-on-charcoal">
                Pesanan masuk! Antrean <span class="text-butter-cream tabular-nums">#015</span>
              </p>
              <p data-design-text-token="body-md" class="font-body text-body-md text-outline-strong">Diteruskan ke dapur.</p>
            </div>
          </div>
          <button type="button" onclick="document.getElementById(&#39;queue-toast&#39;).classList.add(&#39;hidden&#39;)" aria-label="Tutup notifikasi" class="w-8 h-8 rounded-full flex items-center justify-center text-outline-strong hover:bg-surface/10">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
          </button>
        </div>
      </aside>

    </main>
  </div>

  <script>
    const menuData = {
      orig: { name: 'Sate Taichan Original', price: 25000, qty: 1 },
      crispy: { name: 'Taichan Crispy', price: 28000, qty: 1 },
      kulit: { name: 'Sate Kulit', price: 25000, qty: 0 },
      lontong: { name: 'Lontong', price: 5000, qty: 1 },
      jeruk: { name: 'Es Jeruk', price: 8000, qty: 0 }
    };

    function formatRp(num) {
      return 'Rp ' + num.toLocaleString('id-ID');
    }

    function updateQty(key, delta) {
      menuData[key].qty = Math.max(0, menuData[key].qty + delta);
      document.getElementById('qty-' + key).textContent = menuData[key].qty;
      renderCart();
    }

    function renderCart() {
      const container = document.getElementById('cart-items');
      let total = 0;
      let count = 0;
      let html = '';
      for (const key in menuData) {
        const item = menuData[key];
        if (item.qty > 0) {
          const sub = item.qty * item.price;
          total += sub;
          count += item.qty;
          html += `<div class="flex items-center justify-between text-body-md font-body"><span class="text-on-surface">${item.qty}x ${item.name}</span><span class="text-on-surface font-headline tabular-nums">${formatRp(sub)}</span></div>`;
        }
      }
      if (!html) {
        html = '<p class="text-body-md text-on-surface-muted">Belum ada menu dipilih.</p>';
      }
      container.innerHTML = html;
      document.getElementById('cart-total').textContent = formatRp(total);
      document.getElementById('item-count-badge').textContent = count + ' item';
    }

    function filterCategory(cat, btn) {
      document.querySelectorAll('.cat-pill').forEach(el => {
        el.className = 'cat-pill inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted';
      });
      btn.className = 'cat-pill inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary whitespace-nowrap transition-colors duration-tap-feedback';

      document.querySelectorAll('.menu-card').forEach(card => {
        if (cat === 'all' || card.dataset.category === cat) {
          card.classList.remove('hidden');
        } else {
          card.classList.add('hidden');
        }
      });
    }

    function searchMenu(query) {
      const q = query.trim().toLowerCase();
      document.querySelectorAll('.menu-card').forEach(card => {
        const name = card.dataset.name || '';
        card.classList.toggle('hidden', q !== '' && !name.includes(q));
      });
    }

    function selectOrderType(btn) {
      document.querySelectorAll('.order-type-btn').forEach(el => {
        el.className = 'order-type-btn px-gutter-xs py-gutter-sm rounded-sm text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback text-center';
        el.setAttribute('aria-selected', 'false');
      });
      btn.className = 'order-type-btn px-gutter-xs py-gutter-sm rounded-sm bg-butter-cream text-on-butter-cream shadow-sm transition-colors duration-tap-feedback text-center';
      btn.setAttribute('aria-selected', 'true');
    }

    function saveOrder() {
      document.getElementById('queue-toast').classList.remove('hidden');
    }
  </script>


</body></html>

<!-- Antrean Karyawan - Web -->
<!DOCTYPE html><html lang="id"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Antrean Karyawan - Web — Taichan Kating</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#E80000',
        'on-primary': '#FFFFFF',
        'primary-soft': '#FFEDEA',
        'on-primary-soft': '#930100',
        'secondary': '#DE1819',
        'on-secondary': '#FFFFFF',
        'butter-cream': '#FCD695',
        'on-butter-cream': '#271900',
        'charcoal': '#121212',
        'on-charcoal': '#FFFFFF',
        'background': '#F8FAFC',
        'on-background': '#121212',
        'surface': '#FFFFFF',
        'on-surface': '#121212',
        'surface-muted': '#F1F5F9',
        'on-surface-muted': '#475569',
        'outline': '#E2E8F0',
        'outline-strong': '#CBD5E1',
        'status-antre': '#F59E0B',
        'on-status-antre': '#121212',
        'status-antre-bg': '#FEF3C7',
        'on-status-antre-bg': '#78350F',
        'status-diproses': '#2563EB',
        'on-status-diproses': '#FFFFFF',
        'status-diproses-bg': '#DBEAFE',
        'on-status-diproses-bg': '#1E40AF',
        'status-siap': '#10B981',
        'on-status-siap': '#121212',
        'status-siap-bg': '#D1FAE5',
        'on-status-siap-bg': '#065F46',
        'status-selesai': '#64748B',
        'on-status-selesai': '#FFFFFF',
        'status-selesai-bg': '#F1F5F9',
        'on-status-selesai-bg': '#334155',
      },
      borderRadius: {
        'sm': '8px',
        'DEFAULT': '12px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '24px',
        'section': '32px',
        'page-margin': '16px',
      },
      fontFamily: {
        'display': ['"Plus Jakarta Sans"', 'sans-serif'],
        'headline': ['"Plus Jakarta Sans"', 'sans-serif'],
        'title': ['"Plus Jakarta Sans"', 'sans-serif'],
        'body': ['"Instrument Sans"', 'sans-serif'],
        'label': ['"Instrument Sans"', 'sans-serif'],
        'mono': ['"Spline Sans Mono"', 'monospace'],
      },
      fontSize: {
        'display-xl': ['56px', { lineHeight: '60px', letterSpacing: '-1.5px', fontWeight: '800' }],
        'display-xl-mobile': ['32px', { lineHeight: '36px', letterSpacing: '-0.75px', fontWeight: '800' }],
        'headline-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.4px', fontWeight: '800' }],
        'headline-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'title-sm': ['16px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '500' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '600' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '600' }],
      },
      transitionDuration: {
        'tap-feedback': '100ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'tap-feedback': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'tap-feedback': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&amp;family=Plus+Jakarta+Sans:wght@600;700;800&amp;family=Spline+Sans+Mono:wght@600&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }
  </style>
</head>
<body class="bg-background text-on-background font-body antialiased">
  <div class="min-h-[1024px] flex flex-col" data-stitch-vh="min-h-[1024px]===min-h-screen">

    <!-- Shared Desktop Top Horizontal Navbar -->
    <header class="sticky top-0 z-30 bg-charcoal text-on-charcoal border-b border-outline-strong/20">
      <div class="max-w-[1440px] mx-auto px-gutter-xl h-16 flex items-center justify-between gap-gutter-lg">
        <div class="flex items-center gap-gutter-md">
          <div class="w-10 h-10 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[22px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">local_fire_department</span>
          </div>
          <span data-design-text-token="headline-md" class="font-headline text-headline-md text-on-charcoal whitespace-nowrap">Taichan Kating • Dramaga</span>
        </div>

        <nav aria-label="Navigasi Staf Desktop" class="flex items-center gap-gutter-sm">
          <a href="../kasir-pos-web/InputPesananKasirWeb.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">point_of_sale</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Kasir</span>
          </a>
          <a href="../antrean-karyawan-web/AntreanKaryawanWeb.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary">
            <span class="material-symbols-outlined text-[18px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">receipt_long</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Antrean</span>
          </a>
          <a href="../rekap-penjualan-web/RekapPenjualanHarianWeb.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">bar_chart</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Rekap</span>
          </a>
        </nav>

        <div class="flex items-center gap-gutter-md">
          <span data-design-text-token="body-md" class="font-body text-body-md text-outline-strong whitespace-nowrap">Senin, 23 Nov 2026</span>
          <span class="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-status-siap-bg text-on-status-siap-bg">
            <span class="w-2 h-2 rounded-full bg-status-siap" aria-hidden="true"></span>
            <span data-design-text-token="label-md" class="font-headline text-label-md">Buka</span>
          </span>
        </div>
      </div>
    </header>

    <!-- Main Kitchen & Staff Order Board -->
    <main class="flex-1 max-w-[1440px] w-full mx-auto px-gutter-xl py-gutter-xl flex flex-col gap-gutter-xl">

      <!-- Top Filter Bar with Live Counts -->
      <section class="flex flex-wrap items-center justify-between gap-gutter-lg">
        <div>
          <h1 data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface">Papan Antrean Dapur &amp; Kasir</h1>
          <p data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted">Pantau pesanan masuk, status panggangan, dan kelengkapan bumbu bungkus</p>
        </div>

        <div class="flex items-center gap-gutter-sm" role="tablist" aria-label="Filter Status Antrean">
          <button data-component-id="chip-action" data-component-type="chip" data-component-variant="action" type="button" onclick="filterStatus(&#39;all&#39;, this)" class="status-tab inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary whitespace-nowrap transition-colors duration-tap-feedback">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Semua</span>
          </button>
          <button type="button" onclick="filterStatus(&#39;antre&#39;, this)" class="status-tab inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted tabular-nums">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Antre (3)</span>
          </button>
          <button type="button" onclick="filterStatus(&#39;diproses&#39;, this)" class="status-tab inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted tabular-nums">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Diproses (2)</span>
          </button>
          <button type="button" onclick="filterStatus(&#39;siap&#39;, this)" class="status-tab inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted tabular-nums">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Siap (1)</span>
          </button>
          <button type="button" onclick="filterStatus(&#39;selesai&#39;, this)" class="status-tab inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Selesai</span>
          </button>
        </div>
      </section>

      <!-- 3-Column Order Card Grid -->
      <section class="grid grid-cols-3 gap-gutter-lg items-start">

        <!-- Card #014 (Highlight) -->
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-status="diproses" class="queue-card bg-surface text-on-surface rounded-lg border-2 border-status-diproses p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header class="flex items-center justify-between gap-gutter-sm">
            <div class="flex items-center gap-gutter-sm">
              <span data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">#014</span>
              <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">WhatsApp</span>
              <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-label text-label-md">Bungkus</span>
            </div>
            <span class="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">Lunas - QRIS</span>
          </header>

          <div class="flex flex-col gap-gutter-xs">
            <p data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Pemesan: Raka</p>
            <p data-design-text-token="body-lg" class="font-body text-body-lg text-on-surface">2x Taichan Crispy, 1x Lontong, 1x Es Jeruk</p>
          </div>

          <!-- Takeaway Condiment Checklist Box -->
          <div class="bg-background rounded border border-outline p-gutter-md flex flex-col gap-gutter-sm">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg text-on-surface">Checklist Bumbu Bungkus</span>
            <div class="grid grid-cols-2 gap-gutter-sm">
              <label class="flex items-center gap-gutter-sm cursor-pointer">
                <input type="checkbox" checked class="w-4 h-4 rounded-sm text-primary border-outline-strong focus:ring-primary">
                <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Sambal Taichan</span>
              </label>
              <label class="flex items-center gap-gutter-sm cursor-pointer">
                <input type="checkbox" checked class="w-4 h-4 rounded-sm text-primary border-outline-strong focus:ring-primary">
                <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Jeruk Nipis</span>
              </label>
              <label class="flex items-center gap-gutter-sm cursor-pointer">
                <input type="checkbox" class="w-4 h-4 rounded-sm text-primary border-outline-strong focus:ring-primary">
                <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Bumbu Asin</span>
              </label>
              <label class="flex items-center gap-gutter-sm cursor-pointer">
                <input type="checkbox" class="w-4 h-4 rounded-sm text-primary border-outline-strong focus:ring-primary">
                <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Bawang Goreng</span>
              </label>
            </div>
          </div>

          <!-- Status Step Buttons -->
          <footer class="grid grid-cols-4 gap-gutter-xs pt-gutter-xs">
            <button type="button" onclick="setCardStatus(this, &#39;antre&#39;)" class="step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Antre</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;diproses&#39;)" class="step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-status-diproses text-on-status-diproses shadow-sm transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Diproses</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;siap&#39;)" class="step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Siap</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;selesai&#39;)" class="step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Selesai</span>
            </button>
          </footer>
        </article>

        <!-- Card #015 -->
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-status="antre" class="queue-card bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header class="flex items-center justify-between gap-gutter-sm">
            <div class="flex items-center gap-gutter-sm">
              <span data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">#015</span>
              <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-surface-muted text-on-surface font-label text-label-md">Kasir</span>
              <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-surface-muted text-on-surface-muted font-label text-label-md">Makan di Tempat</span>
            </div>
            <span id="pay-badge-015" class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-status-antre-bg text-on-status-antre-bg font-label text-label-md">Belum Bayar</span>
          </header>

          <div class="flex flex-col gap-gutter-xs">
            <p data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Pemesan: Meja 2 (Budi)</p>
            <p data-design-text-token="body-lg" class="font-body text-body-lg text-on-surface">1x Taichan Crispy, 1x Sate Taichan Original, 1x Lontong</p>
          </div>

          <div class="flex items-center justify-between gap-gutter-sm bg-status-antre-bg/40 rounded p-gutter-md border border-status-antre/30">
            <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Tagihan: <strong class="font-headline tabular-nums">Rp 58.000</strong></span>
            <button id="btn-lunas-015" data-component-id="button-with-icon" data-component-type="button" data-component-variant="with-icon" type="button" onclick="markPaid015()" class="inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md py-gutter-xs rounded bg-status-siap-bg text-on-status-siap-bg border border-status-siap hover:bg-status-siap hover:text-on-status-siap transition-colors duration-tap-feedback">
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">payments</span>
              <span data-design-text-token="label-md" class="font-headline text-label-md">Tandai Lunas</span>
            </button>
          </div>

          <footer class="grid grid-cols-4 gap-gutter-xs pt-gutter-xs">
            <button type="button" onclick="setCardStatus(this, &#39;antre&#39;)" class="step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-status-antre text-on-status-antre shadow-sm transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Antre</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;diproses&#39;)" class="step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Diproses</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;siap&#39;)" class="step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Siap</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;selesai&#39;)" class="step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Selesai</span>
            </button>
          </footer>
        </article>

        <!-- Card #013 -->
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" data-status="siap" class="queue-card bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header class="flex items-center justify-between gap-gutter-sm">
            <div class="flex items-center gap-gutter-sm">
              <span data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">#013</span>
              <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-surface-muted text-on-surface font-label text-label-md">Kasir</span>
              <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-label text-label-md">Pick-up Gojek</span>
            </div>
            <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">Lunas - Tunai</span>
          </header>

          <div class="flex flex-col gap-gutter-xs">
            <p data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Driver: Pak Hendra</p>
            <p data-design-text-token="body-lg" class="font-body text-body-lg text-on-surface">2x Sate Kulit, 1x Lontong</p>
          </div>

          <div class="bg-status-siap-bg/30 rounded border border-status-siap/30 p-gutter-md flex items-center gap-gutter-sm">
            <span class="material-symbols-outlined text-[20px] text-on-status-siap-bg" aria-hidden="true">two_wheeler</span>
            <span data-design-text-token="body-md" class="font-body text-body-md text-on-status-siap-bg">Pesanan siap diserahkan ke driver Gojek.</span>
          </div>

          <footer class="grid grid-cols-4 gap-gutter-xs pt-gutter-xs">
            <button type="button" onclick="setCardStatus(this, &#39;antre&#39;)" class="step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Antre</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;diproses&#39;)" class="step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Diproses</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;siap&#39;)" class="step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-status-siap text-on-status-siap shadow-sm transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Siap</span>
            </button>
            <button type="button" onclick="setCardStatus(this, &#39;selesai&#39;)" class="step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback">
              <span data-design-text-token="label-md" class="font-headline text-label-md">Selesai</span>
            </button>
          </footer>
        </article>

      </section>
    </main>
  </div>

  <script>
    function filterStatus(status, btn) {
      document.querySelectorAll('.status-tab').forEach(el => {
        el.className = 'status-tab inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline whitespace-nowrap transition-colors duration-tap-feedback hover:bg-surface-muted';
      });
      btn.className = 'status-tab inline-flex items-center justify-center min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary whitespace-nowrap transition-colors duration-tap-feedback';

      document.querySelectorAll('.queue-card').forEach(card => {
        if (status === 'all' || card.dataset.status === status) {
          card.classList.remove('hidden');
        } else {
          card.classList.add('hidden');
        }
      });
    }

    function setCardStatus(btn, status) {
      const footer = btn.parentElement;
      const card = btn.closest('.queue-card');
      card.dataset.status = status;

      footer.querySelectorAll('.step-btn').forEach(el => {
        el.className = 'step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm bg-surface-muted text-on-surface-muted hover:text-on-surface transition-colors duration-tap-feedback';
      });

      const activeClasses = {
        antre: 'bg-status-antre text-on-status-antre',
        diproses: 'bg-status-diproses text-on-status-diproses',
        siap: 'bg-status-siap text-on-status-siap',
        selesai: 'bg-status-selesai text-on-status-selesai'
      };
      btn.className = 'step-btn min-h-10 px-gutter-xs py-gutter-sm rounded-sm shadow-sm transition-colors duration-tap-feedback ' + activeClasses[status];
    }

    function markPaid015() {
      const badge = document.getElementById('pay-badge-015');
      badge.className = 'inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md';
      badge.textContent = 'Lunas - Tunai';
      const btn = document.getElementById('btn-lunas-015');
      btn.textContent = 'Sudah Lunas';
      btn.disabled = true;
      btn.classList.add('opacity-70', 'cursor-default');
    }
  </script>


</body></html>

<!-- Posisi Antrean Pembeli - Web -->
<!DOCTYPE html><html lang="id"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Posisi Antrean Pembeli - Web — Taichan Kating</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#E80000',
        'on-primary': '#FFFFFF',
        'primary-soft': '#FFEDEA',
        'on-primary-soft': '#930100',
        'secondary': '#DE1819',
        'on-secondary': '#FFFFFF',
        'butter-cream': '#FCD695',
        'on-butter-cream': '#271900',
        'charcoal': '#121212',
        'on-charcoal': '#FFFFFF',
        'background': '#F8FAFC',
        'on-background': '#121212',
        'surface': '#FFFFFF',
        'on-surface': '#121212',
        'surface-muted': '#F1F5F9',
        'on-surface-muted': '#475569',
        'outline': '#E2E8F0',
        'outline-strong': '#CBD5E1',
        'status-antre': '#F59E0B',
        'on-status-antre': '#121212',
        'status-antre-bg': '#FEF3C7',
        'on-status-antre-bg': '#78350F',
        'status-diproses': '#2563EB',
        'on-status-diproses': '#FFFFFF',
        'status-diproses-bg': '#DBEAFE',
        'on-status-diproses-bg': '#1E40AF',
        'status-siap': '#10B981',
        'on-status-siap': '#121212',
        'status-siap-bg': '#D1FAE5',
        'on-status-siap-bg': '#065F46',
        'status-selesai': '#64748B',
        'on-status-selesai': '#FFFFFF',
        'status-selesai-bg': '#F1F5F9',
        'on-status-selesai-bg': '#334155',
      },
      borderRadius: {
        'sm': '8px',
        'DEFAULT': '12px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '24px',
        'section': '32px',
        'page-margin': '16px',
      },
      fontFamily: {
        'display': ['"Plus Jakarta Sans"', 'sans-serif'],
        'headline': ['"Plus Jakarta Sans"', 'sans-serif'],
        'title': ['"Plus Jakarta Sans"', 'sans-serif'],
        'body': ['"Instrument Sans"', 'sans-serif'],
        'label': ['"Instrument Sans"', 'sans-serif'],
        'mono': ['"Spline Sans Mono"', 'monospace'],
      },
      fontSize: {
        'display-xl': ['56px', { lineHeight: '60px', letterSpacing: '-1.5px', fontWeight: '800' }],
        'display-xl-mobile': ['32px', { lineHeight: '36px', letterSpacing: '-0.75px', fontWeight: '800' }],
        'headline-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.4px', fontWeight: '800' }],
        'headline-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'title-sm': ['16px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '500' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '600' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '600' }],
      },
      transitionDuration: {
        'tap-feedback': '100ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'tap-feedback': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'tap-feedback': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&amp;family=Plus+Jakarta+Sans:wght@600;700;800&amp;family=Spline+Sans+Mono:wght@600&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }
  </style>
</head>
<body class="bg-background text-on-background font-body antialiased">
  <div class="min-h-[1024px] flex flex-col" data-stitch-vh="min-h-[1024px]===min-h-screen">

    <!-- Standalone Public Top Bar -->
    <header class="bg-charcoal text-on-charcoal border-b border-outline-strong/20">
      <div class="max-w-[960px] mx-auto px-gutter-xl h-16 flex items-center justify-between gap-gutter-md">
        <div class="flex items-center gap-gutter-md">
          <div class="w-10 h-10 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[22px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">local_fire_department</span>
          </div>
          <span data-design-text-token="headline-md" class="font-headline text-headline-md text-on-charcoal">Taichan Kating • Dramaga</span>
        </div>
        <span class="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-status-siap-bg text-on-status-siap-bg">
          <span class="w-2 h-2 rounded-full bg-status-siap" aria-hidden="true"></span>
          <span data-design-text-token="label-md" class="font-headline text-label-md">Live Tracker</span>
        </span>
      </div>
    </header>

    <!-- Centered Two-Column Container (max-width 960px) -->
    <main class="flex-1 w-full max-w-[960px] mx-auto px-gutter-xl py-section flex flex-col justify-center gap-gutter-xl">
      <div class="grid grid-cols-12 gap-gutter-xl items-stretch">

        <!-- Left Card: Hero Queue Status -->
        <section data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="col-span-7 bg-surface text-on-surface rounded-lg border border-outline p-gutter-xl shadow-sm flex flex-col justify-between items-center text-center gap-gutter-lg h-full">
          <div class="flex flex-col items-center gap-gutter-xs">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg text-on-surface-muted">Nomor Antrean Anda</span>
            <h1 data-component-id="typography-display" data-component-type="typography" data-component-variant="display" data-design-text-token="display-xl" class="font-display text-display-xl text-primary tabular-nums">#014</h1>
          </div>

          <div class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-status-antre-bg text-on-status-antre-bg">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">hourglass_top</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">3 antrean lagi di depan Anda</span>
          </div>

          <!-- Horizontal 4-Step Progress Tracker -->
          <div class="w-full pt-gutter-lg border-t border-outline">
            <div class="grid grid-cols-4 gap-gutter-sm items-start">
              <div class="flex flex-col items-center gap-gutter-sm">
                <div class="w-11 h-11 rounded-full bg-status-siap-bg text-on-status-siap-bg flex items-center justify-center">
                  <span class="material-symbols-outlined text-[20px]" aria-hidden="true">check</span>
                </div>
                <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface">Antre</span>
              </div>

              <div class="flex flex-col items-center gap-gutter-sm">
                <div class="w-11 h-11 rounded-full bg-status-diproses text-on-status-diproses ring-4 ring-status-diproses-bg flex items-center justify-center shadow-sm">
                  <span class="material-symbols-outlined text-[20px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">outdoor_grill</span>
                </div>
                <span data-design-text-token="label-md" class="font-headline text-label-md text-status-diproses">Sedang Dibakar</span>
              </div>

              <div class="flex flex-col items-center gap-gutter-sm">
                <div class="w-11 h-11 rounded-full bg-surface-muted text-on-surface-muted border border-outline flex items-center justify-center">
                  <span class="material-symbols-outlined text-[20px]" aria-hidden="true">takeout_dining</span>
                </div>
                <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Siap Diambil</span>
              </div>

              <div class="flex flex-col items-center gap-gutter-sm">
                <div class="w-11 h-11 rounded-full bg-surface-muted text-on-surface-muted border border-outline flex items-center justify-center">
                  <span class="material-symbols-outlined text-[20px]" aria-hidden="true">task_alt</span>
                </div>
                <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Selesai</span>
              </div>
            </div>
          </div>
        </section>

        <!-- Right Card: Detail Pesanan Summary -->
        <section data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="col-span-5 bg-surface text-on-surface rounded-lg border border-outline p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-md h-full">
          <div class="flex flex-col gap-gutter-md">
            <header class="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-outline">
              <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface">Detail Pesanan</h2>
              <span class="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-label text-label-md">Bungkus</span>
            </header>

            <div class="flex flex-col gap-gutter-sm">
              <div class="flex items-center justify-between text-body-md font-body">
                <span class="text-on-surface">2x Taichan Crispy</span>
                <span class="font-headline text-on-surface tabular-nums">Rp 56.000</span>
              </div>
              <div class="flex items-center justify-between text-body-md font-body">
                <span class="text-on-surface">1x Lontong</span>
                <span class="font-headline text-on-surface tabular-nums">Rp 5.000</span>
              </div>
              <div class="flex items-center justify-between text-body-md font-body">
                <span class="text-on-surface">1x Es Jeruk</span>
                <span class="font-headline text-on-surface tabular-nums">Rp 8.000</span>
              </div>
            </div>

            <div class="pt-gutter-md border-t border-outline flex items-center justify-between">
              <span data-design-text-token="body-lg" class="font-body text-body-lg text-on-surface-muted">Total</span>
              <span data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">Rp 69.000</span>
            </div>
          </div>

          <div class="flex flex-col gap-gutter-sm pt-gutter-sm">
            <div class="flex items-center justify-between">
              <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted">Status Pembayaran</span>
              <span class="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full bg-status-siap-bg text-on-status-siap-bg">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">verified</span>
                <span data-design-text-token="label-lg" class="font-headline text-label-lg">Lunas - QRIS</span>
              </span>
            </div>

            <button data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" class="w-full inline-flex items-center justify-center gap-gutter-sm min-h-11 px-gutter-lg py-gutter-sm rounded bg-surface text-on-surface border border-outline-strong hover:bg-surface-muted transition-colors duration-tap-feedback">
              <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">qr_code_2</span>
              <span data-design-text-token="label-lg" class="font-headline text-label-lg">Bayar Sekarang</span>
            </button>
          </div>
        </section>

      </div>

      <p data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted text-center">
        Halaman diperbarui otomatis. Tunjukkan nomor ini saat pesanan siap.
      </p>
    </main>

  </div>


</body></html>

<!-- Rekap Penjualan Harian - Web -->
<!DOCTYPE html><html lang="id"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Rekap Penjualan Harian - Web — Taichan Kating</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#E80000',
        'on-primary': '#FFFFFF',
        'primary-soft': '#FFEDEA',
        'on-primary-soft': '#930100',
        'secondary': '#DE1819',
        'on-secondary': '#FFFFFF',
        'butter-cream': '#FCD695',
        'on-butter-cream': '#271900',
        'charcoal': '#121212',
        'on-charcoal': '#FFFFFF',
        'background': '#F8FAFC',
        'on-background': '#121212',
        'surface': '#FFFFFF',
        'on-surface': '#121212',
        'surface-muted': '#F1F5F9',
        'on-surface-muted': '#475569',
        'outline': '#E2E8F0',
        'outline-strong': '#CBD5E1',
        'status-antre': '#F59E0B',
        'on-status-antre': '#121212',
        'status-antre-bg': '#FEF3C7',
        'on-status-antre-bg': '#78350F',
        'status-diproses': '#2563EB',
        'on-status-diproses': '#FFFFFF',
        'status-diproses-bg': '#DBEAFE',
        'on-status-diproses-bg': '#1E40AF',
        'status-siap': '#10B981',
        'on-status-siap': '#121212',
        'status-siap-bg': '#D1FAE5',
        'on-status-siap-bg': '#065F46',
        'status-selesai': '#64748B',
        'on-status-selesai': '#FFFFFF',
        'status-selesai-bg': '#F1F5F9',
        'on-status-selesai-bg': '#334155',
      },
      borderRadius: {
        'sm': '8px',
        'DEFAULT': '12px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '24px',
        'section': '32px',
        'page-margin': '16px',
      },
      fontFamily: {
        'display': ['"Plus Jakarta Sans"', 'sans-serif'],
        'headline': ['"Plus Jakarta Sans"', 'sans-serif'],
        'title': ['"Plus Jakarta Sans"', 'sans-serif'],
        'body': ['"Instrument Sans"', 'sans-serif'],
        'label': ['"Instrument Sans"', 'sans-serif'],
        'mono': ['"Spline Sans Mono"', 'monospace'],
      },
      fontSize: {
        'display-xl': ['56px', { lineHeight: '60px', letterSpacing: '-1.5px', fontWeight: '800' }],
        'display-xl-mobile': ['32px', { lineHeight: '36px', letterSpacing: '-0.75px', fontWeight: '800' }],
        'headline-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.4px', fontWeight: '800' }],
        'headline-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'title-sm': ['16px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '500' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '600' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '600' }],
      },
      transitionDuration: {
        'tap-feedback': '100ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'tap-feedback': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'tap-feedback': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&amp;family=Plus+Jakarta+Sans:wght@600;700;800&amp;family=Spline+Sans+Mono:wght@600&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }
  </style>
</head>
<body class="bg-background text-on-background font-body antialiased">
  <div class="min-h-[1024px] flex flex-col" data-stitch-vh="min-h-[1024px]===min-h-screen">

    <!-- Shared Desktop Top Horizontal Navbar -->
    <header class="sticky top-0 z-30 bg-charcoal text-on-charcoal border-b border-outline-strong/20">
      <div class="max-w-[1440px] mx-auto px-gutter-xl h-16 flex items-center justify-between gap-gutter-lg">
        <div class="flex items-center gap-gutter-md">
          <div class="w-10 h-10 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[22px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">local_fire_department</span>
          </div>
          <span data-design-text-token="headline-md" class="font-headline text-headline-md text-on-charcoal whitespace-nowrap">Taichan Kating • Dramaga</span>
        </div>

        <nav aria-label="Navigasi Staf Desktop" class="flex items-center gap-gutter-sm">
          <a href="../kasir-pos-web/InputPesananKasirWeb.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">point_of_sale</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Kasir</span>
          </a>
          <a href="../antrean-karyawan-web/AntreanKaryawanWeb.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">receipt_long</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Antrean</span>
          </a>
          <a href="../rekap-penjualan-web/RekapPenjualanHarianWeb.html" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary">
            <span class="material-symbols-outlined text-[18px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">bar_chart</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Rekap</span>
          </a>
        </nav>

        <div class="flex items-center gap-gutter-md">
          <span data-design-text-token="body-md" class="font-body text-body-md text-outline-strong whitespace-nowrap">Senin, 23 Nov 2026</span>
          <span class="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-status-siap-bg text-on-status-siap-bg">
            <span class="w-2 h-2 rounded-full bg-status-siap" aria-hidden="true"></span>
            <span data-design-text-token="label-md" class="font-headline text-label-md">Buka</span>
          </span>
        </div>
      </div>
    </header>

    <!-- Main Owner Recap Dashboard -->
    <main class="flex-1 max-w-[1440px] w-full mx-auto px-gutter-xl py-gutter-xl flex flex-col gap-gutter-xl">

      <!-- Header with Title & Date Range Picker -->
      <section class="flex items-center justify-between gap-gutter-lg">
        <div>
          <h1 data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface">Rekap Penjualan</h1>
          <p data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted">Ringkasan omzet, kanal pesanan, dan menu terlaris harian</p>
        </div>
        <button data-component-id="chip-with-icon" data-component-type="chip" data-component-variant="with-icon" type="button" class="inline-flex items-center gap-gutter-sm min-h-10 px-gutter-lg py-gutter-sm rounded-full bg-surface text-on-surface border border-outline shadow-sm hover:bg-surface-muted transition-colors duration-tap-feedback">
          <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">calendar_today</span>
          <span data-design-text-token="label-lg" class="font-headline text-label-lg">Hari Ini, 23 Nov 2026</span>
          <span class="material-symbols-outlined text-[18px] text-on-surface-muted" aria-hidden="true">expand_more</span>
        </button>
      </section>

      <!-- Top Row: 4 KPI Cards Side-by-Side -->
      <section class="grid grid-cols-4 gap-gutter-lg items-stretch">
        <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
          <header class="flex items-center justify-between gap-gutter-xs">
            <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Total Omzet</span>
            <span class="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">payments</span>
          </header>
          <p data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">Rp 1.450.000</p>
        </article>

        <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
          <header class="flex items-center justify-between gap-gutter-xs">
            <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Total Transaksi</span>
            <span class="material-symbols-outlined text-[20px] text-status-diproses" aria-hidden="true">receipt_long</span>
          </header>
          <p data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">28 Pesanan</p>
        </article>

        <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
          <header class="flex items-center justify-between gap-gutter-xs">
            <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Kasir vs WhatsApp</span>
            <span class="material-symbols-outlined text-[20px] text-status-siap" aria-hidden="true">hub</span>
          </header>
          <p data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">18 vs 10</p>
        </article>

        <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
          <header class="flex items-center justify-between gap-gutter-xs">
            <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Menu Terlaris</span>
            <span class="material-symbols-outlined text-[20px] text-status-antre" aria-hidden="true">local_fire_department</span>
          </header>
          <p data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface">Taichan Crispy</p>
        </article>
      </section>

      <!-- Middle Row: 2 Columns (Order Channels + Top Menu Terlaris) -->
      <section class="grid grid-cols-2 gap-gutter-lg items-stretch">

        <!-- Left Card: Rincian Kanal Pesanan -->
        <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md h-full">
          <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface">Rincian Kanal Pesanan</h2>
          <div class="flex flex-col gap-gutter-md">
            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between text-body-md">
                <span class="font-body text-on-surface">Makan di Tempat</span>
                <span class="font-headline text-on-surface tabular-nums">12 pesanan (43%)</span>
              </div>
              <div class="w-full h-3 rounded-full bg-surface-muted overflow-hidden">
                <div class="h-full bg-primary rounded-full" style="width: 43%;"></div>
              </div>
            </div>

            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between text-body-md">
                <span class="font-body text-on-surface">Bungkus</span>
                <span class="font-headline text-on-surface tabular-nums">10 pesanan (36%)</span>
              </div>
              <div class="w-full h-3 rounded-full bg-surface-muted overflow-hidden">
                <div class="h-full bg-butter-cream rounded-full" style="width: 36%;"></div>
              </div>
            </div>

            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between text-body-md">
                <span class="font-body text-on-surface">Pick-up Gojek</span>
                <span class="font-headline text-on-surface tabular-nums">6 pesanan (21%)</span>
              </div>
              <div class="w-full h-3 rounded-full bg-surface-muted overflow-hidden">
                <div class="h-full bg-status-diproses rounded-full" style="width: 21%;"></div>
              </div>
            </div>
          </div>
        </article>

        <!-- Right Card: Top Menu Terlaris -->
        <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md h-full">
          <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface">Top Menu Terlaris</h2>
          <div class="flex flex-col divide-y divide-outline">
            <div class="py-gutter-sm flex items-center justify-between gap-gutter-sm">
              <div class="flex items-center gap-gutter-sm">
                <span class="font-headline text-title-sm text-on-surface">Taichan Crispy</span>
                <span class="px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-label text-label-md">Viral</span>
              </div>
              <span class="font-headline text-title-sm text-on-surface tabular-nums">42 porsi</span>
            </div>
            <div class="py-gutter-sm flex items-center justify-between gap-gutter-sm">
              <span class="font-body text-body-lg text-on-surface">Sate Taichan Original</span>
              <span class="font-headline text-title-sm text-on-surface tabular-nums">31 porsi</span>
            </div>
            <div class="py-gutter-sm flex items-center justify-between gap-gutter-sm">
              <span class="font-body text-body-lg text-on-surface">Es Jeruk</span>
              <span class="font-headline text-title-sm text-on-surface tabular-nums">24 gelas</span>
            </div>
            <div class="py-gutter-sm flex items-center justify-between gap-gutter-sm">
              <span class="font-body text-body-lg text-on-surface">Sate Kulit</span>
              <span class="font-headline text-title-sm text-on-surface tabular-nums">19 porsi</span>
            </div>
          </div>
        </article>

      </section>

      <!-- Bottom Section: Full-width Daily Transaction History Data Table -->
      <section class="bg-surface text-on-surface rounded-lg border border-outline shadow-sm overflow-hidden">
        <div class="px-gutter-lg py-gutter-md border-b border-outline flex items-center justify-between">
          <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface">Riwayat Transaksi</h2>
          <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted tabular-nums">Menampilkan transaksi terbaru</span>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-surface-muted border-b border-outline text-on-surface-muted">
                <th class="px-gutter-lg py-gutter-md font-headline text-label-lg">No. Antrean</th>
                <th class="px-gutter-lg py-gutter-md font-headline text-label-lg">Waktu</th>
                <th class="px-gutter-lg py-gutter-md font-headline text-label-lg">Kanal</th>
                <th class="px-gutter-lg py-gutter-md font-headline text-label-lg">Jenis Pesanan</th>
                <th class="px-gutter-lg py-gutter-md font-headline text-label-lg">Status Bayar</th>
                <th class="px-gutter-lg py-gutter-md font-headline text-label-lg text-right">Total</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline font-body text-body-md">
              <tr class="hover:bg-background transition-colors duration-tap-feedback">
                <td class="px-gutter-lg py-gutter-md font-headline text-title-sm text-on-surface tabular-nums">#014</td>
                <td class="px-gutter-lg py-gutter-md font-mono text-mono-md text-on-surface-muted tabular-nums">21:14</td>
                <td class="px-gutter-lg py-gutter-md"><span class="px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">WA</span></td>
                <td class="px-gutter-lg py-gutter-md text-on-surface">Bungkus (Raka)</td>
                <td class="px-gutter-lg py-gutter-md"><span class="px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">Lunas</span></td>
                <td class="px-gutter-lg py-gutter-md font-headline text-title-sm text-on-surface text-right tabular-nums">Rp 69.000</td>
              </tr>
              <tr class="hover:bg-background transition-colors duration-tap-feedback">
                <td class="px-gutter-lg py-gutter-md font-headline text-title-sm text-on-surface tabular-nums">#013</td>
                <td class="px-gutter-lg py-gutter-md font-mono text-mono-md text-on-surface-muted tabular-nums">21:08</td>
                <td class="px-gutter-lg py-gutter-md"><span class="px-gutter-sm py-0.5 rounded-full bg-surface-muted text-on-surface font-label text-label-md">Kasir</span></td>
                <td class="px-gutter-lg py-gutter-md text-on-surface">Pick-up Gojek (Pak Hendra)</td>
                <td class="px-gutter-lg py-gutter-md"><span class="px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">Lunas</span></td>
                <td class="px-gutter-lg py-gutter-md font-headline text-title-sm text-on-surface text-right tabular-nums">Rp 55.000</td>
              </tr>
              <tr class="hover:bg-background transition-colors duration-tap-feedback">
                <td class="px-gutter-lg py-gutter-md font-headline text-title-sm text-on-surface tabular-nums">#012</td>
                <td class="px-gutter-lg py-gutter-md font-mono text-mono-md text-on-surface-muted tabular-nums">20:55</td>
                <td class="px-gutter-lg py-gutter-md"><span class="px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">WA</span></td>
                <td class="px-gutter-lg py-gutter-md text-on-surface">Bungkus (Nadia)</td>
                <td class="px-gutter-lg py-gutter-md"><span class="px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">Lunas</span></td>
                <td class="px-gutter-lg py-gutter-md font-headline text-title-sm text-on-surface text-right tabular-nums">Rp 81.000</td>
              </tr>
              <tr class="hover:bg-background transition-colors duration-tap-feedback">
                <td class="px-gutter-lg py-gutter-md font-headline text-title-sm text-on-surface tabular-nums">#011</td>
                <td class="px-gutter-lg py-gutter-md font-mono text-mono-md text-on-surface-muted tabular-nums">20:42</td>
                <td class="px-gutter-lg py-gutter-md"><span class="px-gutter-sm py-0.5 rounded-full bg-surface-muted text-on-surface font-label text-label-md">Kasir</span></td>
                <td class="px-gutter-lg py-gutter-md text-on-surface">Makan di Tempat (Meja 4)</td>
                <td class="px-gutter-lg py-gutter-md"><span class="px-gutter-sm py-0.5 rounded-full bg-status-siap-bg text-on-status-siap-bg font-label text-label-md">Lunas</span></td>
                <td class="px-gutter-lg py-gutter-md font-headline text-title-sm text-on-surface text-right tabular-nums">Rp 33.000</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

    </main>
  </div>


</body></html>

<!-- Detail Pemesanan & Konfirmasi -->
<!DOCTYPE html><html lang="id"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Detail Pemesanan &amp; Konfirmasi — Taichan Kating</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#E80000',
        'on-primary': '#FFFFFF',
        'primary-soft': '#FFEDEA',
        'on-primary-soft': '#930100',
        'secondary': '#DE1819',
        'on-secondary': '#FFFFFF',
        'butter-cream': '#FCD695',
        'on-butter-cream': '#271900',
        'charcoal': '#121212',
        'on-charcoal': '#FFFFFF',
        'background': '#F8FAFC',
        'on-background': '#121212',
        'surface': '#FFFFFF',
        'on-surface': '#121212',
        'surface-muted': '#F1F5F9',
        'on-surface-muted': '#475569',
        'outline': '#E2E8F0',
        'outline-strong': '#CBD5E1',
        'status-antre': '#F59E0B',
        'on-status-antre': '#121212',
        'status-antre-bg': '#FEF3C7',
        'on-status-antre-bg': '#78350F',
        'status-diproses': '#2563EB',
        'on-status-diproses': '#FFFFFF',
        'status-diproses-bg': '#DBEAFE',
        'on-status-diproses-bg': '#1E40AF',
        'status-siap': '#10B981',
        'on-status-siap': '#121212',
        'status-siap-bg': '#D1FAE5',
        'on-status-siap-bg': '#065F46',
        'status-selesai': '#64748B',
        'on-status-selesai': '#FFFFFF',
        'status-selesai-bg': '#F1F5F9',
        'on-status-selesai-bg': '#334155',
      },
      borderRadius: {
        'sm': '8px',
        'DEFAULT': '12px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '24px',
        'section': '32px',
        'page-margin': '16px',
      },
      fontFamily: {
        'display': ['"Plus Jakarta Sans"', 'sans-serif'],
        'headline': ['"Plus Jakarta Sans"', 'sans-serif'],
        'title': ['"Plus Jakarta Sans"', 'sans-serif'],
        'body': ['"Instrument Sans"', 'sans-serif'],
        'label': ['"Instrument Sans"', 'sans-serif'],
        'mono': ['"Spline Sans Mono"', 'monospace'],
      },
      fontSize: {
        'display-xl': ['56px', { lineHeight: '60px', letterSpacing: '-1.5px', fontWeight: '800' }],
        'display-xl-mobile': ['32px', { lineHeight: '36px', letterSpacing: '-0.75px', fontWeight: '800' }],
        'headline-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.4px', fontWeight: '800' }],
        'headline-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'title-sm': ['16px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '500' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '600' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '600' }],
      },
      transitionDuration: {
        'tap-feedback': '100ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'tap-feedback': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'tap-feedback': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&amp;family=Plus+Jakarta+Sans:wght@600;700;800&amp;family=Spline+Sans+Mono:wght@600&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }
  </style>
</head>
<body class="bg-background text-on-background font-body antialiased">
  <div class="min-h-[884px] flex flex-col" data-stitch-vh="min-h-[884px]===min-h-screen">

    <!-- Contextual Task-Flow Header -->
    <header class="sticky top-0 z-30 bg-charcoal text-on-charcoal border-b border-outline-strong/20">
      <div class="px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-sm">
        <div class="flex items-center gap-gutter-sm">
          <a href="../kasir-pos/InputPesananKasir.html" class="inline-flex items-center gap-1 min-h-10 px-gutter-sm rounded-full text-on-charcoal hover:bg-surface/10 transition-colors duration-tap-feedback" aria-label="Kembali ke Kasir">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
            <span data-design-text-token="label-md" class="font-headline text-label-md">Kembali ke Kasir</span>
          </a>
        </div>
        <span class="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-butter-cream text-on-butter-cream">
          <span data-design-text-token="label-md" class="font-headline text-label-md">Bungkus</span>
        </span>
      </div>
      <div class="px-gutter-lg pb-gutter-md">
        <h1 data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-charcoal">Detail Pemesanan</h1>
      </div>
    </header>

    <!-- Main Single-Column Form -->
    <main class="flex-1 px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">

      <!-- Section 1: Itemized Customization List -->
      <section class="flex flex-col gap-gutter-md">
        <h2 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Daftar Menu &amp; Kustomisasi</h2>

        <!-- Card 1: Taichan Crispy (2x) -->
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header class="flex items-start justify-between gap-gutter-sm">
            <div>
              <h3 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Taichan Crispy (2x)</h3>
              <span data-design-text-token="label-md" class="inline-flex mt-1 px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-label text-label-md">Viral</span>
            </div>
            <span data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums">Rp 56.000</span>
          </header>

          <!-- Level Pedas Quick Option Chips -->
          <div class="flex flex-col gap-gutter-xs">
            <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Level Pedas</span>
            <div class="flex flex-wrap gap-gutter-xs" role="group" aria-label="Level Pedas">
              <button type="button" onclick="selectSpice(this)" class="spice-chip min-h-10 px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-on-surface border border-outline font-headline text-label-md transition-colors duration-tap-feedback">Tidak Pedas</button>
              <button type="button" onclick="selectSpice(this)" class="spice-chip min-h-10 px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-on-surface border border-outline font-headline text-label-md transition-colors duration-tap-feedback">Sedang</button>
              <button type="button" onclick="selectSpice(this)" class="spice-chip min-h-10 px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary font-headline text-label-md transition-colors duration-tap-feedback">Pedas</button>
              <button type="button" onclick="selectSpice(this)" class="spice-chip min-h-10 px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-on-surface border border-outline font-headline text-label-md transition-colors duration-tap-feedback">Extra Pedas</button>
            </div>
          </div>

          <!-- Sambal Dipisah Toggle Pill -->
          <div class="flex items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-outline">
            <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Sambal Dipisah</span>
            <button id="sambal-toggle" type="button" role="switch" aria-checked="true" onclick="toggleSambal(this)" class="inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md py-gutter-xs rounded-full bg-status-siap-bg text-on-status-siap-bg font-headline text-label-md transition-colors duration-tap-feedback">
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">check_circle</span>
              <span>ON</span>
            </button>
          </div>

          <!-- Short Note Input -->
          <div>
            <label for="note-crispy" class="sr-only">Catatan menu</label>
            <input id="note-crispy" type="text" value="Catatan: Goreng agak garing" class="w-full px-gutter-md py-gutter-sm rounded border border-outline bg-background text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary">
          </div>
        </article>

        <!-- Card 2: Lontong & Es Jeruk with steppers and remove icon -->
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col divide-y divide-outline">
          <!-- Row 1: Lontong -->
          <div id="row-lontong" class="pb-gutter-md flex items-center justify-between gap-gutter-sm">
            <div class="flex flex-col">
              <span data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Lontong (<span id="label-qty-lontong" class="tabular-nums">1</span>x)</span>
              <span id="price-lontong" data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted tabular-nums">Rp 5.000</span>
            </div>
            <div class="flex items-center gap-gutter-sm">
              <div class="flex items-center gap-gutter-xs">
                <button type="button" onclick="stepItem(&#39;lontong&#39;, -1)" aria-label="Kurangi Lontong" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
                </button>
                <span id="qty-lontong" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[20px] text-center">1</span>
                <button type="button" onclick="stepItem(&#39;lontong&#39;, 1)" aria-label="Tambah Lontong" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
                </button>
              </div>
              <button type="button" onclick="removeItem(&#39;lontong&#39;)" aria-label="Hapus Lontong" class="w-9 h-9 rounded-full text-on-surface-muted hover:text-primary hover:bg-primary-soft flex items-center justify-center">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
              </button>
            </div>
          </div>

          <!-- Row 2: Es Jeruk -->
          <div id="row-jeruk" class="pt-gutter-md flex items-center justify-between gap-gutter-sm">
            <div class="flex flex-col">
              <span data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Es Jeruk (<span id="label-qty-jeruk" class="tabular-nums">1</span>x)</span>
              <span id="price-jeruk" data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted tabular-nums">Rp 8.000</span>
            </div>
            <div class="flex items-center gap-gutter-sm">
              <div class="flex items-center gap-gutter-xs">
                <button type="button" onclick="stepItem(&#39;jeruk&#39;, -1)" aria-label="Kurangi Es Jeruk" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
                </button>
                <span id="qty-jeruk" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[20px] text-center">1</span>
                <button type="button" onclick="stepItem(&#39;jeruk&#39;, 1)" aria-label="Tambah Es Jeruk" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
                </button>
              </div>
              <button type="button" onclick="removeItem(&#39;jeruk&#39;)" aria-label="Hapus Es Jeruk" class="w-9 h-9 rounded-full text-on-surface-muted hover:text-primary hover:bg-primary-soft flex items-center justify-center">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
              </button>
            </div>
          </div>
        </article>
      </section>

      <!-- Section 2: Takeaway Condiment Checklist -->
      <section class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <div class="flex items-center justify-between">
          <h2 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Checklist Bumbu Bungkus</h2>
          <span data-design-text-token="label-md" class="font-label text-label-md px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream">Bungkus</span>
        </div>
        <div class="grid grid-cols-2 gap-gutter-sm">
          <label class="flex items-center gap-gutter-sm cursor-pointer">
            <input type="checkbox" checked class="w-5 h-5 rounded-sm text-primary border-outline-strong focus:ring-primary">
            <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Sambal Taichan</span>
          </label>
          <label class="flex items-center gap-gutter-sm cursor-pointer">
            <input type="checkbox" checked class="w-5 h-5 rounded-sm text-primary border-outline-strong focus:ring-primary">
            <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Jeruk Nipis</span>
          </label>
          <label class="flex items-center gap-gutter-sm cursor-pointer">
            <input type="checkbox" checked class="w-5 h-5 rounded-sm text-primary border-outline-strong focus:ring-primary">
            <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Bumbu Asin</span>
          </label>
          <label class="flex items-center gap-gutter-sm cursor-pointer">
            <input type="checkbox" class="w-5 h-5 rounded-sm text-primary border-outline-strong focus:ring-primary">
            <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Bawang Goreng</span>
          </label>
        </div>
      </section>

      <!-- Section 3: Customer & Payment Section -->
      <section class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <h2 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Pemesan &amp; Pembayaran</h2>

        <div class="flex flex-col gap-gutter-sm">
          <label for="cust-name" class="font-label text-label-md text-on-surface-muted">Nama Pemesan / Driver</label>
          <input id="cust-name" type="text" value="Raka" class="w-full px-gutter-md py-gutter-sm rounded border border-outline bg-background text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary">
        </div>

        <div class="flex flex-col gap-gutter-sm">
          <label for="cust-wa" class="font-label text-label-md text-on-surface-muted">Nomor WhatsApp (Opsional untuk kirim link antrean)</label>
          <input id="cust-wa" type="tel" placeholder="0812-xxxx-xxxx" class="w-full px-gutter-md py-gutter-sm rounded border border-outline bg-background text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary">
        </div>

        <!-- Payment Method Selector Cards -->
        <div class="flex flex-col gap-gutter-xs">
          <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Metode Pembayaran</span>
          <div class="grid grid-cols-1 gap-gutter-sm">
            <button type="button" onclick="selectPayMethod(this)" class="pay-method-btn flex items-center justify-between p-gutter-md rounded border border-outline bg-background text-on-surface text-left transition-colors duration-tap-feedback">
              <span class="flex items-center gap-gutter-sm font-headline text-label-lg">
                <span class="material-symbols-outlined text-[20px] text-on-surface-muted" aria-hidden="true">payments</span>
                Tunai di Kasir
              </span>
            </button>
            <button type="button" onclick="selectPayMethod(this)" class="pay-method-btn flex items-center justify-between p-gutter-md rounded border-2 border-primary bg-primary-soft text-on-surface text-left transition-colors duration-tap-feedback">
              <span class="flex items-center gap-gutter-sm font-headline text-label-lg">
                <span class="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">qr_code_2</span>
                QRIS
              </span>
              <span class="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">check_circle</span>
            </button>
            <button type="button" onclick="selectPayMethod(this)" class="pay-method-btn flex items-center justify-between p-gutter-md rounded border border-outline bg-background text-on-surface text-left transition-colors duration-tap-feedback">
              <span class="flex items-center gap-gutter-sm font-headline text-label-lg">
                <span class="material-symbols-outlined text-[20px] text-on-surface-muted" aria-hidden="true">link</span>
                Kirim Link Sandbox (Midtrans/Xendit)
              </span>
            </button>
          </div>
        </div>

        <!-- Payment Status Toggle -->
        <div class="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline">
          <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted">Status Bayar</span>
          <div class="inline-flex p-gutter-xs rounded bg-surface-muted border border-outline gap-gutter-xs">
            <button type="button" onclick="selectPayStatus(this, &#39;unpaid&#39;)" class="pay-status-btn px-gutter-md py-gutter-xs rounded-sm text-on-surface-muted font-headline text-label-md transition-colors duration-tap-feedback">Belum Bayar</button>
            <button type="button" onclick="selectPayStatus(this, &#39;paid&#39;)" class="pay-status-btn px-gutter-md py-gutter-xs rounded-sm bg-status-siap-bg text-on-status-siap-bg font-headline text-label-md transition-colors duration-tap-feedback">Lunas</button>
          </div>
        </div>
      </section>

      <!-- Section 4: Price Breakdown & Action Footer -->
      <section class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <div class="flex items-center justify-between">
          <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted">Subtotal</span>
          <span id="subtotal-val" class="font-headline text-title-sm text-on-surface tabular-nums">Rp 69.000</span>
        </div>
        <div class="pt-gutter-sm border-t border-outline flex items-center justify-between">
          <span data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Total Pembayaran</span>
          <span id="total-val" data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">Rp 69.000</span>
        </div>

        <div class="flex flex-col gap-gutter-sm pt-gutter-xs">
          <button data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" class="w-full inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-lg py-gutter-md rounded bg-primary text-on-primary shadow-sm hover:bg-secondary transition-colors duration-tap-feedback">
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Konfirmasi &amp; Dapatkan Nomor Antrean</span>
          </button>

          <button data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" class="w-full inline-flex items-center justify-center gap-gutter-sm min-h-11 px-gutter-lg py-gutter-sm rounded bg-surface text-on-surface border border-outline-strong hover:bg-surface-muted transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">qr_code_2</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Tampilkan QR Antrean Pembeli</span>
          </button>
        </div>
      </section>

    </main>
  </div>

  <script>
    const items = {
      crispy: { price: 28000, qty: 2 },
      lontong: { price: 5000, qty: 1 },
      jeruk: { price: 8000, qty: 1 }
    };

    function formatRp(n) {
      return 'Rp ' + n.toLocaleString('id-ID');
    }

    function recalc() {
      const total = items.crispy.price * items.crispy.qty + items.lontong.price * items.lontong.qty + items.jeruk.price * items.jeruk.qty;
      document.getElementById('subtotal-val').textContent = formatRp(total);
      document.getElementById('total-val').textContent = formatRp(total);
    }

    function stepItem(key, delta) {
      items[key].qty = Math.max(0, items[key].qty + delta);
      document.getElementById('qty-' + key).textContent = items[key].qty;
      document.getElementById('label-qty-' + key).textContent = items[key].qty;
      document.getElementById('price-' + key).textContent = formatRp(items[key].price * items[key].qty);
      recalc();
    }

    function removeItem(key) {
      items[key].qty = 0;
      document.getElementById('row-' + key).classList.add('hidden');
      recalc();
    }

    function selectSpice(btn) {
      document.querySelectorAll('.spice-chip').forEach(el => {
        el.className = 'spice-chip min-h-10 px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-on-surface border border-outline font-headline text-label-md transition-colors duration-tap-feedback';
      });
      btn.className = 'spice-chip min-h-10 px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary font-headline text-label-md transition-colors duration-tap-feedback';
    }

    function toggleSambal(btn) {
      const isOn = btn.getAttribute('aria-checked') === 'true';
      btn.setAttribute('aria-checked', String(!isOn));
      if (isOn) {
        btn.className = 'inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-on-surface-muted font-headline text-label-md transition-colors duration-tap-feedback';
        btn.innerHTML = '<span>OFF</span>';
      } else {
        btn.className = 'inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md py-gutter-xs rounded-full bg-status-siap-bg text-on-status-siap-bg font-headline text-label-md transition-colors duration-tap-feedback';
        btn.innerHTML = '<span class="material-symbols-outlined text-[16px]" aria-hidden="true">check_circle</span><span>ON</span>';
      }
    }

    function selectPayMethod(btn) {
      document.querySelectorAll('.pay-method-btn').forEach(el => {
        el.className = 'pay-method-btn flex items-center justify-between p-gutter-md rounded border border-outline bg-background text-on-surface text-left transition-colors duration-tap-feedback';
        const chk = el.querySelector('.check-mark');
        if (chk) chk.remove();
      });
      btn.className = 'pay-method-btn flex items-center justify-between p-gutter-md rounded border-2 border-primary bg-primary-soft text-on-surface text-left transition-colors duration-tap-feedback';
    }

    function selectPayStatus(btn, type) {
      document.querySelectorAll('.pay-status-btn').forEach(el => {
        el.className = 'pay-status-btn px-gutter-md py-gutter-xs rounded-sm text-on-surface-muted font-headline text-label-md transition-colors duration-tap-feedback';
      });
      btn.className = type === 'paid'
        ? 'pay-status-btn px-gutter-md py-gutter-xs rounded-sm bg-status-siap-bg text-on-status-siap-bg font-headline text-label-md transition-colors duration-tap-feedback'
        : 'pay-status-btn px-gutter-md py-gutter-xs rounded-sm bg-status-antre-bg text-on-status-antre-bg font-headline text-label-md transition-colors duration-tap-feedback';
    }
  </script>


</body></html>

<!-- Detail Pemesanan & Konfirmasi - Web -->
<!DOCTYPE html><html lang="id"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Detail Pemesanan &amp; Konfirmasi - Web — Taichan Kating</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#E80000',
        'on-primary': '#FFFFFF',
        'primary-soft': '#FFEDEA',
        'on-primary-soft': '#930100',
        'secondary': '#DE1819',
        'on-secondary': '#FFFFFF',
        'butter-cream': '#FCD695',
        'on-butter-cream': '#271900',
        'charcoal': '#121212',
        'on-charcoal': '#FFFFFF',
        'background': '#F8FAFC',
        'on-background': '#121212',
        'surface': '#FFFFFF',
        'on-surface': '#121212',
        'surface-muted': '#F1F5F9',
        'on-surface-muted': '#475569',
        'outline': '#E2E8F0',
        'outline-strong': '#CBD5E1',
        'status-antre': '#F59E0B',
        'on-status-antre': '#121212',
        'status-antre-bg': '#FEF3C7',
        'on-status-antre-bg': '#78350F',
        'status-diproses': '#2563EB',
        'on-status-diproses': '#FFFFFF',
        'status-diproses-bg': '#DBEAFE',
        'on-status-diproses-bg': '#1E40AF',
        'status-siap': '#10B981',
        'on-status-siap': '#121212',
        'status-siap-bg': '#D1FAE5',
        'on-status-siap-bg': '#065F46',
        'status-selesai': '#64748B',
        'on-status-selesai': '#FFFFFF',
        'status-selesai-bg': '#F1F5F9',
        'on-status-selesai-bg': '#334155',
      },
      borderRadius: {
        'sm': '8px',
        'DEFAULT': '12px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '24px',
        'section': '32px',
        'page-margin': '16px',
      },
      fontFamily: {
        'display': ['"Plus Jakarta Sans"', 'sans-serif'],
        'headline': ['"Plus Jakarta Sans"', 'sans-serif'],
        'title': ['"Plus Jakarta Sans"', 'sans-serif'],
        'body': ['"Instrument Sans"', 'sans-serif'],
        'label': ['"Instrument Sans"', 'sans-serif'],
        'mono': ['"Spline Sans Mono"', 'monospace'],
      },
      fontSize: {
        'display-xl': ['56px', { lineHeight: '60px', letterSpacing: '-1.5px', fontWeight: '800' }],
        'display-xl-mobile': ['32px', { lineHeight: '36px', letterSpacing: '-0.75px', fontWeight: '800' }],
        'headline-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.4px', fontWeight: '800' }],
        'headline-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'title-sm': ['16px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '500' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '600' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '600' }],
      },
      transitionDuration: {
        'tap-feedback': '100ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'tap-feedback': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'tap-feedback': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&amp;family=Plus+Jakarta+Sans:wght@600;700;800&amp;family=Spline+Sans+Mono:wght@600&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }
  </style>
</head>
<body class="bg-background text-on-background font-body antialiased">
  <div class="min-h-[1024px] flex flex-col" data-stitch-vh="min-h-[1024px]===min-h-screen">

    <!-- Contextual Desktop Header -->
    <header class="sticky top-0 z-30 bg-charcoal text-on-charcoal border-b border-outline-strong/20">
      <div class="max-w-[1440px] mx-auto px-gutter-xl h-16 flex items-center justify-between gap-gutter-lg">
        <div class="flex items-center gap-gutter-md">
          <a href="../kasir-pos-web/InputPesananKasirWeb.html" class="inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md rounded-full bg-surface/10 text-on-charcoal hover:bg-surface/20 transition-colors duration-tap-feedback">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            <span data-design-text-token="label-lg" class="font-headline text-label-lg">Kembali ke Kasir</span>
          </a>
          <h1 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-charcoal">Detail Pemesanan</h1>
        </div>

        <div class="flex items-center gap-gutter-md">
          <span class="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-butter-cream text-on-butter-cream font-headline text-label-md">Bungkus</span>
          <span data-design-text-token="body-md" class="font-body text-body-md text-outline-strong">Taichan Kating • Dramaga</span>
        </div>
      </div>
    </header>

    <!-- Main 2-Column Desktop Task-Flow Layout -->
    <main class="flex-1 max-w-[1440px] w-full mx-auto px-gutter-xl py-gutter-xl grid grid-cols-12 gap-gutter-xl items-start">

      <!-- Left Column (7 cols): Itemized Customization + Takeaway Condiment Checklist -->
      <section class="col-span-7 flex flex-col gap-gutter-lg">
        <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface">Daftar Menu &amp; Kustomisasi</h2>

        <!-- Card 1: Taichan Crispy (2x) -->
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header class="flex items-center justify-between gap-gutter-sm">
            <div class="flex items-center gap-gutter-sm">
              <h3 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Taichan Crispy (2x)</h3>
              <span class="px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-label text-label-md">Viral</span>
            </div>
            <span data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface tabular-nums">Rp 56.000</span>
          </header>

          <div class="flex flex-wrap items-center justify-between gap-gutter-md">
            <div class="flex flex-col gap-gutter-xs">
              <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Level Pedas</span>
              <div class="flex flex-wrap gap-gutter-xs" role="group" aria-label="Level Pedas">
                <button type="button" onclick="selectSpice(this)" class="spice-chip min-h-10 px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-on-surface border border-outline font-headline text-label-md transition-colors duration-tap-feedback">Tidak Pedas</button>
                <button type="button" onclick="selectSpice(this)" class="spice-chip min-h-10 px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-on-surface border border-outline font-headline text-label-md transition-colors duration-tap-feedback">Sedang</button>
                <button type="button" onclick="selectSpice(this)" class="spice-chip min-h-10 px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary font-headline text-label-md transition-colors duration-tap-feedback">Pedas</button>
                <button type="button" onclick="selectSpice(this)" class="spice-chip min-h-10 px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-on-surface border border-outline font-headline text-label-md transition-colors duration-tap-feedback">Extra Pedas</button>
              </div>
            </div>

            <div class="flex items-center gap-gutter-sm">
              <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Sambal Dipisah</span>
              <button type="button" role="switch" aria-checked="true" onclick="toggleSambal(this)" class="inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md py-gutter-xs rounded-full bg-status-siap-bg text-on-status-siap-bg font-headline text-label-md transition-colors duration-tap-feedback">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">check_circle</span>
                <span>ON</span>
              </button>
            </div>
          </div>

          <div>
            <label for="note-crispy-web" class="sr-only">Catatan menu</label>
            <input id="note-crispy-web" type="text" value="Catatan: Goreng agak garing" class="w-full px-gutter-md py-gutter-sm rounded border border-outline bg-background text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary">
          </div>
        </article>

        <!-- Card 2: Lontong & Es Jeruk -->
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col divide-y divide-outline">
          <div id="row-lontong" class="pb-gutter-md flex items-center justify-between gap-gutter-md">
            <div class="flex flex-col">
              <span class="font-headline text-title-sm text-on-surface">Lontong (<span id="label-qty-lontong" class="tabular-nums">1</span>x)</span>
              <span id="price-lontong" class="font-body text-body-md text-on-surface-muted tabular-nums">Rp 5.000</span>
            </div>
            <div class="flex items-center gap-gutter-md">
              <div class="flex items-center gap-gutter-xs">
                <button type="button" onclick="stepItem(&#39;lontong&#39;, -1)" aria-label="Kurangi Lontong" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
                </button>
                <span id="qty-lontong" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[24px] text-center">1</span>
                <button type="button" onclick="stepItem(&#39;lontong&#39;, 1)" aria-label="Tambah Lontong" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
                </button>
              </div>
              <button type="button" onclick="removeItem(&#39;lontong&#39;)" aria-label="Hapus Lontong" class="w-9 h-9 rounded-full text-on-surface-muted hover:text-primary hover:bg-primary-soft flex items-center justify-center">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
              </button>
            </div>
          </div>

          <div id="row-jeruk" class="pt-gutter-md flex items-center justify-between gap-gutter-md">
            <div class="flex flex-col">
              <span class="font-headline text-title-sm text-on-surface">Es Jeruk (<span id="label-qty-jeruk" class="tabular-nums">1</span>x)</span>
              <span id="price-jeruk" class="font-body text-body-md text-on-surface-muted tabular-nums">Rp 8.000</span>
            </div>
            <div class="flex items-center gap-gutter-md">
              <div class="flex items-center gap-gutter-xs">
                <button type="button" onclick="stepItem(&#39;jeruk&#39;, -1)" aria-label="Kurangi Es Jeruk" class="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center hover:bg-outline">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">remove</span>
                </button>
                <span id="qty-jeruk" class="font-headline text-title-sm text-on-surface tabular-nums min-w-[24px] text-center">1</span>
                <button type="button" onclick="stepItem(&#39;jeruk&#39;, 1)" aria-label="Tambah Es Jeruk" class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
                </button>
              </div>
              <button type="button" onclick="removeItem(&#39;jeruk&#39;)" aria-label="Hapus Es Jeruk" class="w-9 h-9 rounded-full text-on-surface-muted hover:text-primary hover:bg-primary-soft flex items-center justify-center">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
              </button>
            </div>
          </div>
        </article>

        <!-- Takeaway Condiment Checklist -->
        <section class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div class="flex items-center justify-between">
            <h2 data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Checklist Bumbu Bungkus</h2>
            <span class="px-gutter-sm py-0.5 rounded-full bg-butter-cream text-on-butter-cream font-label text-label-md">Otomatis untuk Bungkus</span>
          </div>
          <div class="grid grid-cols-4 gap-gutter-md">
            <label class="flex items-center gap-gutter-sm cursor-pointer">
              <input type="checkbox" checked class="w-4 h-4 rounded-sm text-primary border-outline-strong focus:ring-primary">
              <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Sambal Taichan</span>
            </label>
            <label class="flex items-center gap-gutter-sm cursor-pointer">
              <input type="checkbox" checked class="w-4 h-4 rounded-sm text-primary border-outline-strong focus:ring-primary">
              <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Jeruk Nipis</span>
            </label>
            <label class="flex items-center gap-gutter-sm cursor-pointer">
              <input type="checkbox" checked class="w-4 h-4 rounded-sm text-primary border-outline-strong focus:ring-primary">
              <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Bumbu Asin</span>
            </label>
            <label class="flex items-center gap-gutter-sm cursor-pointer">
              <input type="checkbox" class="w-4 h-4 rounded-sm text-primary border-outline-strong focus:ring-primary">
              <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface">Bawang Goreng</span>
            </label>
          </div>
        </section>
      </section>

      <!-- Right Column (5 cols, sticky): Customer, Payment & Price Breakdown -->
      <aside class="col-span-5 sticky top-24 flex flex-col gap-gutter-lg">
        <div class="bg-surface text-on-surface rounded-lg border border-outline p-gutter-lg shadow-lg flex flex-col gap-gutter-md">
          <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-on-surface">Pemesan &amp; Pembayaran</h2>

          <div class="grid grid-cols-2 gap-gutter-md">
            <div class="flex flex-col gap-gutter-xs">
              <label for="cust-name-web" class="font-label text-label-md text-on-surface-muted">Nama Pemesan</label>
              <input id="cust-name-web" type="text" value="Raka" class="w-full px-gutter-md py-gutter-sm rounded border border-outline bg-background text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary">
            </div>
            <div class="flex flex-col gap-gutter-xs">
              <label for="cust-wa-web" class="font-label text-label-md text-on-surface-muted">No. WhatsApp (Opsional)</label>
              <input id="cust-wa-web" type="tel" placeholder="0812-xxxx-xxxx" class="w-full px-gutter-md py-gutter-sm rounded border border-outline bg-background text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary">
            </div>
          </div>

          <!-- Payment Method Selector Cards -->
          <div class="flex flex-col gap-gutter-xs">
            <span data-design-text-token="label-md" class="font-label text-label-md text-on-surface-muted">Metode Pembayaran</span>
            <div class="flex flex-col gap-gutter-sm">
              <button type="button" onclick="selectPayMethod(this)" class="pay-method-btn flex items-center justify-between p-gutter-md rounded border border-outline bg-background text-on-surface text-left transition-colors duration-tap-feedback">
                <span class="flex items-center gap-gutter-sm font-headline text-label-lg">
                  <span class="material-symbols-outlined text-[20px] text-on-surface-muted" aria-hidden="true">payments</span>
                  Tunai di Kasir
                </span>
              </button>
              <button type="button" onclick="selectPayMethod(this)" class="pay-method-btn flex items-center justify-between p-gutter-md rounded border-2 border-primary bg-primary-soft text-on-surface text-left transition-colors duration-tap-feedback">
                <span class="flex items-center gap-gutter-sm font-headline text-label-lg">
                  <span class="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">qr_code_2</span>
                  QRIS
                </span>
                <span class="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">check_circle</span>
              </button>
              <button type="button" onclick="selectPayMethod(this)" class="pay-method-btn flex items-center justify-between p-gutter-md rounded border border-outline bg-background text-on-surface text-left transition-colors duration-tap-feedback">
                <span class="flex items-center gap-gutter-sm font-headline text-label-lg">
                  <span class="material-symbols-outlined text-[20px] text-on-surface-muted" aria-hidden="true">link</span>
                  Kirim Link Sandbox (Midtrans/Xendit)
                </span>
              </button>
            </div>
          </div>

          <!-- Payment Status Toggle -->
          <div class="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline">
            <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted">Status Bayar</span>
            <div class="inline-flex p-gutter-xs rounded bg-surface-muted border border-outline gap-gutter-xs">
              <button type="button" onclick="selectPayStatus(this, &#39;unpaid&#39;)" class="pay-status-btn px-gutter-md py-gutter-xs rounded-sm text-on-surface-muted font-headline text-label-md transition-colors duration-tap-feedback">Belum Bayar</button>
              <button type="button" onclick="selectPayStatus(this, &#39;paid&#39;)" class="pay-status-btn px-gutter-md py-gutter-xs rounded-sm bg-status-siap-bg text-on-status-siap-bg font-headline text-label-md transition-colors duration-tap-feedback">Lunas</button>
            </div>
          </div>

          <!-- Price Breakdown -->
          <div class="pt-gutter-md border-t border-outline flex flex-col gap-gutter-sm">
            <div class="flex items-center justify-between">
              <span data-design-text-token="body-md" class="font-body text-body-md text-on-surface-muted">Subtotal</span>
              <span id="subtotal-val" class="font-headline text-title-sm text-on-surface tabular-nums">Rp 69.000</span>
            </div>
            <div class="flex items-center justify-between">
              <span data-design-text-token="title-sm" class="font-headline text-title-sm text-on-surface">Total Pembayaran</span>
              <span id="total-val" data-design-text-token="headline-lg" class="font-headline text-headline-lg text-on-surface tabular-nums">Rp 69.000</span>
            </div>
          </div>

          <!-- Action Buttons -->
          <div class="flex flex-col gap-gutter-sm pt-gutter-xs">
            <button data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" class="w-full inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-lg py-gutter-md rounded bg-primary text-on-primary shadow-sm hover:bg-secondary transition-colors duration-tap-feedback">
              <span data-design-text-token="label-lg" class="font-headline text-label-lg">Konfirmasi &amp; Dapatkan Nomor Antrean</span>
            </button>

            <button data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" class="w-full inline-flex items-center justify-center gap-gutter-sm min-h-11 px-gutter-lg py-gutter-sm rounded bg-surface text-on-surface border border-outline-strong hover:bg-surface-muted transition-colors duration-tap-feedback">
              <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">qr_code_2</span>
              <span data-design-text-token="label-lg" class="font-headline text-label-lg">Tampilkan QR Antrean Pembeli</span>
            </button>
          </div>
        </div>
      </aside>

    </main>
  </div>

  <script>
    const items = {
      crispy: { price: 28000, qty: 2 },
      lontong: { price: 5000, qty: 1 },
      jeruk: { price: 8000, qty: 1 }
    };

    function formatRp(n) {
      return 'Rp ' + n.toLocaleString('id-ID');
    }

    function recalc() {
      const total = items.crispy.price * items.crispy.qty + items.lontong.price * items.lontong.qty + items.jeruk.price * items.jeruk.qty;
      document.getElementById('subtotal-val').textContent = formatRp(total);
      document.getElementById('total-val').textContent = formatRp(total);
    }

    function stepItem(key, delta) {
      items[key].qty = Math.max(0, items[key].qty + delta);
      document.getElementById('qty-' + key).textContent = items[key].qty;
      document.getElementById('label-qty-' + key).textContent = items[key].qty;
      document.getElementById('price-' + key).textContent = formatRp(items[key].price * items[key].qty);
      recalc();
    }

    function removeItem(key) {
      items[key].qty = 0;
      document.getElementById('row-' + key).classList.add('hidden');
      recalc();
    }

    function selectSpice(btn) {
      document.querySelectorAll('.spice-chip').forEach(el => {
        el.className = 'spice-chip min-h-10 px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-on-surface border border-outline font-headline text-label-md transition-colors duration-tap-feedback';
      });
      btn.className = 'spice-chip min-h-10 px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary font-headline text-label-md transition-colors duration-tap-feedback';
    }

    function toggleSambal(btn) {
      const isOn = btn.getAttribute('aria-checked') === 'true';
      btn.setAttribute('aria-checked', String(!isOn));
      if (isOn) {
        btn.className = 'inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-on-surface-muted font-headline text-label-md transition-colors duration-tap-feedback';
        btn.innerHTML = '<span>OFF</span>';
      } else {
        btn.className = 'inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md py-gutter-xs rounded-full bg-status-siap-bg text-on-status-siap-bg font-headline text-label-md transition-colors duration-tap-feedback';
        btn.innerHTML = '<span class="material-symbols-outlined text-[16px]" aria-hidden="true">check_circle</span><span>ON</span>';
      }
    }

    function selectPayMethod(btn) {
      document.querySelectorAll('.pay-method-btn').forEach(el => {
        el.className = 'pay-method-btn flex items-center justify-between p-gutter-md rounded border border-outline bg-background text-on-surface text-left transition-colors duration-tap-feedback';
      });
      btn.className = 'pay-method-btn flex items-center justify-between p-gutter-md rounded border-2 border-primary bg-primary-soft text-on-surface text-left transition-colors duration-tap-feedback';
    }

    function selectPayStatus(btn, type) {
      document.querySelectorAll('.pay-status-btn').forEach(el => {
        el.className = 'pay-status-btn px-gutter-md py-gutter-xs rounded-sm text-on-surface-muted font-headline text-label-md transition-colors duration-tap-feedback';
      });
      btn.className = type === 'paid'
        ? 'pay-status-btn px-gutter-md py-gutter-xs rounded-sm bg-status-siap-bg text-on-status-siap-bg font-headline text-label-md transition-colors duration-tap-feedback'
        : 'pay-status-btn px-gutter-md py-gutter-xs rounded-sm bg-status-antre-bg text-on-status-antre-bg font-headline text-label-md transition-colors duration-tap-feedback';
    }
  </script>


</body></html>
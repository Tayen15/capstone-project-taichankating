# Alur aplikasi dan peran DS

Diagram Mermaid untuk README, laporan, dan presentasi. GitHub menampilkannya langsung; untuk gambar, salin blok ke [mermaid.live](https://mermaid.live) lalu ekspor PNG/SVG.

## 1. Peran Data Science ke semua role

DS menjadi satu sumber data dan definisi angka, supaya kasir, dasbor, AI, dan notebook menghitung omzet dengan cara yang sama.

```mermaid
flowchart TB
  SRC["Sumber nyata<br/>menu, harga, jam buka, kanal"]
  APP["Data aplikasi<br/>transaksi nyata (setelah dipakai warung)"]
  DS["Data Science<br/>generate_data.py, notebook, definisi angka"]
  FS["Full-Stack<br/>seed database, test laporan"]
  AI["Gen AI<br/>menu, FAQ, dataset intent"]
  OW["Owner UMKM<br/>rekap, dasbor, rekomendasi"]

  SRC --> DS
  APP -.-> DS
  DS --> FS
  DS --> AI
  DS --> OW
```

| Role       | Dari DS                                                             | Di repo                                                            |
| ---------- | ------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Full-Stack | Data awal database, angka acuan untuk test laporan                  | `ds/data/*.csv` (`bun run db:seed`), `ds/output/*.csv` (test API)  |
| Gen AI     | Menu untuk latih/uji model, FAQ, dataset chat berlabel intent (T24) | `ds/data/menus.csv`; FAQ dan T24 menyusul                          |
| Owner UMKM | Jawaban pertanyaan bisnis dan rekomendasi                           | Kesimpulan notebook, halaman `/rekap` (T36) dan `/dasbor` (T37)    |
| Semua role | Definisi omzet, pesanan, rata-rata transaksi                        | [`api-contract.md#definisi-angka`](api-contract.md#definisi-angka) |

## 2. User flow satu pesanan

```mermaid
flowchart LR
  A["Pembeli pesan<br/>di warung atau WhatsApp"] --> B["Kasir catat<br/>/kasir, dapat nomor antrean"]
  B --> C["Dapur memasak<br/>/dapur: antre → diproses → siap"]
  C --> D["Pembeli ambil<br/>pantau /antrean dan /layar"]
  D --> E["Bayar, selesai<br/>tunai atau QRIS"]
  E --> F["Owner cek rekap<br/>/rekap dan /dasbor"]

  classDef pembeli fill:#E1F5EE,stroke:#0F6E56,color:#085041
  classDef staf fill:#EEEDFE,stroke:#534AB7,color:#3C3489
  class A,D pembeli
  class B,C,E,F staf
```

Pembayaran bisa dicatat di kasir saat memesan atau belakangan di dapur. Pesanan hanya bisa ditandai `selesai` kalau sudah `lunas`.

## 3. Sequence diagram

```mermaid
sequenceDiagram
  actor P as Pembeli
  participant K as Kasir (/kasir)
  participant D as Dapur (/dapur)
  participant A as API
  participant DB as Postgres
  actor O as Owner
  participant DS as DS (notebook)

  P->>K: Pesan menu
  K->>A: POST /v1/orders
  A->>DB: Simpan, hitung harga, beri nomor antrean
  A-->>K: Pesanan + nomor antrean
  K-->>P: Nomor + link /antrean?order=id
  loop Tiap 5 detik
    D->>A: GET /v1/orders?date=hari ini
    P->>A: GET /v1/queue/{id}
  end
  D->>A: PATCH /v1/orders/{id}/status (diproses, siap)
  A-->>P: Posisi dan status berubah
  D->>A: POST /v1/orders/{id}/payments (tunai/QRIS)
  D->>A: PATCH /v1/orders/{id}/status (selesai)
  O->>A: GET /v1/reports/daily, /v1/reports/summary
  A->>DB: Hitung omzet (definisi sama dengan DS)
  A-->>O: Rekap dan dasbor
  DS->>DB: Ambil transaksi nyata (nanti)
  DS-->>O: Insight dan rekomendasi
```

Catatan:

- Semua halaman hanya bicara ke API; harga dan total dihitung server dari database.
- Polling 5 detik = `LIVE_INTERVAL` di `apps/web/src/lib/query/options.ts`. Belum memakai websocket.
- Langkah `DS ->> DB` adalah rencana. Selama aplikasi belum dipakai di warung, DS memakai data sintetis di `ds/data`.

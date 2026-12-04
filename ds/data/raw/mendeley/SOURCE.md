# Sumber: Anonymous Transactional Dataset (Mendeley Data)

File di folder ini adalah salinan asli, **tidak diubah**:

| File | Isi |
|---|---|
| `Transactions.csv` | Struk kasir (POS): outlet, tanggal, jam, nominal, item, metode bayar |
| `Products.csv` | Daftar produk, varian, kategori, harga |

- Judul: *Anonymous Transactional Dataset*, versi 2
- Penulis: Budiharto dkk. (2026)
- DOI: [10.17632/kcgf45y24m.2](https://doi.org/10.17632/kcgf45y24m.2)
- Lisensi: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Boleh dipakai ulang dan diolah selama sumber disebut.
- Isi: data transaksi asli UMKM F&B multi-outlet di Indonesia, Januari–September 2025.

## Yang dipakai

`ds/prepare_data.py` hanya mengambil outlet `SHOP001`, 2 Jun–28 Jul 2025, jam 17.00–22.59, lalu menggeser tanggal ke 5 Okt 2026 dan jam +1 (jadi 18.00–23.59). Rincian pemetaan item ke menu Taichan Kating ada di docstring skrip itu dan di `../../DATA_DICTIONARY.md`.

## Mengganti data

Kalau sumber ini diganti, perbarui file ini, `ds/README.md` bagian *Sumber data*, lalu jalankan ulang `prepare_data.py` dan notebook.

---
name: sync-ds-data
description: Regenerasi data sintetis dan output DS (ds/generate_data.py + notebook) lalu pastikan laporan API tetap sama. Pakai saat data DS, asumsi, atau definisi rekap berubah.
---

# Sinkron data DS ↔ API

1. `cd ds && python -m venv .venv && .venv/bin/pip install -r requirements.txt nbconvert ipykernel` (Windows: `.venv\Scripts\...`).
2. `python generate_data.py` → menulis `ds/data/*.csv` (sudah LF). Asumsi ada di bagian `ASUMSI` skrip.
3. `jupyter nbconvert --to notebook --execute --inplace analisis_penjualan_taichan_kating.ipynb` → menulis `ds/output/*.csv` dan memperbarui angka di notebook.
4. Di Windows, pandas menulis CRLF. Normalisasi: `sed -i 's/\r$//' ds/output/*.csv`.
5. Dari root: `bun run test`. `apps/api/test/reports.test.ts` mengisi DB dari `ds/data` dan membandingkan endpoint laporan dengan `ds/output`. Kalau rentang tanggal data berubah, sesuaikan tanggal yang di-hardcode di test itu.
6. Perbarui angka di `ds/data/DATA_DICTIONARY.md` (tabel _Asal tiap bagian data_) kalau proporsinya berubah.
7. Kalau definisi angka berubah: ubah `apps/api/src/modules/reports/service.ts`, notebook, dan `docs/api-contract.md#definisi-angka` bersamaan.

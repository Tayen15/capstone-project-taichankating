## Ringkasan

<!-- Apa yang berubah dan kenapa. Tautkan task board, mis. "Menyelesaikan [T36]". -->

## Scope

- [ ] API (`apps/api`)
- [ ] Shared (`packages/shared`)
- [ ] Gen AI (`ai/`)
- [ ] Data Science (`ds/`)
- [ ] Docs / CI / config

## Kontrak

- [ ] Tidak mengubah endpoint, field, atau definisi angka
- [ ] Mengubah kontrak: `docs/openapi.json` sudah di-export, `docs/api-contract.md` diperbarui, tim terdampak sudah diberi tahu

## Checklist

- [ ] Target branch `dev` (atau `main` hanya untuk rilis dari `dev`)
- [ ] `bun run check` lolos (dan `pytest` untuk `ai/`)
- [ ] Ada test untuk perilaku baru / bug yang diperbaiki
- [ ] Tidak ada `.env`, kredensial, atau artefak besar yang ikut ter-commit
- [ ] Endpoint baru/berubah: `bun run openapi:export` (openapi.json + api-reference.md)

## Bukti

<!-- Screenshot UI, contoh respons API, atau hasil evaluasi model -->

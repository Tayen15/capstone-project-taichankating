# Deploy API staging (server asqara, Docker)

Paket berisi image Docker API yang sudah jadi (`linux/amd64`), jadi server **tidak perlu** `git pull`, Bun, atau kode sumber.

```text
taichan-api-staging-<tag>/
├── taichan-api-<tag>.tar.gz          image Docker (docker load)
├── SHA256SUMS                        cek integritas image
├── docker-compose.yml                container: 127.0.0.1:3100 → API, read-only, tanpa hak tambahan
├── .env.example                      template rahasia (salin ke .env)
├── deploy.sh                         load image + up + tunggu healthy (+ rollback)
└── nginx-taichan-api-staging.conf    site nginx (Cloudflare Tunnel → nginx → 127.0.0.1:3100)
```

Alur publik sama dengan layanan lain di server: **Cloudflare Tunnel → nginx :80 → `127.0.0.1:3100`**.

## 1. Buat paket (laptop)

```bash
deploy/api-staging/build-package.sh
scp dist/taichan-api-staging-<tag>.tgz asqara@100.69.80.100:~/server/apps/
```

## 2. Pasang di server (sekali)

```bash
ssh asqara@100.69.80.100
mkdir -p ~/server/apps/taichan-api-staging && cd ~/server/apps/taichan-api-staging
tar -xzf ~/server/apps/taichan-api-staging-<tag>.tgz --strip-components=1   # .env tidak ikut tertimpa
sha256sum -c SHA256SUMS
[ -f .env ] || cp .env.example .env; chmod 600 .env && nano .env   # isi semua nilai (bagian 3)
```

**nginx** (butuh sudo):

```bash
sudo cp nginx-taichan-api-staging.conf /etc/nginx/sites-available/taichan-api-staging.asqara.tech
sudo ln -s /etc/nginx/sites-available/taichan-api-staging.asqara.tech /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

**Cloudflare** (dashboard Zero Trust → Networks → Tunnels → tunnel server ini → Public Hostname):
`taichan-api-staging.asqara.tech` → `HTTP` → `localhost:80` (sama seperti `cms.asqara.tech`).

## 3. Isi `.env`

| Variabel                                     | Isi                                            |
| -------------------------------------------- | ---------------------------------------------- |
| `DATABASE_URL`                               | Supabase session pooler (port 5432) DB staging |
| `AUTH_SECRET`                                | `openssl rand -hex 32`                         |
| `SERVICE_API_KEY`                            | `openssl rand -hex 32` (kalau bot dipakai)     |
| `CORS_ORIGINS`, `PUBLIC_WEB_URL`             | URL front-end staging                          |
| `NGONLENIN_MERCHANT_ID`, `NGONLENIN_API_KEY` | Dashboard Ngonlenin                            |
| `NGONLENIN_WEBHOOK_SECRET`                   | Secret endpoint webhook (langkah 4)            |
| `NGONLENIN_CUSTOMER_EMAIL`                   | Email pembayar default (email nyata)           |

API **menolak start** kalau setelan tidak aman (secret < 32 karakter, provider mock, webhook secret kosong, CORS `*`).

## 4. Webhook Ngonlenin

Dashboard Ngonlenin → Webhooks → Endpoints → tambah:

- URL: `https://taichan-api-staging.asqara.tech/v1/webhooks/ngonlenin`
- Event: `payment.paid`, `payment.expired`
- Salin **secret** ke `NGONLENIN_WEBHOOK_SECRET`.

Status lunas selalu dikonfirmasi ulang ke API Ngonlenin, jadi webhook palsu tidak bisa membuat pesanan lunas. Kalau webhook telat, job tiap 60 detik dan tombol kasir `POST /v1/payments/{id}/sync` mengecek ulang.

## 5. Jalankan

```bash
./deploy.sh                 # load image terbaru + start + tunggu healthy
curl -s https://taichan-api-staging.asqara.tech/health
```

- Docs: `https://taichan-api-staging.asqara.tech/docs`
- Migrasi jalan otomatis saat start (`RUN_MIGRATIONS=true`). DB yang sudah berisi `taichan_kating_full.sql` di-baseline lalu perbaikan baru diterapkan.
- DB baru (kosong): setelah start pertama, isi master data:
  `docker compose run --rm api bun src/db/seed.ts --master-only`
- Ganti password akun uji (`owner`/`kasir1`/`kasir2`, `kating123`) lewat `PATCH /v1/users/{id}` sebelum dipakai.

## Update & rollback

```bash
# update: kirim paket baru ke ~/server/apps, lalu di folder ini:
tar -xzf ~/server/apps/taichan-api-staging-<tag-baru>.tgz --strip-components=1 && ./deploy.sh
# rollback ke image sebelumnya (masih ada di docker):
docker images taichan-api
./deploy.sh <tag-lama>
docker logs -f taichan-api-staging      # log
```

## Uji pembayaran asli

1. Login owner → buat pesanan (`POST /v1/orders`) → `POST /v1/orders/{id}/payments { "method": "gateway" }`.
2. Bayar QRIS (`qrContent`) dengan nominal kecil.
3. Cek pesanan `paid: true`; webhook tercatat di `payment_events`. Masalah apa pun muncul di `GET /v1/payments/issues`.

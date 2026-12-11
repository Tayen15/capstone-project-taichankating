# Deploy analytics staging (ds/api, server asqara, Docker)

Layanan analytics (`ds/api`, FastAPI) untuk dasbor penjual. **Hanya membaca** database yang sama dengan API, dan **butuh login owner** memakai token dari API utama (`POST /v1/auth/login`).

```text
taichan-analytics-staging-<tag>/
├── taichan-analytics-<tag>.tar.gz          image Docker linux/amd64
├── SHA256SUMS
├── docker-compose.yml                      127.0.0.1:3101 → analytics, read-only, tanpa hak tambahan
├── .env.example
├── deploy.sh                               load + up + tunggu healthy (+ rollback)
└── nginx-taichan-analytics-staging.conf    Cloudflare Tunnel → nginx → 127.0.0.1:3101 (hanya GET)
```

## 1. Buat & kirim paket (laptop)

```bash
deploy/analytics-staging/build-package.sh
scp dist/taichan-analytics-staging-<tag>.tgz asqara@100.69.80.100:~/server/apps/
```

## 2. Pasang (server)

```bash
mkdir -p ~/server/apps/taichan-analytics-staging && cd ~/server/apps/taichan-analytics-staging
tar -xzf ~/server/apps/taichan-analytics-staging-<tag>.tgz --strip-components=1
sha256sum -c SHA256SUMS
[ -f .env ] || cp .env.example .env; chmod 600 .env && nano .env
```

| Variabel                 | Isi                                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `ANALYTICS_DATABASE_URL` | Database yang sama dengan API (`DATABASE_URL` di `../taichan-api-staging/.env`). Lebih aman: user Postgres read-only |
| `AUTH_SECRET`            | **Sama persis** dengan `AUTH_SECRET` API staging                                                                     |
| `ANALYTICS_ROLES`        | `owner` (default)                                                                                                    |
| `CORS_ORIGINS`           | Origin front-end (bukan `*`)                                                                                         |

nginx (sudo) & Cloudflare:

```bash
sudo cp nginx-taichan-analytics-staging.conf /etc/nginx/sites-available/taichan-analytics-staging.asqara.tech
sudo ln -s /etc/nginx/sites-available/taichan-analytics-staging.asqara.tech /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

Cloudflare Zero Trust → Tunnels → tunnel server ini → Public Hostname:
`taichan-analytics-staging.asqara.tech` → `HTTP` → `localhost:80`.

## 3. Jalankan & cek

```bash
./deploy.sh
curl -s https://taichan-analytics-staging.asqara.tech/health
TOKEN=$(curl -s -X POST https://taichan-api-staging.asqara.tech/v1/auth/login \
  -H 'content-type: application/json' -d '{"username":"owner","password":"…"}' | jq -r .token)
curl -s -H "Authorization: Bearer $TOKEN" https://taichan-analytics-staging.asqara.tech/v1/analytics/overview
```

Docs: `https://taichan-analytics-staging.asqara.tech/docs` (klik **Authorize**, tempel token).

## Update & rollback

```bash
tar -xzf ~/server/apps/taichan-analytics-staging-<tag-baru>.tgz --strip-components=1 && ./deploy.sh
docker images taichan-analytics && ./deploy.sh <tag-lama>      # rollback
docker logs -f taichan-analytics-staging
```

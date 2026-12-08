# Bot WhatsApp / Telegram (`bot/`, T26)

Bot pemesanan Taichan Kating. Menerima chat pembeli lewat **WhatsApp Cloud API** (nomor uji), memanggil layanan AI (`ai/`), lalu membuat pesanan di API utama. **Telegram** tersedia sebagai kanal cadangan dengan alur yang sama (risiko di Project Plan). FastAPI, Python 3.11+.

Kontrak: [`docs/api-contract.md#bot-telegram--whatsapp-t35`](../docs/api-contract.md#bot-telegram--whatsapp-t35).

```text
WhatsApp / Telegram ─► bot (webhook) ─► ai/ POST /v1/intent
                                       └► ai/ POST /v1/extract-order (Gemini + cadangan aturan)
                         │
                         └► API utama: GET /v1/menus, POST /v1/orders, GET /v1/queue/{id}
                            (BACKEND_MODE=mock: tiruan di memori, belum butuh API/DB)
```

## Alur percakapan

| Pesan pembeli                                 | Balasan                                                                                              |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Sapaan (`halo min`)                           | Salam + contoh cara pesan                                                                            |
| `menu`, tanya menu/harga                      | Daftar menu + harga dari `GET /v1/menus`                                                             |
| Tanya jam buka                                | 18.00–23.59 WIB                                                                                      |
| Pesanan (`crispy 2 pedes, es teh 2, bungkus`) | Ringkasan item, level pedas, jenis pesanan, perkiraan total, minta balas **YA** / **BATAL**          |
| `YA`                                          | `POST /v1/orders` (`source: whatsapp`), balas nomor antrean, kode, total, link `/antrean?order=<id>` |
| `cek antrean`                                 | Status + jumlah pesanan di depan (`GET /v1/queue/{id}`)                                              |
| Menu tidak ada (`bakso urat`)                 | "Maaf, _bakso urat_ tidak ada di menu kami"                                                          |
| Di luar konteks                               | Ditolak dengan sopan (intent `di_luar_konteks` **atau** Gemini `outOfScope`)                         |
| Gambar/stiker/voice note                      | "Hanya bisa membaca pesan teks"                                                                      |

Draf pesanan kedaluwarsa setelah 20 menit (`PENDING_TTL_S`), jadi "ok" yang dikirim belakangan tidak membuat pesanan. Pesan dari satu chat diproses berurutan, jadi "ya" dua kali tidak membuat pesanan dobel.

Kalau layanan AI mati: pesan error yang jelas. Kalau API utama mati saat konfirmasi: pesanan tetap disimpan sebagai draf, pembeli bisa balas **YA** lagi.

Nama di antrean memakai `WA ••1234` (4 digit terakhir), bukan nama profil/nomor lengkap, supaya tidak menyimpan data pribadi.

## Menjalankan lokal

```bash
# Terminal 1: layanan AI
cd ai && uvicorn app.main:app --port 8000

# Terminal 2: bot
cd bot
python -m venv .venv && . .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                               # isi token (lihat di bawah)
uvicorn app.main:app --reload --port 8080 --env-file .env
pytest && ruff check .
```

Meta butuh URL **HTTPS publik** untuk webhook. Untuk lokal pakai tunnel, mis. `cloudflared tunnel --url http://localhost:8080` atau `ngrok http 8080`, lalu pakai URL-nya + `/webhook/whatsapp`.

## Setup WhatsApp Cloud API (dikerjakan sendiri, sekali)

1. Masuk [developers.facebook.com](https://developers.facebook.com) dengan akun Facebook, daftar sebagai developer.
2. **Create App** → use case **"Connect with customers through WhatsApp"** (tipe Business). Kalau diminta, buat/ pilih Business Portfolio.
3. Menu **WhatsApp → API Setup**:
   - Salin **Phone number ID** nomor uji → `WA_PHONE_NUMBER_ID`.
   - Klik **Generate access token** → `WA_ACCESS_TOKEN` (berlaku 24 jam; untuk demo buat token permanen lewat _System User_ di Business Settings).
   - Di **To**, tambahkan nomor HP penerima uji (maks. 5) dan verifikasi kodenya. Nomor yang belum ditambahkan tidak akan menerima balasan (error `131030`).
4. **App settings → Basic** → salin **App secret** → `WA_APP_SECRET`.
5. Buat string acak sendiri untuk `WA_VERIFY_TOKEN`.
6. Webhook menolak semua POST (401) kalau `WA_APP_SECRET` kosong. Untuk uji lokal tanpa secret, set `WA_SKIP_SIGNATURE=1` (jangan di deploy).
7. Jalankan bot + tunnel, lalu di **WhatsApp → Configuration → Webhook**:
   - Callback URL: `https://<url-tunnel-atau-deploy>/webhook/whatsapp`
   - Verify token: sama dengan `WA_VERIFY_TOKEN` → **Verify and save**.
   - **Webhook fields** → subscribe **messages**.
8. Kirim chat dari HP yang sudah didaftarkan ke nomor uji. Balasan muncul dalam beberapa detik.

Catatan kuota nomor uji: gratis, penerima maks. 5 nomor terdaftar; bot hanya membalas pesan pembeli (dalam jendela 24 jam), jadi tidak perlu template pesan.

## Cadangan: Telegram

1. Chat [@BotFather](https://t.me/BotFather) → `/newbot` → salin token → `TG_BOT_TOKEN`.
2. Paling mudah tanpa URL publik: `cd bot && set -a && . ./.env && set +a && python -m app.telegram_poll`.
3. Atau webhook: isi `TG_WEBHOOK_SECRET`, lalu panggil
   `https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<url>/webhook/telegram&secret_token=<TG_WEBHOOK_SECRET>`.

## Env

Lihat [`.env.example`](.env.example). Semua token/secret hanya di `.env` lokal atau env platform deploy, **tidak pernah** di-commit.

| Env                                 | Default                 | Isi                                                    |
| ----------------------------------- | ----------------------- | ------------------------------------------------------ |
| `AI_URL`                            | `http://localhost:8000` | Layanan `ai/`                                          |
| `API_URL`                           | `http://localhost:3000` | API utama                                              |
| `BACKEND_MODE`                      | `mock`                  | `mock` (memori) atau `http` (API utama, integrasi T35) |
| `WEB_URL`                           | `http://localhost:4321` | Untuk link cek antrean                                 |
| `AI_TIMEOUT_S`                      | `20`                    | Timeout ke `ai/`, harus > `GEMINI_TIMEOUT_S`           |
| `PENDING_TTL_S`                     | `1200`                  | Umur draf pesanan sebelum kedaluwarsa                  |
| `WA_*`                              |                         | Lihat setup WhatsApp                                   |
| `TG_BOT_TOKEN`, `TG_WEBHOOK_SECRET` |                         | Telegram                                               |

## Belum dikerjakan (T35, bersama Irfan)

- Mode `BACKEND_MODE=http` sudah memanggil `/v1/menus`, `/v1/orders`, `/v1/queue/{id}` sesuai kontrak, tapi belum diuji ke API yang berjalan.
- Link bayar sandbox (Midtrans/Xendit): hook `Conversation.payment_link` sudah ada, implementasinya menunggu endpoint pembayaran di API.
- Riwayat pesan, intent, dan hasil ekstraksi disimpan di DB (sekarang state percakapan hanya di memori, hilang saat restart).
- Deploy (Render, Docker: `bot/Dockerfile`).

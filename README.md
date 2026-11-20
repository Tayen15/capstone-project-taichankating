# Capstone Project — Dicoding Asah

> Repository monorepo untuk Capstone Project program **Dicoding Asah**.

## Struktur Monorepo

```text
.
├── frontend/          # Frontend web/mobile application (FE)
├── backend/           # Backend API & services (BE)
├── ai/                # AI / Machine Learning models & inference (AI)
├── ds/                # Data Science, EDA, notebooks & pipelines (DS)
├── .github/
│   ├── CODEOWNERS
│   └── PULL_REQUEST_TEMPLATE.md
├── .gitignore
└── README.md
```

## Anggota Tim

| Nama | Role | GitHub |
| :--- | :--- | :--- |
| _Isi nama anggota_ | Frontend (FE) | `@username` |
| _Isi nama anggota_ | Backend (BE) | `@username` |
| _Isi nama anggota_ | AI Engineer (AI) | `@username` |
| _Isi nama anggota_ | Data Scientist (DS) | `@username` |

## Branching Strategy

| Branch | Fungsi | Aturan |
| :--- | :--- | :--- |
| `main` | Branch stabil / siap rilis (production) | Hanya menerima merge lewat PR dari `dev` setelah review |
| `dev` | Branch integrasi utama pengembangan | Semua PR fitur/perbaikan diarahkan ke `dev` |
| `feat/<scope>-<nama>` | Pengembangan fitur baru (contoh: `feat/fe-login`, `feat/be-auth`) | Branch dari `dev`, PR kembali ke `dev` |
| `fix/<scope>-<nama>` | Perbaikan bug (contoh: `fix/ai-inference`) | Branch dari `dev`, PR kembali ke `dev` |
| `docs/<nama>` | Pembaruan dokumentasi | Branch dari `dev`, PR kembali ke `dev` |

## Alur Kerja (Git & PR Review)

1. Pastikan lokal selalu sinkron dengan `dev`:
   ```bash
   git checkout dev
   git pull origin dev
   ```
2. Buat branch baru sesuai tugas:
   ```bash
   git checkout -b feat/fe-halaman-utama
   ```
3. Lakukan commit dengan format jelas (Conventional Commits):
   ```bash
   git commit -m "feat(fe): add landing page layout"
   ```
4. Push branch ke remote dan buat **Pull Request** ke `dev`:
   ```bash
   git push -u origin feat/fe-halaman-utama
   ```
5. Isi template PR dan minta minimal **1 reviewer** dari anggota tim sebelum merge.
6. Dilarang push langsung (`direct push`) ke `main` dan `dev`.

## Setup Awal Repository (Admin)

- [ ] Buat repository di GitHub dan hubungkan remote:
  ```bash
  git remote add origin <URL_REPO_GITHUB>
  git push -u origin main
  git push -u origin dev
  ```
- [ ] Undang semua anggota di **Settings → Collaborators → Add people** (role: Write/Maintain).
- [ ] Aktifkan **Branch Protection Rules** untuk `main` dan `dev` di **Settings → Branches**:
  - Centang **Require a pull request before merging**
  - Centang **Require approvals** (minimal 1 approval)
  - Centang **Require review from Code Owners** (opsional setelah `.github/CODEOWNERS` diisi)
- [ ] Lengkapi tabel **Anggota Tim** di atas dan username di `.github/CODEOWNERS`.

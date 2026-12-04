# Web (`apps/web`)

Astro (output static) dengan React islands, Tailwind CSS v4, komponen gaya shadcn (radix-ui), TanStack Query + TanStack Table, dan Eden Treaty ke API.

```text
src/
├── pages/              # kasir, dapur, antrean (publik), layar, rekap, dasbor
├── layouts/            # BaseLayout, StaffLayout (nav desktop + bawah mobile)
├── features/<halaman>/ # React island per halaman
├── components/ui/      # button, card, dialog, table, tabs, chart, ...
├── components/app/     # DataTable, StatCard, EmptyState, ErrorState, badge status
├── lib/query/          # TanStack Query: keys, queryOptions, mutations, client
├── lib/                # api.ts (Eden + unwrap), csv, dates
└── styles/global.css   # Tailwind v4 + token warna Taichan Kating
```

| Perintah (dari root)                      | Fungsi                           |
| ----------------------------------------- | -------------------------------- |
| `bun run dev:web`                         | Dev server http://localhost:4321 |
| `bun run --filter @taichan/web build`     | Build statis ke `dist/`          |
| `bun run --filter @taichan/web typecheck` | `astro check`                    |

Env (dibaca dari `.env` root saat dev/build): `PUBLIC_API_URL` (default `http://localhost:3000`), `PUBLIC_SITE_URL` (opsional).

Hasil build berupa file statis, jadi bisa di-host di Vercel / Cloudflare Pages / Netlify, atau Docker (`Dockerfile`, nginx port 4321). Cara menambah halaman: `.claude/skills/add-ui-feature/SKILL.md`.

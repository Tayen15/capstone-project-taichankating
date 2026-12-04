// @ts-check
import react from '@astrojs/react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'astro/config'

// Static output: semua halaman HTML statis + React island yang memanggil API lewat Eden.
// Bisa di-deploy ke hosting statis gratis (Vercel, Cloudflare Pages, Netlify).
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || undefined,
  output: 'static',
  integrations: [react()],
  redirects: {
    '/': '/kasir',
  },
  vite: {
    plugins: [tailwindcss()],
    // Satu .env di root repo untuk semua app
    envDir: fileURLToPath(new URL('../../', import.meta.url)),
  },
  server: { port: 4321, host: true },
  // Toolbar dev Astro menutupi navigasi bawah mobile
  devToolbar: { enabled: false },
})

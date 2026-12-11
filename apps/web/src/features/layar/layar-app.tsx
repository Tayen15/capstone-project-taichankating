import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api, unwrap } from '@/lib/api/client'
import type { QueueBoard } from '@/lib/api/types'
import { num } from '@/lib/format'

const COLUMNS = [
  { status: 'queued', label: 'Menunggu' },
  { status: 'processing', label: 'Dibuat' },
  { status: 'ready', label: 'Siap' },
] as const

export function LayarApp() {
  const [clock, setClock] = useState('')

  useEffect(() => {
    const tick = () =>
      setClock(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }))
    tick()
    const timer = setInterval(tick, 15_000)
    return () => clearInterval(timer)
  }, [])

  const board = useQuery({
    queryKey: ['board'],
    queryFn: () => unwrap(api.GET('/v1/queue/board')),
    refetchInterval: 10_000,
  })

  const data: QueueBoard | undefined = board.data

  return (
    <div className="flex min-h-dvh flex-col bg-charcoal p-6 text-charcoal-foreground">
      <header className="flex items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/favicon.svg" alt="" className="size-12" />
          <div>
            <p className="font-display text-2xl font-bold">Taichan Kating</p>
            <p className="text-sm opacity-60">Papan antrean</p>
          </div>
        </div>
        <div className="text-right">
          <p className="tabular font-display text-4xl font-bold">{clock}</p>
          {board.error ? <p className="text-xs text-destructive">Koneksi terputus, mencoba lagi…</p> : null}
        </div>
      </header>

      <section className="mt-6 grid gap-4 rounded-3xl bg-white/5 p-6 sm:grid-cols-[auto_1fr] sm:items-center">
        <div>
          <p className="text-sm tracking-wide uppercase opacity-60">Sedang disiapkan</p>
          <p className="tabular font-display text-8xl font-bold text-accent">
            {data?.nowServing ?? '—'}
          </p>
        </div>
        <p className="text-lg opacity-70">
          {data && data.data.length > 0
            ? `${num(data.data.filter((row) => row.status === 'queued').length)} pesanan masih menunggu`
            : 'Belum ada antrean hari ini'}
        </p>
      </section>

      <section className="mt-4 grid flex-1 gap-4 md:grid-cols-3">
        {COLUMNS.map((column) => {
          const rows = data?.data.filter((row) => row.status === column.status) ?? []
          return (
            <div key={column.status} className="rounded-2xl bg-white/5 p-4">
              <p className="mb-3 text-sm font-semibold tracking-wide uppercase opacity-60">
                {column.label} · {rows.length}
              </p>
              <div className="space-y-2">
                {rows.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-baseline justify-between gap-3 rounded-xl bg-white/10 px-4 py-3"
                  >
                    <span className="tabular font-display text-3xl font-bold">{row.queueNumber}</span>
                    <span className="truncate text-right text-sm opacity-80">
                      {row.displayName}
                      {row.tableCode ? <span className="block text-xs opacity-60">Meja {row.tableCode}</span> : null}
                    </span>
                  </div>
                ))}
                {rows.length === 0 ? <p className="py-6 text-center text-sm opacity-40">—</p> : null}
              </div>
            </div>
          )
        })}
      </section>

      <footer className="mt-4 flex justify-between text-xs opacity-50">
        <span>Dramaga, Bogor · 18.00–23.59 WIB</span>
        <span>{data?.date ?? ''}</span>
      </footer>
    </div>
  )
}

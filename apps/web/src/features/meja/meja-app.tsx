import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { api, unwrap, ApiError } from '@/lib/api/client'
import { num } from '@/lib/format'
import { qrLink } from '@/lib/links'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ErrorBox, Loading } from '@/components/app/states'
import { QrDialog } from '@/components/app/qr-dialog'

export function MejaApp() {
  const queryClient = useQueryClient()
  const [code, setCode] = useState('')
  const [seats, setSeats] = useState('4')

  const tables = useQuery({
    queryKey: ['tables'],
    queryFn: () => unwrap(api.GET('/v1/tables')),
  })

  const fail = (error: unknown, fallback: string) =>
    toast.error(error instanceof ApiError ? error.message : fallback)

  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/tables', {
          body: { code: code.trim().toUpperCase(), seats: Number(seats) || 4 },
        }),
      ),
    onSuccess: () => {
      setCode('')
      setSeats('4')
      toast.success('Meja ditambahkan')
      void queryClient.invalidateQueries({ queryKey: ['tables'] })
    },
    onError: (error) => fail(error, 'Gagal menambah meja'),
  })

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { seats?: number; active?: boolean } }) =>
      unwrap(api.PATCH('/v1/tables/{id}', { params: { path: { id } }, body })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['tables'] }),
    onError: (error) => fail(error, 'Gagal memperbarui meja'),
  })

  const rotate = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/v1/tables/{id}/rotate-qr', { params: { path: { id } } })),
    onSuccess: () => {
      toast.success('QR meja diperbarui. Cetak ulang QR lama.')
      void queryClient.invalidateQueries({ queryKey: ['tables'] })
    },
    onError: (error) => fail(error, 'Gagal memutar QR'),
  })

  const rows = tables.data?.data ?? []

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Tambah meja</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (!code.trim()) return
              create.mutate()
            }}
          >
            <label className="text-xs font-medium text-muted-foreground">
              Kode meja
              <Input
                className="mt-1 w-28"
                placeholder="M09"
                value={code}
                maxLength={10}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              Kursi
              <Input
                className="mt-1 w-20"
                type="number"
                min={1}
                max={50}
                value={seats}
                onChange={(e) => setSeats(e.target.value)}
              />
            </label>
            <Button type="submit" size="sm" disabled={create.isPending}>
              <Plus /> Tambah
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Daftar meja ({rows.length})</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {tables.isLoading ? (
            <div className="px-4 py-4">
              <Loading label="Memuat meja…" rows={3} />
            </div>
          ) : tables.error ? (
            <div className="px-4 py-4">
              <ErrorBox error={tables.error} onRetry={() => tables.refetch()} />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Meja</TableHead>
                  <TableHead className="text-right">Kursi</TableHead>
                  <TableHead>Aktif</TableHead>
                  <TableHead className="text-right">QR</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((table) => (
                  <TableRow key={table.id}>
                    <TableCell>
                      <span className="font-semibold">{table.code}</span>
                      {table.active ? null : (
                        <Badge variant="muted" className="ml-2">
                          nonaktif
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Input
                        type="number"
                        min={1}
                        max={50}
                        defaultValue={num(table.seats)}
                        className="tabular ml-auto h-8 w-16 text-right"
                        onBlur={(e) => {
                          const value = Number(e.target.value)
                          if (value && value !== num(table.seats)) {
                            update.mutate({ id: table.id, body: { seats: value } })
                          }
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={table.active}
                        onCheckedChange={(checked) =>
                          update.mutate({ id: table.id, body: { active: checked } })
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        {table.qrToken ? (
                          <QrDialog
                            value={qrLink(table.qrToken)}
                            title={`QR ${table.code}`}
                            description="Tempel di meja. Tamu memindai untuk memesan sendiri."
                          />
                        ) : null}
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Putar token QR"
                          disabled={rotate.isPending}
                          onClick={() => {
                            if (
                              confirm(
                                `Putar QR ${table.code}? QR lama tidak berlaku lagi dan harus dicetak ulang.`,
                              )
                            ) {
                              rotate.mutate(table.id)
                            }
                          }}
                        >
                          <RefreshCw />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                      Belum ada meja.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

/**
 * Tabel data reusable (TanStack Table v8 + komponen tabel shadcn).
 * Sort per kolom, pagination opsional, footer total, state kosong.
 *
 *   const columns: ColumnDef<Row>[] = [
 *     { accessorKey: 'menuName', header: 'Menu' },
 *     { accessorKey: 'revenue', header: 'Penjualan', meta: { numeric: true },
 *       cell: ({ getValue }) => formatRupiah(getValue<number>()) },
 *   ]
 *   <DataTable columns={columns} data={rows} initialSorting={[{ id: 'revenue', desc: true }]} />
 */
import {
  type ColumnDef,
  type RowData,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

declare module '@tanstack/react-table' {
  // oxlint-disable-next-line no-unused-vars -- generic wajib sama dengan deklarasi aslinya
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Rata kanan + font mono tabular (angka, rupiah). */
    numeric?: boolean
    /** Class tambahan untuk <th> dan <td> kolom ini. */
    className?: string
  }
}

interface DataTableProps<TData> {
  // oxlint-disable-next-line no-explicit-any -- TValue berbeda per kolom
  columns: ColumnDef<TData, any>[]
  data: TData[]
  initialSorting?: SortingState
  /** Isi untuk pagination; kosongkan untuk menampilkan semua baris. */
  pageSize?: number
  /** Tampilkan `footer` dari definisi kolom. */
  showFooter?: boolean
  getRowId?: (row: TData, index: number) => string
  emptyMessage?: string
  caption?: string
  className?: string
}

export function DataTable<TData>({
  columns,
  data,
  initialSorting = [],
  pageSize,
  showFooter = false,
  getRowId,
  emptyMessage = 'Belum ada data.',
  caption,
  className,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting)
  const paginated = pageSize !== undefined

  // oxlint-disable-next-line react/incompatible-library -- proyek tidak memakai React Compiler
  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    ...(paginated && {
      getPaginationRowModel: getPaginationRowModel(),
      initialState: { pagination: { pageSize, pageIndex: 0 } },
    }),
  })

  const rows = table.getRowModel().rows
  const pageCount = table.getPageCount()

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <Table>
        {caption && <caption className="sr-only">{caption}</caption>}
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => {
                const meta = header.column.columnDef.meta
                const sorted = header.column.getIsSorted()
                const label = header.isPlaceholder
                  ? null
                  : flexRender(header.column.columnDef.header, header.getContext())
                return (
                  <TableHead
                    key={header.id}
                    aria-sort={
                      sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined
                    }
                    className={cn(meta?.numeric && 'text-right', meta?.className)}
                  >
                    {header.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-md hover:text-foreground',
                          meta?.numeric && 'flex-row-reverse',
                        )}
                      >
                        {label}
                        {sorted === 'asc' ? (
                          <ArrowUp className="size-3.5" />
                        ) : sorted === 'desc' ? (
                          <ArrowDown className="size-3.5" />
                        ) : (
                          <ArrowUpDown className="size-3.5 opacity-40" />
                        )}
                      </button>
                    ) : (
                      label
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                className="h-20 text-center text-muted-foreground"
              >
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => (
              <TableRow key={row.id}>
                {row.getVisibleCells().map((cell) => {
                  const meta = cell.column.columnDef.meta
                  return (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        meta?.numeric && 'text-right font-mono tabular',
                        meta?.className,
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  )
                })}
              </TableRow>
            ))
          )}
        </TableBody>
        {showFooter && rows.length > 0 && (
          <TableFooter>
            {table.getFooterGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const meta = header.column.columnDef.meta
                  return (
                    <TableCell
                      key={header.id}
                      className={cn(
                        meta?.numeric && 'text-right font-mono tabular',
                        meta?.className,
                      )}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.footer, header.getContext())}
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </TableFooter>
        )}
      </Table>

      {paginated && pageCount > 1 && (
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="tabular">
            Halaman {table.getState().pagination.pageIndex + 1} dari {pageCount} · {data.length}{' '}
            baris
          </span>
          <div className="flex gap-1">
            <Button
              size="icon-sm"
              variant="outline"
              aria-label="Halaman sebelumnya"
              disabled={!table.getCanPreviousPage()}
              onClick={() => table.previousPage()}
            >
              <ChevronLeft />
            </Button>
            <Button
              size="icon-sm"
              variant="outline"
              aria-label="Halaman berikutnya"
              disabled={!table.getCanNextPage()}
              onClick={() => table.nextPage()}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

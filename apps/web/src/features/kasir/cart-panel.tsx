import {
  ORDER_TYPE_LABEL,
  ORDER_TYPES,
  type OrderType,
  SPICE_LEVEL_LABEL,
  SPICE_LEVELS,
  TAKEAWAY_CONDIMENT_LABEL,
  TAKEAWAY_CONDIMENTS,
  formatRupiah,
} from '@taichan/shared'
import { Loader2, Minus, Plus, ReceiptText, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import type { Menu } from '@/lib/queries'
import { cn } from '@/lib/utils'
import type { Cart, CartLine, CheckoutForm, PaymentChoice } from './cart'

const PAYMENT_CHOICES: { value: PaymentChoice; label: string }[] = [
  { value: 'qris', label: 'QRIS' },
  { value: 'tunai', label: 'Tunai' },
  { value: 'belum_bayar', label: 'Belum Bayar' },
]

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <fieldset aria-label={label} className="flex min-w-0 flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
            value === option.value
              ? 'border-charcoal bg-charcoal text-charcoal-foreground'
              : 'bg-card hover:bg-muted',
          )}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  )
}

function LineEditor({
  menu,
  line,
  onLine,
  onQty,
}: {
  menu: Menu
  line: CartLine
  onLine: (patch: Partial<CartLine>) => void
  onQty: (delta: number) => void
}) {
  const isSate = menu.category === 'sate'
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold leading-tight">{menu.name}</p>
          <p className="font-mono text-xs text-muted-foreground tabular">
            {line.quantity} × {formatRupiah(menu.price)} ={' '}
            <span className="font-semibold text-foreground">
              {formatRupiah(line.quantity * menu.price)}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Hapus ${menu.name}`}
            onClick={() => onQty(-line.quantity)}
          >
            <Trash2 />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label="Kurangi" onClick={() => onQty(-1)}>
            <Minus />
          </Button>
          <span className="w-6 text-center font-mono font-bold tabular">{line.quantity}</span>
          <Button variant="outline" size="icon-sm" aria-label="Tambah" onClick={() => onQty(1)}>
            <Plus />
          </Button>
        </div>
      </div>
      {isSate && (
        <div className="flex flex-col gap-2">
          <Segmented
            label={`Level pedas ${menu.name}`}
            value={line.spiceLevel}
            options={SPICE_LEVELS.map((s) => ({ value: s, label: SPICE_LEVEL_LABEL[s] }))}
            onChange={(spiceLevel) => onLine({ spiceLevel })}
          />
          <Label className="text-foreground">
            <Checkbox
              checked={line.sambalDipisah}
              onCheckedChange={(checked) => onLine({ sambalDipisah: checked === true })}
            />
            Sambal dipisah
          </Label>
        </div>
      )}
      <Input
        value={line.note}
        onChange={(event) => onLine({ note: event.target.value })}
        maxLength={200}
        placeholder="Catatan dapur (opsional)"
        aria-label={`Catatan ${menu.name}`}
        className="h-9"
      />
    </li>
  )
}

export function CartPanel({
  menus,
  cart,
  form,
  total,
  submitting,
  onQty,
  onLine,
  onForm,
  onSubmit,
}: {
  menus: Menu[]
  cart: Cart
  form: CheckoutForm
  total: number
  submitting: boolean
  onQty: (menuId: string, delta: number) => void
  onLine: (menuId: string, patch: Partial<CartLine>) => void
  onForm: (patch: Partial<CheckoutForm>) => void
  onSubmit: () => void
}) {
  const lines = menus.filter((menu) => (cart[menu.id]?.quantity ?? 0) > 0)
  const takeaway = form.type !== 'makan_di_tempat'

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label>Jenis pesanan</Label>
        <Segmented<OrderType>
          label="Jenis pesanan"
          value={form.type}
          options={ORDER_TYPES.map((t) => ({ value: t, label: ORDER_TYPE_LABEL[t] }))}
          onChange={(type) => onForm({ type })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="customer">Nama pembeli / meja</Label>
        <Input
          id="customer"
          value={form.customerName}
          maxLength={60}
          onChange={(event) => onForm({ customerName: event.target.value })}
          placeholder="Contoh: Raka / Meja 04"
        />
      </div>

      <Separator />

      {lines.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
          <ReceiptText className="size-8" />
          Belum ada menu. Ketuk menu di kiri untuk menambah.
        </div>
      ) : (
        <ul className="divide-y">
          {lines.map((menu) => (
            <LineEditor
              key={menu.id}
              menu={menu}
              line={cart[menu.id]!}
              onQty={(delta) => onQty(menu.id, delta)}
              onLine={(patch) => onLine(menu.id, patch)}
            />
          ))}
        </ul>
      )}

      {takeaway && (
        <fieldset className="flex flex-col gap-2 rounded-xl border border-dashed p-3">
          <legend className="px-1 text-xs font-semibold text-muted-foreground">
            Checklist bumbu bungkus
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {TAKEAWAY_CONDIMENTS.map((key) => (
              <Label key={key} className="text-foreground">
                <Checkbox
                  checked={Boolean(form.checklist[key])}
                  onCheckedChange={(checked) =>
                    onForm({ checklist: { ...form.checklist, [key]: checked === true } })
                  }
                />
                {TAKEAWAY_CONDIMENT_LABEL[key]}
              </Label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="flex flex-col gap-2">
        <Label>Pembayaran</Label>
        <Segmented
          label="Pembayaran"
          value={form.payment}
          options={PAYMENT_CHOICES}
          onChange={(payment) => onForm({ payment })}
        />
      </div>

      <div className="flex items-center justify-between rounded-xl bg-muted px-4 py-3">
        <span className="text-sm font-semibold text-muted-foreground">Total</span>
        <span className="font-display text-2xl font-extrabold tabular">{formatRupiah(total)}</span>
      </div>

      <Button size="lg" onClick={onSubmit} disabled={submitting || lines.length === 0}>
        {submitting ? <Loader2 className="animate-spin" /> : <ReceiptText />}
        {submitting ? 'Menyimpan…' : 'Simpan & ambil nomor antrean'}
      </Button>
    </div>
  )
}

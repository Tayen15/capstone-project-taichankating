import {
  MENU_CATEGORIES,
  MENU_CATEGORY_LABEL,
  type MenuCategory,
  formatRupiah,
} from '@taichan/shared'
import { CupSoda, Flame, Minus, Plus, Search, Soup, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmptyState } from '@/components/app/states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { Menu } from '@/lib/queries'
import { cn } from '@/lib/utils'
import type { Cart } from './cart'

const categoryIcon: Record<MenuCategory, typeof Flame> = {
  sate: Flame,
  minuman: CupSoda,
  pelengkap: Soup,
  add_on: Sparkles,
}

export function MenuGrid({
  menus,
  cart,
  onChange,
}: {
  menus: Menu[]
  cart: Cart
  onChange: (menuId: string, delta: number) => void
}) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<'semua' | MenuCategory>('semua')

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return menus.filter(
      (menu) =>
        (category === 'semua' || menu.category === category) &&
        (!q || menu.name.toLowerCase().includes(q)),
    )
  }, [menus, search, category])

  return (
    <section aria-label="Daftar menu" className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari menu…"
            aria-label="Cari menu"
            className="pl-9"
          />
        </div>
        <Tabs value={category} onValueChange={(value) => setCategory(value as typeof category)}>
          <TabsList>
            <TabsTrigger value="semua">Semua</TabsTrigger>
            {MENU_CATEGORIES.map((c) => (
              <TabsTrigger key={c} value={c}>
                {MENU_CATEGORY_LABEL[c]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {visible.length === 0 ? (
        <EmptyState title="Menu tidak ditemukan" description="Coba kata kunci lain." />
      ) : (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {visible.map((menu) => {
            const qty = cart[menu.id]?.quantity ?? 0
            const Icon = categoryIcon[menu.category]
            return (
              <li
                key={menu.id}
                className={cn(
                  'flex flex-col gap-3 rounded-2xl border bg-card p-3 shadow-xs transition-colors',
                  qty > 0 && 'border-primary/60 ring-2 ring-primary/15',
                )}
              >
                <button
                  type="button"
                  onClick={() => onChange(menu.id, 1)}
                  className="flex flex-1 flex-col items-start gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <span
                    className={cn(
                      'flex size-10 items-center justify-center rounded-xl',
                      menu.category === 'sate'
                        ? 'bg-secondary text-secondary-foreground'
                        : 'bg-muted text-muted-foreground',
                    )}
                  >
                    <Icon className="size-5" />
                  </span>
                  <span className="font-display leading-tight font-bold">{menu.name}</span>
                  <span className="font-mono text-sm font-semibold text-primary tabular">
                    {formatRupiah(menu.price)}
                  </span>
                </button>
                <div className="flex items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="icon-sm"
                    aria-label={`Kurangi ${menu.name}`}
                    disabled={qty === 0}
                    onClick={() => onChange(menu.id, -1)}
                  >
                    <Minus />
                  </Button>
                  <span className="font-mono text-lg font-bold tabular" aria-live="polite">
                    {qty}
                  </span>
                  <Button
                    size="icon-sm"
                    aria-label={`Tambah ${menu.name}`}
                    onClick={() => onChange(menu.id, 1)}
                  >
                    <Plus />
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

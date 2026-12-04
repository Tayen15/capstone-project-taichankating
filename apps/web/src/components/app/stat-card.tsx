import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: LucideIcon
  tone?: 'default' | 'primary'
}) {
  return (
    <Card
      className={cn(
        'gap-2 px-5',
        tone === 'primary' && 'border-transparent bg-charcoal text-charcoal-foreground',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'text-xs font-semibold',
            tone === 'primary' ? 'text-white/70' : 'text-muted-foreground',
          )}
        >
          {label}
        </span>
        {Icon && (
          <Icon
            className={cn('size-4', tone === 'primary' ? 'text-accent' : 'text-muted-foreground')}
          />
        )}
      </div>
      <div className="font-display text-2xl font-extrabold tabular">{value}</div>
      {hint && (
        <div
          className={cn('text-xs', tone === 'primary' ? 'text-white/70' : 'text-muted-foreground')}
        >
          {hint}
        </div>
      )}
    </Card>
  )
}

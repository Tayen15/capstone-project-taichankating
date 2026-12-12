import { Badge } from '@/components/ui/badge'
import { STATUS_BADGE, STATUS_LABEL } from '@/lib/format'
import type { OrderStatus } from '@/lib/api/types'

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={STATUS_BADGE[status]}>{STATUS_LABEL[status]}</Badge>
}

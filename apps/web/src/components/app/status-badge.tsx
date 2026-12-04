import {
  ORDER_STATUS_LABEL,
  ORDER_TYPE_LABEL,
  type OrderStatus,
  type OrderType,
  PAYMENT_METHOD_LABEL,
  type PaymentMethod,
  type PaymentStatus,
} from '@taichan/shared'
import { Bike, CheckCircle2, Clock, ShoppingBag, Utensils } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={status}>{ORDER_STATUS_LABEL[status]}</Badge>
}

const typeIcon = { makan_di_tempat: Utensils, bungkus: ShoppingBag, pickup_gojek: Bike }

export function OrderTypeBadge({ type }: { type: OrderType }) {
  const Icon = typeIcon[type]
  return (
    <Badge variant="outline">
      <Icon /> {ORDER_TYPE_LABEL[type]}
    </Badge>
  )
}

export function PaymentBadge({
  status,
  method,
}: {
  status: PaymentStatus
  method?: PaymentMethod | null
}) {
  if (status === 'lunas') {
    return (
      <Badge variant="siap">
        <CheckCircle2 /> Lunas{method ? ` · ${PAYMENT_METHOD_LABEL[method]}` : ''}
      </Badge>
    )
  }
  return (
    <Badge variant="antre">
      <Clock /> Belum bayar
    </Badge>
  )
}

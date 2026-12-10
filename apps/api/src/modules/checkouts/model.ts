import { CHECKOUT_STATUSES, GATEWAY_PAYMENT_STATUSES } from '@taichan/shared'
import { Elysia, t } from 'elysia'
import { IsoDateTime, Rupiah, tEnum } from '../../lib/schema.ts'
import { OrderItem, OrderItemInput, PaymentMethod } from '../orders/model.ts'

export const CheckoutStatus = tEnum(CHECKOUT_STATUSES, 'Status checkout QR meja')
export const GatewayPaymentStatus = tEnum(GATEWAY_PAYMENT_STATUSES, 'Status pembayaran gateway')

export const CheckoutPaymentInfo = t.Object({
  id: t.String({ format: 'uuid' }),
  provider: t.String(),
  status: GatewayPaymentStatus,
  paymentUrl: t.Nullable(t.String()),
  qrContent: t.Nullable(t.String()),
  expiresAt: t.Nullable(IsoDateTime),
})

export const Checkout = t.Object({
  id: t.String({ format: 'uuid' }),
  tableCode: t.String({ examples: ['M01'] }),
  customerName: t.String(),
  status: CheckoutStatus,
  totalPrice: Rupiah,
  items: t.Array(OrderItem),
  payment: t.Nullable(CheckoutPaymentInfo),
  orderId: t.Nullable(t.String({ format: 'uuid' })),
  expiresAt: IsoDateTime,
  createdAt: IsoDateTime,
})

export const CheckoutCreate = t.Object({
  qrToken: t.String({ minLength: 1 }),
  guestToken: t.String({ format: 'uuid' }),
  clientRequestId: t.String({ format: 'uuid' }),
  customerName: t.Optional(t.String({ maxLength: 60 })),
  customerEmail: t.Optional(t.String({ format: 'email', maxLength: 254 })),
  note: t.Optional(t.String({ maxLength: 300 })),
  items: t.Array(OrderItemInput, { minItems: 1, maxItems: 30 }),
})

export const CheckoutPay = t.Object({
  method: PaymentMethod,
  reference: t.Optional(t.String({ maxLength: 120 })),
})

export const CheckoutListQuery = t.Object({
  guestToken: t.String({ format: 'uuid' }),
})

export const checkoutModel = new Elysia({ name: 'model.checkout' }).model({
  Checkout,
  CheckoutList: t.Array(Checkout),
  CheckoutCreate,
  CheckoutPay,
})

export type CheckoutDto = typeof Checkout.static
export type CheckoutCreateInput = typeof CheckoutCreate.static
export type CheckoutPayInput = typeof CheckoutPay.static

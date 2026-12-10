import { PAYMENT_EVENT_RESULTS } from '@taichan/shared'
import { Elysia, t } from 'elysia'
import { IsoDateTime, Rupiah, tEnum } from '../../lib/schema.ts'

export const WebhookHandleResult = t.Union([
  tEnum(PAYMENT_EVENT_RESULTS),
  t.Literal('duplicate_event'),
])

export const WebhookResponse = t.Object({
  result: WebhookHandleResult,
})

export const PaymentSyncResponse = t.Object({
  result: WebhookHandleResult,
  status: t.String(),
})

export const MockSimulateInput = t.Object({
  status: t.Union([
    t.Literal('PAID'),
    t.Literal('FAILED'),
    t.Literal('EXPIRED'),
    t.Literal('CANCELLED'),
  ]),
  amount: t.Optional(t.Integer({ minimum: 0 })),
})

export const PaymentIssue = t.Object({
  type: t.Union([
    t.Literal('refund_required'),
    t.Literal('amount_mismatch'),
    t.Literal('invalid_signature'),
    t.Literal('unknown_payment'),
  ]),
  gatewayPaymentId: t.Nullable(t.String({ format: 'uuid' })),
  checkoutId: t.Nullable(t.String({ format: 'uuid' })),
  provider: t.String(),
  ref: t.String(),
  amount: t.Nullable(Rupiah),
  reportedAmount: t.Nullable(t.Integer()),
  occurredAt: IsoDateTime,
  note: t.String(),
})

export const GatewayPayment = t.Object({
  id: t.String({ format: 'uuid' }),
  checkoutId: t.String({ format: 'uuid' }),
  provider: t.String(),
  ref: t.String(),
  amount: Rupiah,
  status: t.String(),
  paidAt: t.Nullable(IsoDateTime),
  refundRequiredAt: t.Nullable(IsoDateTime),
  refundedAt: t.Nullable(IsoDateTime),
})

export const paymentModel = new Elysia({ name: 'model.payment' }).model({
  WebhookResponse,
  PaymentSyncResponse,
  MockSimulateInput,
  PaymentIssue,
  PaymentIssueList: t.Array(PaymentIssue),
  GatewayPayment,
})

export type PaymentIssueDto = typeof PaymentIssue.static
export type GatewayPaymentDto = typeof GatewayPayment.static
export type MockSimulateInputDto = typeof MockSimulateInput.static

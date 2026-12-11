import { PAYMENT_EVENT_RESULTS, PAYMENT_ISSUE_TYPES } from '@taichan/shared'
import { Elysia, t } from 'elysia'
import { IsoDateTime, List, Rupiah, tEnum, Uuid } from '../../lib/schema.ts'
import { Payment } from '../orders/model.ts'

export const PaymentEventResult = tEnum(
  [...PAYMENT_EVENT_RESULTS, 'duplicate_event'] as const,
  'Hasil pemrosesan event (fungsi SQL apply_payment_event)',
)

export const WebhookAck = t.Object(
  {
    received: t.Literal(true),
    result: t.Union([PaymentEventResult, t.Literal('ignored')]),
  },
  {
    description: 'Selalu 200 kalau event diterima, supaya gateway tidak mengirim ulang tanpa henti',
  },
)

export const SyncResult = t.Object({
  payment: Payment,
  result: t.Union([
    PaymentEventResult,
    t.Literal('not_found_at_gateway'),
    t.Literal('not_gateway'),
  ]),
})

export const PaymentIssue = t.Object({
  issue: tEnum(PAYMENT_ISSUE_TYPES),
  label: t.String(),
  paymentId: t.Nullable(Uuid()),
  orderId: t.Nullable(Uuid()),
  gatewayRef: t.Nullable(t.String()),
  amount: t.Nullable(Rupiah),
  reportedAmount: t.Nullable(t.Integer()),
  occurredAt: IsoDateTime,
  note: t.Nullable(t.String()),
})

export const MockPayInput = t.Object({
  status: t.Optional(tEnum(['paid', 'expired', 'failed'] as const, 'Default paid')),
})

export const paymentModel = new Elysia({ name: 'model.payment' }).model({
  Payment,
  WebhookAck,
  SyncResult,
  PaymentIssueList: List(PaymentIssue),
})

export type PaymentIssueDto = typeof PaymentIssue.static

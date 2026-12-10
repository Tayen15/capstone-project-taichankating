import { createHmac, timingSafeEqual } from 'node:crypto'
import type { GatewayPaymentStatus } from '@taichan/shared'
import { AppError } from './errors.ts'

export type FetchFn = (
  input: Parameters<typeof fetch>[0],
  init?: Parameters<typeof fetch>[1],
) => Promise<Response>

export interface GatewayOptions {
  provider: string
  webhookSecret: string
  apiUrl?: string
  merchantId?: string
  apiKey?: string
  defaultCustomerEmail?: string
  fetchFn?: FetchFn
}

export interface ChargeInput {
  ref: string
  amount: number
  expiresAt: Date
  customerName?: string
  customerEmail?: string
  customerPhone?: string
}

export interface ChargeResult {
  txnId: string | null
  paymentUrl: string | null
  qrContent: string | null
  expiresAt: Date | null
}

export interface ParsedGatewayEvent {
  ref: string
  eventId?: string
  status: string
  amount?: number
  paidAt?: Date
  txnId?: string
}

export interface VerifyExtra {
  timestamp?: string
  nextSignature?: string
}

function asObj(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null
}

function str(val: unknown): string | undefined {
  return typeof val === 'string' && val.trim() ? val.trim() : undefined
}

function parseAmount(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.trunc(val)
  if (typeof val === 'string' && /^\d+$/.test(val.trim())) return Number.parseInt(val.trim(), 10)
  return undefined
}

function parseDate(val: unknown): Date | undefined {
  const s = str(val)
  if (!s) return undefined
  const parsed = new Date(s)
  return Number.isNaN(parsed.getTime()) ? undefined : parsed
}

export function createGateway(options: GatewayOptions) {
  const apiUrl = (options.apiUrl ?? 'https://api.ngonlenin.id').replace(/\/+$/, '')
  const defaultCustomerEmail = options.defaultCustomerEmail ?? 'kasir@taichankating.id'
  const fetchImpl = options.fetchFn ?? globalThis.fetch

  function requireNgonleninConfig() {
    if (!options.merchantId || !options.apiKey) {
      throw new AppError(
        502,
        'GATEWAY_CONFIG_ERROR',
        'Konfigurasi Ngonlenin belum lengkap (NGONLENIN_MERCHANT_ID / NGONLENIN_API_KEY)',
      )
    }
    return { merchantId: options.merchantId, apiKey: options.apiKey }
  }

  async function createCharge(input: ChargeInput): Promise<ChargeResult> {
    if (options.provider !== 'ngonlenin') {
      return {
        txnId: `MOCK-${input.ref}`,
        paymentUrl: `/v1/payments/mock/${input.ref}`,
        qrContent: `TAICHAN:${options.provider.toUpperCase()}:${input.ref}:${input.amount}`,
        expiresAt: input.expiresAt,
      }
    }

    const { merchantId, apiKey } = requireNgonleninConfig()
    const url = `${apiUrl}/merchants/${merchantId}/external/payments/`
    let res: Response
    try {
      res = await fetchImpl(url, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          orderReference: input.ref,
          amount: String(input.amount),
          method: 'qris',
          customer: {
            name: input.customerName?.trim() || 'Pembeli Taichan Kating',
            email: input.customerEmail?.trim() || defaultCustomerEmail,
            ...(input.customerPhone ? { phone: input.customerPhone } : {}),
          },
        }),
      })
    } catch {
      throw new AppError(502, 'GATEWAY_ERROR', 'Gagal menghubungi layanan Ngonlenin')
    }

    if (!res.ok) {
      await res.text().catch(() => '')
      throw new AppError(502, 'GATEWAY_ERROR', 'Gagal membuat pembayaran di Ngonlenin', {
        status: res.status,
      })
    }

    const body = (await res.json()) as {
      data?: {
        id?: string
        qrCode?: string | null
        paymentUrl?: string | null
        expiresAt?: string | null
      }
    }
    const data = body.data ?? {}
    return {
      txnId: data.id ?? null,
      paymentUrl: data.paymentUrl ?? null,
      qrContent: data.qrCode ?? null,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : input.expiresAt,
    }
  }

  async function getPaymentStatus(ref: string): Promise<ParsedGatewayEvent | null> {
    if (options.provider !== 'ngonlenin') return null

    const { merchantId, apiKey } = requireNgonleninConfig()
    const url = `${apiUrl}/merchants/${merchantId}/external/payments/${encodeURIComponent(ref)}`
    let res: Response
    try {
      res = await fetchImpl(url, {
        method: 'GET',
        headers: { authorization: `Bearer ${apiKey}` },
      })
    } catch {
      throw new AppError(502, 'GATEWAY_ERROR', 'Gagal menghubungi layanan Ngonlenin')
    }

    if (res.status === 404) return null
    if (!res.ok) {
      await res.text().catch(() => '')
      throw new AppError(502, 'GATEWAY_ERROR', 'Gagal memeriksa status pembayaran di Ngonlenin', {
        status: res.status,
      })
    }

    const body = (await res.json()) as {
      data?: {
        id?: string
        orderReference?: string
        amount?: string | number
        status?: string
      }
    }
    const data = body.data
    if (!data?.orderReference || !data.status) return null
    return {
      ref: data.orderReference,
      status: data.status,
      amount: parseAmount(data.amount),
      txnId: data.id,
    }
  }

  function sign(rawBody: string): string {
    return createHmac('sha256', options.webhookSecret).update(rawBody).digest('hex')
  }

  function matchesSecret(payload: string, sig: string | undefined): boolean {
    if (!sig) return false
    const cleaned = sig
      .trim()
      .replace(/^sha256=/i, '')
      .toLowerCase()
    const expected = sign(payload)
    const a = Buffer.from(expected, 'utf8')
    const b = Buffer.from(cleaned, 'utf8')
    if (a.length !== b.length) return false
    return timingSafeEqual(a, b)
  }

  function verify(rawBody: string, signature: string | undefined, extra?: VerifyExtra): boolean {
    const candidates = [rawBody]
    if (extra?.timestamp) candidates.push(`${extra.timestamp}.${rawBody}`)
    const signatures = [signature, extra?.nextSignature]
    return signatures.some((sig) => candidates.some((payload) => matchesSecret(payload, sig)))
  }

  function parseEvent(json: unknown): ParsedGatewayEvent | null {
    const obj = asObj(json)
    if (!obj) return null

    const dataObj = asObj(obj.data)
    const payloadObj = asObj(obj.payload)
    const hasEnvelope = Boolean(dataObj || payloadObj)
    const inner = dataObj ?? payloadObj ?? obj

    const ref =
      str(inner.orderReference) ?? str(inner.ref) ?? str(obj.orderReference) ?? str(obj.ref)
    const status = str(inner.status) ?? str(obj.status) ?? str(obj.type)
    if (!ref || !status) return null

    const eventId = str(obj.eventId) ?? (hasEnvelope ? str(obj.id) : undefined)
    const txnId = str(inner.txnId) ?? str(obj.txnId) ?? (hasEnvelope ? str(inner.id) : undefined)
    const amount = parseAmount(inner.amount) ?? parseAmount(obj.amount)
    const paidAt = parseDate(inner.paidAt) ?? parseDate(obj.paidAt) ?? parseDate(obj.createdAt)

    return { ref, eventId, status, amount, paidAt, txnId }
  }

  function mapStatus(status: string): GatewayPaymentStatus {
    const normalized = status.trim().toLowerCase()
    if (normalized === 'paid' || normalized === 'settled' || normalized === 'payment.paid') {
      return 'paid'
    }
    if (
      normalized === 'pending' ||
      normalized === 'awaiting_payment' ||
      normalized === 'awaiting_verification' ||
      normalized === 'processing'
    ) {
      return 'pending'
    }
    if (normalized === 'failed' || normalized === 'reversed') return 'failed'
    if (normalized === 'expired' || normalized === 'payment.expired') return 'expired'
    if (normalized === 'cancelled' || normalized === 'superseded' || normalized === 'refunded') {
      return 'cancelled'
    }
    return 'pending'
  }

  return {
    provider: options.provider,
    createCharge,
    getPaymentStatus,
    sign,
    verify,
    parseEvent,
    mapStatus,
  }
}

export type PaymentGateway = ReturnType<typeof createGateway>

/**
 * Pembayaran gateway (Ngonlenin) & rekonsiliasi.
 *
 * Alur buat link QRIS (sesuai komentar fungsi SQL `create_payment`):
 *   1) create_payment(order, 'gateway')  -> baris pending, gateway_ref = payment_id  (COMMIT)
 *   2) Ngonlenin POST external/payments  (orderReference = gateway_ref)
 *   3) attach_gateway_checkout(...)      -> simpan QR/link
 *   gagal di 2) -> apply_payment_event(outcome 'failed', source 'system')
 *
 * Keamanan webhook:
 *   - Tanda tangan HMAC diverifikasi (secret aktif & secret rotasi), dicatat di payment_events.
 *   - Status lunas TIDAK PERNAH diambil dari isi webhook. Webhook hanya pemicu; status diambil
 *     ulang dari API Ngonlenin dengan API key kita (sumber kebenaran), lalu diterapkan lewat
 *     `apply_payment_event` (idempoten, cek nominal, aman dari urutan terbalik & balapan).
 *   - Ref harus pembayaran gateway yang memang kita buat; ref asing dicatat `unknown_payment`.
 */
import { derivePaymentStatus, PAYMENT_ISSUE_LABEL, type PaymentIssueType } from '@taichan/shared'
import { and, asc, desc, eq, gt, isNull, lt, or, sql } from 'drizzle-orm'
import type { Database } from '../../db/client.ts'
import { orders, payments, vPaymentIssues } from '../../db/schema.ts'
import * as fn from '../../db/sql.ts'
import { AppError, notFound } from '../../lib/errors.ts'
import type { GatewayPayment, PaymentGateway } from '../../lib/payment-gateway.ts'
import { iso } from '../../lib/schema.ts'
import { toPaymentDto } from '../orders/service.ts'
import type { PaymentIssueDto } from './model.ts'

export const WEBHOOK_MAX_BYTES = 64 * 1024

export async function getPaymentRow(db: Database, paymentId: string) {
  const [row] = await db.select().from(payments).where(eq(payments.paymentId, paymentId)).limit(1)
  if (!row) throw notFound('Pembayaran')
  return row
}

/**
 * Buat (atau pakai ulang) pembayaran QRIS online untuk satu pesanan dan kembalikan QR/link-nya.
 *
 * Anti race condition: cek + buat pembayaran terjadi dalam SATU transaksi yang mengunci baris
 * pesanan (`FOR UPDATE`, urutan kunci sama dengan fungsi SQL: orders → payments). Request
 * bersamaan (tombol ditekan dua kali, retry jaringan, kasir + pembeli) mendapat pembayaran yang
 * SAMA. Charge ke gateway aman diulang: Ngonlenin idempoten per `orderReference` + nominal.
 */
export async function startGatewayPayment(
  db: Database,
  gateway: PaymentGateway,
  orderId: string,
  opts: { ttlMinutes: number },
) {
  const expiresAt = new Date(Date.now() + opts.ttlMinutes * 60_000)
  const { order, paymentId } = await db.transaction(async (tx) => {
    const [locked] = await tx.select().from(orders).where(eq(orders.orderId, orderId)).for('update')
    if (!locked) throw notFound('Pesanan')
    // QRIS yang masih menunggu & berlaku minimal 1 menit lagi → pakai ulang, jangan buat baru.
    const [pending] = await tx
      .select({ paymentId: payments.paymentId })
      .from(payments)
      .where(
        and(
          eq(payments.orderId, orderId),
          eq(payments.method, 'gateway'),
          eq(payments.gatewayProvider, gateway.provider),
          isNull(payments.paidAt),
          isNull(payments.failedAt),
          isNull(payments.expiredAt),
          isNull(payments.cancelledAt),
          or(isNull(payments.expiresAt), gt(payments.expiresAt, sql`now() + interval '1 minute'`)),
        ),
      )
      .orderBy(desc(payments.createdAt))
      .limit(1)
    if (pending) return { order: locked, paymentId: pending.paymentId }
    const created = await fn.createPayment(tx as unknown as Database, {
      orderId,
      method: 'gateway',
      provider: gateway.provider,
      expiresAt,
    })
    return { order: locked, paymentId: created.paymentId }
  })

  const row = await getPaymentRow(db, paymentId)
  // Sudah punya QR (dibuat request lain) → langsung kembalikan, tanpa memanggil gateway lagi.
  if (row.qrContent || row.paymentUrl || derivePaymentStatus(row) !== 'pending') {
    return toPaymentDto(row)
  }
  const ref = row.gatewayRef ?? row.paymentId
  let charge: GatewayPayment
  try {
    charge = await gateway.createCharge({
      ref,
      amount: row.amount,
      customerName: order.customerName,
      customerPhone: order.customerWa,
    })
  } catch (err) {
    await fn.applyPaymentEvent(db, {
      provider: gateway.provider,
      ref,
      outcome: 'failed',
      reportedStatus: 'create_failed',
      source: 'system',
      signatureValid: true,
    })
    throw err
  }
  await fn.attachGatewayCheckout(db, {
    paymentId,
    txnId: charge.id,
    paymentUrl: charge.paymentUrl,
    qrContent: charge.qrCode,
    expiresAt: charge.expiresAt ?? row.expiresAt ?? expiresAt,
  })
  // Gateway bisa langsung melaporkan lunas (mis. retry dengan ref yang sama).
  if (gateway.mapStatus(charge.status) !== 'pending') {
    await applyRemoteStatus(db, gateway, charge, 'status_check')
  }
  return toPaymentDto(await getPaymentRow(db, paymentId))
}

/** Terapkan status dari API gateway (sumber kebenaran) ke database. */
async function applyRemoteStatus(
  db: Database,
  gateway: PaymentGateway,
  remote: GatewayPayment,
  source: 'webhook' | 'status_check',
  eventId?: string | null,
  webhookPayload?: unknown,
) {
  const outcome = gateway.mapStatus(remote.status)
  return fn.applyPaymentEvent(db, {
    provider: gateway.provider,
    ref: remote.orderReference,
    outcome,
    reportedStatus: remote.status,
    source,
    signatureValid: true,
    reportedAmount: remote.amount,
    // Event id webhook (kalau tanda tangan sah) menjadi kunci dedupe; selain itu dedupe isi.
    eventId: eventId ?? null,
    txnId: remote.id,
    payload: {
      confirmed: { ...remote, expiresAt: iso(remote.expiresAt) },
      ...(webhookPayload ? { webhook: webhookPayload } : {}),
    },
  })
}

/** Cek ulang satu pembayaran gateway ke Ngonlenin (dipakai kasir & job rekonsiliasi). */
export async function syncPayment(db: Database, gateway: PaymentGateway, paymentId: string) {
  const row = await getPaymentRow(db, paymentId)
  if (row.method !== 'gateway' || !row.gatewayRef) {
    return { payment: toPaymentDto(row), result: 'not_gateway' as const }
  }
  if (row.gatewayProvider !== gateway.provider) {
    throw new AppError(409, 'PROVIDER_MISMATCH', 'Pembayaran ini dibuat dengan provider lain')
  }
  const remote = await gateway.getPayment(row.gatewayRef)
  if (!remote) {
    return { payment: toPaymentDto(row), result: 'not_found_at_gateway' as const }
  }
  const applied = await applyRemoteStatus(db, gateway, remote, 'status_check')
  return { payment: toPaymentDto(await getPaymentRow(db, paymentId)), result: applied.result }
}

export interface WebhookInput {
  rawBody: string
  headers: Headers
}

/**
 * Tangani webhook Ngonlenin. Mengembalikan hasil untuk dicatat; endpoint selalu menjawab 200
 * untuk event yang bisa dibaca supaya Ngonlenin tidak mengirim ulang tanpa henti.
 * Melempar 503 kalau API Ngonlenin tidak bisa dihubungi (Ngonlenin akan mengirim ulang nanti).
 */
export async function handleWebhook(db: Database, gateway: PaymentGateway, input: WebhookInput) {
  if (Buffer.byteLength(input.rawBody) > WEBHOOK_MAX_BYTES) {
    throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'Payload webhook terlalu besar')
  }
  let json: unknown
  try {
    json = JSON.parse(input.rawBody)
  } catch {
    throw new AppError(400, 'BAD_REQUEST', 'Body webhook bukan JSON')
  }
  const signatureValid = gateway.verifySignature(input.rawBody, input.headers)
  const parsed = gateway.parseWebhook(json)
  // Ngonlenin mengirim jenis & id event di header (x-ngonlenin-event, x-ngonlenin-event-id).
  const eventType = input.headers.get('x-ngonlenin-event')?.trim() || parsed?.eventType || null
  const eventId = input.headers.get('x-ngonlenin-event-id')?.trim() || parsed?.eventId || null

  // Event selain pembayaran (mis. webhook.test dari dashboard, order.*) tidak mengubah apa pun.
  // Tetap diverifikasi: tanda tangan salah → 401 supaya salah secret terlihat di dashboard Ngonlenin.
  const isPaymentEvent = eventType ? eventType.startsWith('payment.') : parsed !== null
  if (!isPaymentEvent || !parsed) {
    if (!signatureValid) {
      throw new AppError(
        401,
        'INVALID_SIGNATURE',
        'Tanda tangan webhook tidak valid. Cek NGONLENIN_WEBHOOK_SECRET.',
      )
    }
    if (isPaymentEvent) {
      // Event pembayaran sah tapi bentuk payload tidak dikenali: catat strukturnya (tanpa nilai).
      console.warn('Webhook pembayaran tanpa orderReference dikenali', {
        eventType,
        eventId,
        keys: Object.keys((json as Record<string, unknown>) ?? {}),
      })
    }
    return { result: 'ignored' as const }
  }
  const event = { ...parsed, eventId, eventType }

  // Hanya ref milik pembayaran gateway kita yang diproses lebih lanjut (cegah amplifikasi).
  const [own] = await db
    .select({ paymentId: payments.paymentId })
    .from(payments)
    .where(and(eq(payments.gatewayProvider, gateway.provider), eq(payments.gatewayRef, event.ref)))
    .limit(1)

  if (!signatureValid || !own) {
    // Catat untuk audit (v_payment_issues), tanpa mengubah tahapan apa pun.
    const logged = await fn.applyPaymentEvent(db, {
      provider: gateway.provider,
      ref: event.ref,
      outcome: 'pending',
      reportedStatus: event.eventType ?? 'unknown',
      source: 'webhook',
      signatureValid,
      eventId: event.eventId ? `wh:${event.eventId}` : null,
      payload: json,
    })
    if (!own) return { result: logged.result }
    // Tanda tangan tidak cocok tapi ref milik kita: tetap cek ke API (aman, sumber kebenaran).
  }

  const remote = await gateway.getPayment(event.ref)
  if (!remote) return { result: 'unknown_payment' as const }
  const applied = await applyRemoteStatus(
    db,
    gateway,
    remote,
    signatureValid ? 'webhook' : 'status_check',
    signatureValid && event.eventId ? event.eventId : null,
    signatureValid ? json : undefined,
  )
  return { result: applied.result }
}

/** Job berkala: batalkan checkout QR basi & cek ulang pembayaran gateway yang menggantung. */
export async function reconcilePending(
  db: Database,
  gateway: PaymentGateway,
  opts: { qrTtlMinutes: number; olderThanSeconds?: number; limit?: number },
) {
  const expired = await fn.expireStaleQrOrders(db, opts.qrTtlMinutes)
  const cutoff = new Date(Date.now() - (opts.olderThanSeconds ?? 60) * 1000)
  const pending = await db
    .select({ id: payments.paymentId })
    .from(payments)
    .where(
      and(
        eq(payments.method, 'gateway'),
        eq(payments.gatewayProvider, gateway.provider),
        isNull(payments.paidAt),
        isNull(payments.failedAt),
        isNull(payments.expiredAt),
        isNull(payments.cancelledAt),
        lt(payments.createdAt, cutoff),
      ),
    )
    .orderBy(asc(payments.createdAt))
    .limit(opts.limit ?? 20)
  let synced = 0
  for (const p of pending) {
    try {
      await syncPayment(db, gateway, p.id)
      synced++
    } catch (err) {
      console.error('Rekonsiliasi pembayaran gagal', p.id, err instanceof Error ? err.message : err)
    }
  }
  return { expiredQrOrders: expired, syncedPayments: synced }
}

export async function refundPayment(db: Database, paymentId: string) {
  await getPaymentRow(db, paymentId)
  await fn.markPaymentRefunded(db, paymentId)
  return toPaymentDto(await getPaymentRow(db, paymentId))
}

export async function listIssues(db: Database): Promise<PaymentIssueDto[]> {
  const rows = await db.select().from(vPaymentIssues)
  return rows
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
    .map((r) => ({
      issue: r.issue as PaymentIssueType,
      label: PAYMENT_ISSUE_LABEL[r.issue as PaymentIssueType] ?? r.issue,
      paymentId: r.paymentId,
      orderId: r.orderId,
      gatewayRef: r.gatewayRef,
      amount: r.amount,
      reportedAmount: r.reportedAmount,
      occurredAt: r.occurredAt.toISOString(),
      note: r.note,
    }))
}

/** Hanya provider mock: pembeli "membayar", lalu diproses seperti webhook sungguhan. */
export async function simulateMockPayment(
  db: Database,
  gateway: PaymentGateway,
  ref: string,
  status: 'paid' | 'expired' | 'failed',
) {
  if (!gateway.simulate) throw new AppError(404, 'NOT_FOUND', 'Endpoint tidak ditemukan')
  const remote = gateway.simulate(ref, status)
  if (!remote) throw notFound('Pembayaran mock')
  return applyRemoteStatus(db, gateway, remote, 'status_check')
}

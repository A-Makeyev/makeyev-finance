import { NextResponse } from 'next/server'
import {
  isCancellationHoneypot,
  parseShopCancellationRequest,
} from '@/features/shop/cancellation'
import { recordAuditEvent } from '@/server/audit/log'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'
import { FORM_JSON_MAX_BYTES, readJsonBody } from '@/server/http/jsonBody'
import { notifyCancellationReceived } from '@/server/shop/notify'
import { addShopCancellationRequest, findShopOrderByReference } from '@/server/shop/repo'

/**
 * The online cancellation notice endpoint.
 *
 * Section 14I(b) of the Consumer Protection Law requires the dedicated link
 * on the site's main page to allow sending a cancellation notice online. The
 * route is public, so it validates everything, rate-limits by IP and checks a
 * honeypot. A notice is stored only on a paid, unrefunded order found by its
 * unguessable reference. The confirmation email goes to the order's stored
 * buyer address, never to an address supplied by the browser. No name, ID
 * number or reason is logged.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CANCELLATION_RATE_LIMIT = {
  bucket: 'shop-cancellation',
  windowSeconds: 3600,
  max: 10,
} as const

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function fail(status: number, error: string) {
  return NextResponse.json({ ok: false, error }, { status, headers: NO_STORE })
}

export async function POST(request: Request) {
  const allowed = await consumeRateLimit({
    ...CANCELLATION_RATE_LIMIT,
    key: clientIp(request.headers),
  })
  if (!allowed) return fail(429, 'rate_limited')

  const read = await readJsonBody(request, FORM_JSON_MAX_BYTES)
  if (!read.ok) return fail(read.status, read.error)
  const body = read.value

  const parsed = parseShopCancellationRequest(body)
  if (!parsed) return fail(400, 'invalid')

  // A tripped honeypot gets the same answer a real notice gets, so a bot
  // learns nothing; nothing is stored or mailed.
  if (isCancellationHoneypot(parsed)) {
    return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE })
  }

  let order
  try {
    order = await findShopOrderByReference(parsed.referenceId)
  } catch (error) {
    console.error(
      `[shop] cancellation lookup failed: ${error instanceof Error ? error.name : 'unknown error'}`,
    )
    return fail(503, 'unavailable')
  }
  if (!order || order.status !== 'paid') return fail(404, 'order_not_found')
  if (order.refundId) return fail(409, 'already_refunded')

  const receivedAt = new Date()
  let stored = false
  try {
    stored = await addShopCancellationRequest(parsed.referenceId, {
      receivedAt,
      name: parsed.name,
      idNumber: parsed.idNumber,
      reason: parsed.reason === '' ? null : parsed.reason,
      locale: parsed.locale,
    })
  } catch (error) {
    console.error(
      `[shop] cancellation store failed: ${error instanceof Error ? error.name : 'unknown error'}`,
    )
    return fail(503, 'unavailable')
  }
  if (!stored) {
    // A refund may have been recorded between the read and the write.
    const latest = await findShopOrderByReference(parsed.referenceId).catch(() => null)
    if (latest?.refundId) return fail(409, 'already_refunded')
    return fail(404, 'order_not_found')
  }

  await recordAuditEvent({
    actorId: null,
    actorRole: null,
    action: 'shop.order.cancellation',
    targetType: 'shop_order',
    targetId: parsed.referenceId,
    metadata: { source: 'online' },
  })

  await notifyCancellationReceived(parsed.referenceId, receivedAt).catch(() => {
    console.error('[shop] cancellation confirmation failed')
  })

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE })
}

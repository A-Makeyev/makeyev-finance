import { NextResponse } from 'next/server'
import { getStorefrontDesign } from '@/server/shop/products'
import {
  isShopAnalyticsEvent,
  recordShopAnalyticsEvent,
} from '@/server/shop/analytics'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'
import { FORM_JSON_MAX_BYTES, readJsonBody } from '@/server/http/jsonBody'

/**
 * Public, cookieless shop counters.
 *
 * A valid event is one of three allowlisted names; a design id is accepted
 * only when it names a real design. The handler stores aggregate counts and no
 * personal data, limits per IP, and always answers 204 so a tracking failure
 * can never surface in the shop. Purchases are recorded server-side and do not
 * pass through this route.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ANALYTICS_RATE_LIMIT = {
  bucket: 'shop-analytics',
  windowSeconds: 60,
  max: 120,
} as const

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function fail(status: number) {
  return NextResponse.json({ ok: false }, { status, headers: NO_STORE })
}

export async function POST(request: Request) {
  // The limit comes before any body work or catalogue lookup, so anonymous
  // traffic cannot use this route to hit the database without bound.
  const allowed = await consumeRateLimit({
    ...ANALYTICS_RATE_LIMIT,
    key: clientIp(request.headers),
  })
  if (!allowed) return fail(429)

  const read = await readJsonBody(request, FORM_JSON_MAX_BYTES)
  if (!read.ok) return fail(read.status)
  const body = read.value
  if (typeof body !== 'object' || body === null) return fail(400)

  const payload = body as { event?: unknown; productId?: unknown }
  if (!isShopAnalyticsEvent(payload.event)) return fail(400)

  const productId = typeof payload.productId === 'string' ? payload.productId : null
  if (
    (payload.event === 'product_view' || payload.event === 'add_to_bag') &&
    (!productId || !(await getStorefrontDesign(productId)))
  ) {
    return fail(400)
  }

  // Best effort: a counter write failure must not become a shop error.
  await recordShopAnalyticsEvent(
    payload.event,
    payload.event === 'checkout_start' ? null : productId,
  ).catch(() => undefined)

  return new NextResponse(null, { status: 204, headers: NO_STORE })
}

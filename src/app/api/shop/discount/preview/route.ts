import { NextResponse } from 'next/server'
import {
  applyShopDiscount,
  shopDiscountEligibleSubtotal,
} from '@/features/shop/discount'
import { isShopCountryCode } from '@/features/shop/countries'
import { parseShopOrderRequest, shopSubtotal } from '@/features/shop/order'
import { getServerSession } from '@/server/auth/session'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'
import { FORM_JSON_MAX_BYTES, readJsonBody } from '@/server/http/jsonBody'
import {
  evaluateShopDiscount,
  getShopDiscount,
} from '@/server/shop/discounts'
import { getStorefrontDesigns } from '@/server/shop/products'
import { resolveShopDestinationShipping } from '@/server/shop/shipping'

/**
 * Preview of a discount code for the bag.
 *
 * Prices come from the live catalogue, exactly like the order endpoint, and the
 * code is read from the database. The bag shows this number, but creating the
 * order evaluates the code again, so a stale or edited preview cannot change
 * what is charged. Nothing is reserved here.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const
const PREVIEW_RATE_LIMIT = { bucket: 'shop-discount-preview', windowSeconds: 600, max: 40 }

function fail(status: number, error: string) {
  return NextResponse.json({ ok: false, error }, { status, headers: NO_STORE })
}

export async function POST(request: Request) {
  const allowed = await consumeRateLimit({
    ...PREVIEW_RATE_LIMIT,
    key: clientIp(request.headers),
  })
  if (!allowed) return fail(429, 'rate_limited')

  const session = await getServerSession()
  if (session) {
    const perUser = await consumeRateLimit({
      ...PREVIEW_RATE_LIMIT,
      key: `user:${session.user.id}`,
    })
    if (!perUser) return fail(429, 'rate_limited')
  }

  const read = await readJsonBody(request, FORM_JSON_MAX_BYTES)
  if (!read.ok) return fail(read.status, read.error)
  const body = read.value
  const countryCode =
    typeof body === 'object' && body !== null
      ? (body as { countryCode?: unknown }).countryCode
      : undefined
  if (!isShopCountryCode(countryCode)) return fail(400, 'invalid')

  const catalogue = await getStorefrontDesigns().catch(() => [])
  const known = new Map(catalogue.map((design) => [design.slug, design]))
  const input = parseShopOrderRequest(body, (slug) => known.has(slug))
  if (!input || !input.discountCode) return fail(400, 'invalid')

  const lines = input.items.map((item) => {
    const design = known.get(item.productId)
    return {
      productId: item.productId,
      unitPrice: design?.unitPrice,
      quantity: item.quantity,
    }
  })
  if (lines.some((line) => typeof line.unitPrice !== 'number')) {
    return fail(503, 'unavailable')
  }

  const priced = lines as { productId: string; unitPrice: number; quantity: number }[]
  const subtotal = shopSubtotal(priced)

  let destinationShipping: number | null
  try {
    destinationShipping = await resolveShopDestinationShipping(countryCode)
  } catch {
    return fail(503, 'unavailable')
  }
  if (destinationShipping === null) return fail(422, 'shipping_unavailable')

  const doc = await getShopDiscount(input.discountCode).catch(() => null)
  if (!doc) {
    return NextResponse.json(
      { ok: false, error: 'invalid_discount', reason: 'not_found' },
      { status: 409, headers: NO_STORE },
    )
  }
  const eligibleSubtotal = shopDiscountEligibleSubtotal(
    { productIds: doc.productIds ?? undefined },
    priced,
  )
  const evaluated = evaluateShopDiscount(doc, subtotal, new Date(), eligibleSubtotal)
  if (!evaluated.ok) {
    return NextResponse.json(
      { ok: false, error: 'invalid_discount', reason: evaluated.reason },
      { status: 409, headers: NO_STORE },
    )
  }
  const applied = applyShopDiscount(
    subtotal,
    destinationShipping,
    evaluated.rule,
    eligibleSubtotal,
  )
  if (!applied) {
    return NextResponse.json(
      { ok: false, error: 'invalid_discount', reason: 'invalid' },
      { status: 409, headers: NO_STORE },
    )
  }

  return NextResponse.json(
    {
      ok: true,
      code: input.discountCode,
      kind: doc.kind,
      subtotal: applied.subtotal,
      discount: applied.discount,
      shipping: applied.shipping,
      total: applied.total,
    },
    { status: 200, headers: NO_STORE },
  )
}

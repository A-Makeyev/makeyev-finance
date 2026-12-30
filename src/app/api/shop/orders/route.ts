import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { parseShopCheckout } from '@/features/shop/address'
import {
  applyShopDiscount,
  shopDiscountEligibleSubtotal,
  type ShopDiscountFailure,
  type ShopDiscountTotals,
} from '@/features/shop/discount'
import {
  parseShopOrderRequest,
  shopOrderTotal,
  shopSubtotal,
  soldOutSizes,
  stockBySize,
} from '@/features/shop/order'
import { getServerSession } from '@/server/auth/session'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'
import { CHECKOUT_JSON_MAX_BYTES, readJsonBody } from '@/server/http/jsonBody'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import {
  evaluateShopDiscount,
  getShopDiscount,
  releaseShopDiscount,
  reserveShopDiscount,
} from '@/server/shop/discounts'
import { requestOrigin, shopOriginReady } from '@/server/shop/origin'
import { createPayPalOrder } from '@/server/shop/paypal'
import { insertShopOrder } from '@/server/shop/repo'
import { getStorefrontDesigns } from '@/server/shop/products'
import { resolveShopDestinationShipping } from '@/server/shop/shipping'
import {
  getStockSnapshot,
  releaseQuantities,
  reserveQuantities,
  STOCK_HOLD_MS,
} from '@/server/shop/stock'
import type { ShopSize } from '@/features/shop/product'
import { he } from '@/i18n/he'
import { en } from '@/i18n/en'

/**
 * Creates one PayPal order for the validated cart.
 *
 * The amount is computed here from the configured price, never taken from the
 * browser. Stock is reserved for every size before PayPal is called, all or
 * nothing, so two buyers cannot both pay for the last shirt. The order is
 * stored before the buyer is sent to PayPal, so the return and webhook can
 * settle it. Guest checkout is allowed; a signed-in buyer's user id is
 * recorded for reconciliation only.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const
const ORDER_RATE_LIMIT = { bucket: 'shop-orders', windowSeconds: 3600, max: 20 }

function fail(status: number, error: string) {
  return NextResponse.json({ ok: false, error }, { status, headers: NO_STORE })
}

/** A 409 tells the bag why a code was refused, without inventing a discount. */
function invalidDiscount(reason: ShopDiscountFailure | 'exhausted' | 'per_user_limit') {
  return NextResponse.json(
    { ok: false, error: 'invalid_discount', reason },
    { status: 409, headers: NO_STORE },
  )
}

/** A 409 names the sizes, so the bag can ask for a specific correction. */
function soldOut(sizes: ShopSize[]) {
  return NextResponse.json(
    { ok: false, error: 'sold_out', sizes },
    { status: 409, headers: NO_STORE },
  )
}

export async function POST(request: Request) {
  // Production must state its public origin explicitly; a Host header is not
  // an authorization boundary. Close checkout before any other work.
  if (!shopOriginReady()) return fail(503, 'unavailable')

  const allowed = await consumeRateLimit({
    ...ORDER_RATE_LIMIT,
    key: clientIp(request.headers),
  })
  if (!allowed) return fail(429, 'rate_limited')

  const read = await readJsonBody(request, CHECKOUT_JSON_MAX_BYTES)
  if (!read.ok) return fail(read.status, read.error)
  const body = read.value

  // The delivery address is required for every order, guest or signed in. The
  // browser sends it nested under `checkout`; accept that shape and the flat
  // shape used by direct callers/tests alike.
  const checkout = parseShopCheckout((body as { checkout?: unknown } | null)?.checkout ?? body)
  if (!checkout) return fail(422, 'invalid_address')

  // The product list is the live catalogue, not only the static seed: an
  // admin-created design must be purchasable, and an archived one must not.
  const catalogue = await getStorefrontDesigns()
  const known = new Map(catalogue.map((design) => [design.slug, design]))
  const input = parseShopOrderRequest(body, (slug) => known.has(slug))
  if (!input) return fail(400, 'invalid')

  const pricing = getShopPricing()
  const paypal = getPayPalConfig()
  if (!pricing || !paypal) {
    // The shop renders either way; checkout is an explicit 503 until both the
    // shipping rate and the PayPal credentials are configured.
    return fail(503, 'unavailable')
  }

  // Every line is priced from the catalogue's own resolved price, never from
  // the request. A line without a price closes checkout instead of guessing.
  const pricedItems = input.items.map((item) => {
    const design = known.get(item.productId)
    return {
      ...item,
      name: design?.name,
      unitPrice: design?.unitPrice,
      compareAtPrice: design?.compareAtPrice ?? null,
    }
  })
  if (pricedItems.some((item) => typeof item.unitPrice !== 'number')) {
    return fail(503, 'unavailable')
  }
  const lines = pricedItems as (typeof pricedItems[number] & { unitPrice: number })[]

  // Shipping is resolved for the destination country. Israel uses the env
  // domestic rate; other countries need an active admin-configured rate. A
  // missing rate refuses checkout instead of guessing a price.
  let destinationShipping: number | null
  try {
    destinationShipping = await resolveShopDestinationShipping(checkout.address.countryCode)
  } catch (error) {
    console.error(
      `[shop] destination shipping lookup failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return fail(503, 'unavailable')
  }
  if (destinationShipping === null) return fail(422, 'shipping_unavailable')

  const referenceId = randomUUID()
  const session = await getServerSession()
  const userId = session?.user.id ?? null
  const subtotal = shopSubtotal(lines)

  // The code is looked up and evaluated against our own subtotal before any
  // stock or money moves. The browser's idea of the discount is never used.
  let discountDoc: Awaited<ReturnType<typeof getShopDiscount>> = null
  let totals: ShopDiscountTotals = {
    subtotal,
    discount: 0,
    shipping: destinationShipping,
    total: shopOrderTotal(lines, destinationShipping),
  }
  // A scoped code only discounts its own product lines. Computed from the
  // stored document, never from the browser, so an edited cart cannot widen it.
  let eligibleSubtotal = subtotal
  if (input.discountCode) {
    discountDoc = await getShopDiscount(input.discountCode).catch(() => null)
    if (!discountDoc) return invalidDiscount('not_found')
    eligibleSubtotal = shopDiscountEligibleSubtotal(
      { productIds: discountDoc.productIds ?? undefined },
      lines,
    )
    const evaluated = evaluateShopDiscount(discountDoc, subtotal, new Date(), eligibleSubtotal)
    if (!evaluated.ok) return invalidDiscount(evaluated.reason)
    const applied = applyShopDiscount(
      subtotal,
      destinationShipping,
      evaluated.rule,
      eligibleSubtotal,
    )
    if (!applied) return invalidDiscount('invalid')
    totals = applied
  }

  const quantities = stockBySize(input.items)
  const stock = await getStockSnapshot()
  if (!stock) return fail(503, 'unavailable')
  const shortage = soldOutSizes(quantities, stock)
  if (shortage.length > 0) return soldOut(shortage)

  // Reserve before PayPal: a partial cart is returned to stock immediately.
  if (!(await reserveQuantities(quantities))) {
    // The reservation lost a race; name the size that is actually short so the
    // bag can point the buyer at the line to fix.
    const after = await getStockSnapshot().catch(() => null)
    return soldOut(after ? soldOutSizes(quantities, after) : [])
  }
  const holdExpiresAt = new Date(Date.now() + STOCK_HOLD_MS)

  // Reserve the code once its stock is held, so a failed reservation can put
  // the stock straight back. Same order id, so a retry is idempotent.
  if (discountDoc) {
    const reserved = await reserveShopDiscount({
      doc: discountDoc,
      orderId: referenceId,
      userId,
      subtotal,
      eligibleSubtotal,
    })
    if (reserved !== 'reserved') {
      await releaseQuantities(quantities).catch(() => undefined)
      return invalidDiscount(reserved)
    }
  }

  const origin = requestOrigin(request)
  const description =
    input.locale === 'en'
      ? en.translation.shop.checkoutDescription
      : he.translation.shop.checkoutDescription

  let created
  try {
    created = await createPayPalOrder({
      config: paypal,
      referenceId,
      amount: totals.total,
      description,
      shipping: {
        fullName: checkout.address.fullName,
        street: checkout.address.street,
        apartment: checkout.address.apartment,
        city: checkout.address.city,
        postalCode: checkout.address.postalCode,
        countryCode: checkout.address.countryCode,
      },
      breakdown: {
        itemTotal: totals.subtotal,
        shipping: totals.shipping,
        discount: totals.discount,
      },
      returnUrl: `${origin}/api/shop/paypal/return?locale=${input.locale}`,
      cancelUrl: `${origin}/api/shop/paypal/cancel?ref=${referenceId}&locale=${input.locale}`,
    })
  } catch (error) {
    // Never echo PayPal's body: it can contain buyer data. The status is enough
    // to diagnose a credential or environment problem.
    await releaseShopDiscount(referenceId).catch(() => undefined)
    await releaseQuantities(quantities).catch(() => undefined)
    console.error(
      `[shop] create order failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    return fail(502, 'paypal_error')
  }

  try {
    await insertShopOrder({
      referenceId,
      paypalOrderId: created.id,
      paypalCaptureId: null,
      userId,
      items: lines.map((item) => ({
        productId: item.productId,
        name: item.name,
        size: item.size,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        compareAtPrice: item.compareAtPrice,
      })),
      subtotal: totals.subtotal,
      discount:
        discountDoc && input.discountCode
          ? {
              code: input.discountCode,
              kind: discountDoc.kind,
              amount: totals.discount,
              codeId: discountDoc._id.toHexString(),
            }
          : null,
      shipping: totals.shipping,
      total: totals.total,
      currency: 'ILS',
      status: 'created',
      stockReserved: input.items.reduce((sum, item) => sum + item.quantity, 0),
      holdExpiresAt,
      locale: input.locale,
      buyerEmail: checkout.email,
      shippingAddress: {
        name: checkout.address.fullName,
        line1: checkout.address.street,
        line2: checkout.address.apartment || null,
        city: checkout.address.city,
        postalCode: checkout.address.postalCode,
        countryCode: checkout.address.countryCode,
        phone: checkout.address.phone,
      },
      createdAt: new Date(),
      paidAt: null,
    })
  } catch (error) {
    await releaseShopDiscount(referenceId).catch(() => undefined)
    await releaseQuantities(quantities).catch(() => undefined)
    console.error(
      `[shop] storing order ${referenceId} failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return fail(502, 'storage_error')
  }

  return NextResponse.json(
    { ok: true, approvalUrl: created.approvalUrl },
    { status: 201, headers: NO_STORE },
  )
}

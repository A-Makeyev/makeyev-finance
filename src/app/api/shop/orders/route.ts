import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import {
  parseShopOrderRequest,
  shopOrderTotal,
  soldOutSizes,
  stockBySize,
} from '@/features/shop/order'
import { getServerSession } from '@/server/auth/session'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { requestOrigin } from '@/server/shop/origin'
import { createPayPalOrder } from '@/server/shop/paypal'
import { insertShopOrder } from '@/server/shop/repo'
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

/** A 409 names the sizes, so the bag can ask for a specific correction. */
function soldOut(sizes: ShopSize[]) {
  return NextResponse.json(
    { ok: false, error: 'sold_out', sizes },
    { status: 409, headers: NO_STORE },
  )
}

export async function POST(request: Request) {
  const allowed = await consumeRateLimit({
    ...ORDER_RATE_LIMIT,
    key: clientIp(request.headers),
  })
  if (!allowed) return fail(429, 'rate_limited')

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail(400, 'invalid')
  }

  const input = parseShopOrderRequest(body)
  if (!input) return fail(400, 'invalid')

  const pricing = getShopPricing()
  const paypal = getPayPalConfig()
  if (!pricing || !paypal) {
    // The shop renders either way; checkout is an explicit 503 until both the
    // price and the PayPal credentials are configured.
    return fail(503, 'unavailable')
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

  const total = shopOrderTotal(pricing, input.items)
  const referenceId = randomUUID()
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
      amount: total,
      description,
      returnUrl: `${origin}/api/shop/paypal/return?locale=${input.locale}`,
      cancelUrl: `${origin}/api/shop/paypal/cancel?ref=${referenceId}&locale=${input.locale}`,
    })
  } catch (error) {
    // Never echo PayPal's body: it can contain buyer data. The status is enough
    // to diagnose a credential or environment problem.
    await releaseQuantities(quantities).catch(() => undefined)
    console.error(
      `[shop] create order failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    return fail(502, 'paypal_error')
  }

  const session = await getServerSession()
  try {
    await insertShopOrder({
      referenceId,
      paypalOrderId: created.id,
      paypalCaptureId: null,
      userId: session?.user.id ?? null,
      items: input.items.map((item) => ({
        productId: item.productId,
        size: item.size,
        quantity: item.quantity,
        unitPrice: pricing.unitPrice,
      })),
      shipping: pricing.shipping,
      total,
      currency: 'ILS',
      status: 'created',
      stockReserved: input.items.reduce((sum, item) => sum + item.quantity, 0),
      holdExpiresAt,
      locale: input.locale,
      buyerEmail: null,
      shippingAddress: null,
      createdAt: new Date(),
      paidAt: null,
    })
  } catch (error) {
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

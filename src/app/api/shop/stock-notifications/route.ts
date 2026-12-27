import { NextResponse } from 'next/server'
import { isShopSize } from '@/features/shop/product'
import { getStorefrontDesign } from '@/server/shop/products'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'
import { FORM_JSON_MAX_BYTES, readJsonBody } from '@/server/http/jsonBody'
import { canSendMail } from '@/server/mail/config'
import { sendMail } from '@/server/mail/client'
import { buildStockConfirmationEmail } from '@/server/mail/shopStock'
import { siteOrigin } from '@/config/siteUrl'
import { getStockSnapshot } from '@/server/shop/stock'
import {
  normalizeStockEmail,
  subscribeToStockNotifications,
} from '@/server/shop/stockNotifications'

/**
 * Starts a double opt-in back-in-stock alert.
 *
 * The response never says whether this address was already subscribed, and the
 * pending row is the same either way, so the form cannot be used to probe an
 * address. A confirmation mail is the only thing that activates the alert.
 * A size that is currently in stock is rejected: there is nothing to wait for.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const STOCK_NOTIFY_RATE_LIMIT = {
  bucket: 'shop-stock-notify',
  windowSeconds: 3600,
  max: 5,
} as const

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function fail(status: number, error: string) {
  return NextResponse.json({ ok: false, error }, { status, headers: NO_STORE })
}

export async function POST(request: Request) {
  const allowed = await consumeRateLimit({
    ...STOCK_NOTIFY_RATE_LIMIT,
    key: clientIp(request.headers),
  })
  if (!allowed) return fail(429, 'rate_limited')

  const read = await readJsonBody(request, FORM_JSON_MAX_BYTES)
  if (!read.ok) return fail(read.status, read.error)
  const body = read.value
  if (typeof body !== 'object' || body === null) return fail(400, 'invalid')

  const payload = body as {
    email?: unknown
    productId?: unknown
    size?: unknown
    locale?: unknown
    consent?: unknown
  }
  const email = normalizeStockEmail(payload.email)
  const productId = typeof payload.productId === 'string' ? payload.productId : null
  const size = payload.size
  if (
    !email ||
    !productId ||
    !isShopSize(size) ||
    (payload.locale !== 'he' && payload.locale !== 'en') ||
    payload.consent !== true
  ) {
    return fail(400, 'invalid')
  }
  const design = await getStorefrontDesign(productId)
  if (!design) return fail(400, 'invalid')

  if (!canSendMail()) return fail(503, 'unavailable')

  const stock = await getStockSnapshot()
  if (!stock) return fail(503, 'unavailable')
  if (stock[size] > 0) return fail(409, 'in_stock')

  const subscription = await subscribeToStockNotifications({
    email,
    productId,
    size,
    locale: payload.locale,
  })
  const content = buildStockConfirmationEmail({
    locale: payload.locale,
    designName: design.name,
    size,
    confirmUrl: `${siteOrigin()}/api/shop/stock-notifications/confirm?token=${encodeURIComponent(subscription.confirmToken)}`,
    unsubscribeUrl: `${siteOrigin()}/api/shop/stock-notifications/unsubscribe?token=${encodeURIComponent(subscription.unsubscribeToken)}`,
  })

  try {
    await sendMail({
      to: email,
      subject: content.subject,
      html: content.html,
      text: content.text,
    })
  } catch {
    // The pending row stays; retrying the form rotates the token and sends a
    // fresh mail, so nothing is left permanently broken by one failed send.
    return fail(502, 'send_failed')
  }

  return NextResponse.json({ ok: true }, { status: 202, headers: NO_STORE })
}

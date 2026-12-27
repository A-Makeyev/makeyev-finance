import { NextResponse } from 'next/server'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'
import { FORM_JSON_MAX_BYTES, readJsonBody } from '@/server/http/jsonBody'
import { canSendMail } from '@/server/mail/config'
import { sendMail } from '@/server/mail/client'
import { buildPriceConfirmEmail } from '@/server/mail/shopPrice'
import { siteOrigin } from '@/config/siteUrl'
import { subscribeToPriceAlerts } from '@/server/shop/priceAlerts'
import { normalizeStockEmail } from '@/server/shop/stockNotifications'

/**
 * Starts a double opt-in price-drop subscription for the whole shop.
 *
 * One address hears about any design that gets cheaper, so no design is asked
 * for here. The response never says whether this address was already
 * subscribed, and the pending row is the same either way, so the form cannot be
 * used to probe an address. A confirmation mail is the only thing that
 * activates the subscription.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const PRICE_ALERT_RATE_LIMIT = {
  bucket: 'shop-price-alerts',
  windowSeconds: 3600,
  max: 5,
} as const

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function fail(status: number, error: string) {
  return NextResponse.json({ ok: false, error }, { status, headers: NO_STORE })
}

export async function POST(request: Request) {
  const allowed = await consumeRateLimit({
    ...PRICE_ALERT_RATE_LIMIT,
    key: clientIp(request.headers),
  })
  if (!allowed) return fail(429, 'rate_limited')

  const read = await readJsonBody(request, FORM_JSON_MAX_BYTES)
  if (!read.ok) return fail(read.status, read.error)
  const body = read.value
  if (typeof body !== 'object' || body === null) return fail(400, 'invalid')

  const payload = body as {
    email?: unknown
    locale?: unknown
    consent?: unknown
  }
  const email = normalizeStockEmail(payload.email)
  if (!email || (payload.locale !== 'he' && payload.locale !== 'en') || payload.consent !== true) {
    return fail(400, 'invalid')
  }

  if (!canSendMail()) return fail(503, 'unavailable')

  const subscription = await subscribeToPriceAlerts({
    email,
    locale: payload.locale,
  })
  // An already confirmed address stays active and is not mailed another
  // confirmation link. The response is the same as a fresh signup.
  if (subscription.alreadyActive) {
    return NextResponse.json({ ok: true }, { status: 202, headers: NO_STORE })
  }
  const content = buildPriceConfirmEmail({
    locale: payload.locale,
    confirmUrl: `${siteOrigin()}/api/shop/price-alerts/confirm?token=${encodeURIComponent(subscription.confirmToken)}`,
    unsubscribeUrl: `${siteOrigin()}/api/shop/price-alerts/unsubscribe?token=${encodeURIComponent(subscription.unsubscribeToken)}`,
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

  return NextResponse.json(
    { ok: true, unsubscribeToken: subscription.unsubscribeToken },
    { status: 202, headers: NO_STORE },
  )
}

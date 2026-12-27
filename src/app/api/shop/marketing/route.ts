import { NextResponse } from 'next/server'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'
import { FORM_JSON_MAX_BYTES, readJsonBody } from '@/server/http/jsonBody'
import { canSendMail } from '@/server/mail/config'
import { sendMail } from '@/server/mail/client'
import { buildMarketingConfirmEmail } from '@/server/mail/shopMarketing'
import { siteOrigin } from '@/config/siteUrl'
import { subscribeToMarketing } from '@/server/shop/marketing'
import { normalizeStockEmail } from '@/server/shop/stockNotifications'
import { shopMarketingInputSchema } from '@/server/shop/marketingSchema'
import {
  MARKETING_EMAIL_RATE_LIMIT,
  MARKETING_IP_RATE_LIMIT,
} from '@/features/shop/marketingConsent'

/**
 * Starts a double opt-in marketing consent for the shop.
 *
 * The request is strict (email, locale, explicit consent, no other keys) and
 * limited per IP and per normalised address. A valid request always answers
 * 202, so the endpoint cannot be used to probe whether an address is already
 * subscribed. Only the confirmation link activates the row.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function fail(status: number, error: string) {
  return NextResponse.json({ ok: false, error }, { status, headers: NO_STORE })
}

export async function POST(request: Request) {
  const allowed = await consumeRateLimit({
    bucket: 'shop-marketing-ip',
    key: clientIp(request.headers),
    ...MARKETING_IP_RATE_LIMIT,
  })
  if (!allowed) return fail(429, 'rate_limited')

  const read = await readJsonBody(request, FORM_JSON_MAX_BYTES)
  if (!read.ok) return fail(read.status, read.error)
  const body = read.value

  const parsed = shopMarketingInputSchema.safeParse(body)
  if (!parsed.success) return fail(400, 'invalid')
  const email = normalizeStockEmail(parsed.data.email)
  if (!email) return fail(400, 'invalid')

  const emailAllowed = await consumeRateLimit({
    bucket: 'shop-marketing-email',
    key: email,
    ...MARKETING_EMAIL_RATE_LIMIT,
  })
  if (!emailAllowed) return fail(429, 'rate_limited')

  if (!canSendMail()) return fail(503, 'unavailable')

  const subscription = await subscribeToMarketing({
    email,
    locale: parsed.data.locale,
  })
  if (subscription.alreadyActive) {
    return NextResponse.json({ ok: true }, { status: 202, headers: NO_STORE })
  }

  const origin = siteOrigin()
  const content = buildMarketingConfirmEmail({
    locale: parsed.data.locale,
    confirmUrl: `${origin}/api/shop/marketing/confirm?token=${encodeURIComponent(subscription.confirmToken)}`,
    unsubscribeUrl: `${origin}/api/shop/marketing/unsubscribe?token=${encodeURIComponent(subscription.unsubscribeToken)}`,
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

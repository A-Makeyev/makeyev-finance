import { NextResponse, type NextRequest } from 'next/server'
import { getPayPalConfig } from '@/server/shop/config'
import { requestOrigin, shopPath } from '@/server/shop/origin'
import { settleOrderCapture } from '@/server/shop/settle'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'

/**
 * PayPal returns the buyer here after approval.
 *
 * The capture is performed server-side with PayPal, so "paid" comes from
 * PayPal's capture response, not from the fact that the browser came back.
 * The browser then lands on a localized thank-you page; no order details are
 * placed in the URL.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function thankYou(request: NextRequest, locale: 'he' | 'en', paid: boolean) {
  const origin = requestOrigin(request)
  const path = shopPath(locale, `/shop/thank-you?status=${paid ? 'paid' : 'failed'}`)
  return NextResponse.redirect(`${origin}${path}`, 303)
}

export async function GET(request: NextRequest) {
  const allowed = await consumeRateLimit({
    bucket: 'shop-paypal-return',
    key: clientIp(request.headers),
    windowSeconds: 600,
    max: 60,
  })
  if (!allowed) {
    return NextResponse.json(
      { ok: false, error: 'rate_limited' },
      { status: 429, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const params = request.nextUrl.searchParams
  const locale = params.get('locale') === 'en' ? 'en' : 'he'
  const orderId = params.get('token')
  const config = getPayPalConfig()
  if (!orderId || !config) return thankYou(request, locale, false)

  try {
    const result = await settleOrderCapture({ config, orderId })
    if (!result.ok) {
      // A mismatch is not a payment: the order stays unpaid for review.
      console.error(`[shop] return did not settle order: ${result.reason}`)
    }
    return thankYou(request, locale, result.ok)
  } catch (error) {
    console.error(
      `[shop] capture on return failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    return thankYou(request, locale, false)
  }
}

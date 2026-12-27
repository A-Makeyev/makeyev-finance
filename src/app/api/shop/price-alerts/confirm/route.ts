import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { shopPath } from '@/server/shop/origin'
import { confirmPriceAlert } from '@/server/shop/priceAlerts'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'

/**
 * Confirmation link target.
 *
 * Redirects to the cart where the buyer started the price alert, with a status
 * the page can show. An invalid or expired token lands on the same page with
 * `notify=invalid`; the token itself is never echoed back into the browser.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const allowed = await consumeRateLimit({
    bucket: 'shop-price-alerts-token',
    key: clientIp(request.headers),
    windowSeconds: 600,
    max: 30,
  })
  if (!allowed) {
    return NextResponse.json(
      { ok: false, error: 'rate_limited' },
      { status: 429, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  const token = request.nextUrl.searchParams.get('token') ?? ''
  const result = await confirmPriceAlert(token).catch(() => null)
  const locale = result?.locale ?? 'he'
  const status = result?.ok ? 'price_confirmed' : 'invalid'
  const url = new URL(
    shopPath(locale, `/shop/bag?notify=${status}`),
    request.nextUrl.origin,
  )
  return NextResponse.redirect(url, 303)
}

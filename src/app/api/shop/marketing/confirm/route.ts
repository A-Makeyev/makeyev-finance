import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { shopPath } from '@/server/shop/origin'
import { confirmMarketingConsent } from '@/server/shop/marketing'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'

/**
 * Marketing opt-in confirmation link target.
 *
 * Redirects to the cart where the shop forms live, with a status the page can
 * show. An invalid or expired token lands on the same page with
 * `notify=marketing_invalid`; the token itself is never echoed back.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const allowed = await consumeRateLimit({
    bucket: 'shop-marketing-token',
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
  const result = await confirmMarketingConsent(token).catch(() => null)
  const locale = result?.locale ?? 'he'
  const status = result?.ok ? 'marketing_confirmed' : 'marketing_invalid'
  const url = new URL(
    shopPath(locale, `/shop/bag?notify=${status}`),
    request.nextUrl.origin,
  )
  return NextResponse.redirect(url, 303)
}

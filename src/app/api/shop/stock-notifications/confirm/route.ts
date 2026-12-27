import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { shopPath } from '@/server/shop/origin'
import { confirmStockNotification } from '@/server/shop/stockNotifications'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'

/**
 * Confirmation link target.
 *
 * Redirects to the wishlist with a status the page can show. An invalid or
 * expired token lands on the same page with `notify=invalid`; the token itself
 * is never echoed back into the browser.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const allowed = await consumeRateLimit({
    bucket: 'shop-stock-notify-token',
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
  const result = await confirmStockNotification(token).catch(() => null)
  const locale = result?.locale ?? 'he'
  const status = result?.ok ? 'confirmed' : 'invalid'
  const url = new URL(
    shopPath(locale, `/shop/wishlist?notify=${status}`),
    request.nextUrl.origin,
  )
  return NextResponse.redirect(url, 303)
}

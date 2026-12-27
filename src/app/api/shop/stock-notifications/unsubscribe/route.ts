import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { shopPath } from '@/server/shop/origin'
import { unsubscribeStockNotifications } from '@/server/shop/stockNotifications'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'

/**
 * Unsubscribe link target, present in both the confirmation and the
 * back-in-stock mail. The address is identified by the token only.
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
  const result = await unsubscribeStockNotifications(token).catch(() => null)
  const locale = result ?? 'he'
  const status = result ? 'unsubscribed' : 'invalid'
  const url = new URL(
    shopPath(locale, `/shop/wishlist?notify=${status}`),
    request.nextUrl.origin,
  )
  return NextResponse.redirect(url, 303)
}

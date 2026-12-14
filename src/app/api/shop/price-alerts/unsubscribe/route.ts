import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { shopPath } from '@/server/shop/origin'
import { unsubscribePriceAlerts } from '@/server/shop/priceAlerts'

/**
 * Unsubscribe link target, present in both the confirmation and the price-drop
 * mail. The address is identified by the token only.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') ?? ''
  const result = await unsubscribePriceAlerts(token).catch(() => null)
  const locale = result ?? 'he'
  const status = result ? 'price_unsubscribed' : 'invalid'
  const url = new URL(
    shopPath(locale, `/shop/wishlist?notify=${status}`),
    request.nextUrl.origin,
  )
  return NextResponse.redirect(url, 303)
}

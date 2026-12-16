import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { shopPath } from '@/server/shop/origin'
import { getServerSession } from '@/server/auth/session'
import {
  unsubscribePriceAlerts,
  unsubscribePriceAlertsByEmail,
} from '@/server/shop/priceAlerts'

/**
 * Unsubscribe link target, present in both the confirmation and the price-drop
 * mail. The address is identified by the token only.
 *
 * The browser's remove button uses POST: with the token saved when the buyer
 * subscribed, or with the signed-in buyer's own session email when there is no
 * local token. A browser never supplies another buyer's email.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') ?? ''
  const result = await unsubscribePriceAlerts(token).catch(() => null)
  const locale = result ?? 'he'
  const status = result ? 'price_unsubscribed' : 'invalid'
  const url = new URL(
    shopPath(locale, `/shop/bag?notify=${status}`),
    request.nextUrl.origin,
  )
  return NextResponse.redirect(url, 303)
}

export async function POST(request: Request) {
  let token = ''
  try {
    const body = (await request.json()) as { token?: unknown }
    if (typeof body?.token === 'string') token = body.token
  } catch {
    // An empty body is valid for a signed-in buyer with no local token.
  }

  if (token.length > 0) {
    const locale = await unsubscribePriceAlerts(token).catch(() => null)
    if (!locale) return NextResponse.json({ ok: false }, { status: 400 })
    return NextResponse.json({ ok: true, locale }, { status: 200 })
  }

  const session = await getServerSession()
  if (!session) return NextResponse.json({ ok: false }, { status: 401 })
  const locale = await unsubscribePriceAlertsByEmail(session.user.email).catch(() => null)
  if (!locale) return NextResponse.json({ ok: false }, { status: 404 })
  return NextResponse.json({ ok: true, locale }, { status: 200 })
}

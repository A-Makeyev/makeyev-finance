import { NextResponse, type NextRequest } from 'next/server'
import { getServerSession } from '@/server/auth/session'
import { consumeRateLimit } from '@/server/ratelimit'
import { mergeShopWishlist } from '@/server/shop/wishlists'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

export async function POST(request: NextRequest) {
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
  }

  const allowed = await consumeRateLimit({
    bucket: 'shop-wishlist',
    key: session.user.id,
    windowSeconds: 3600,
    max: 200,
  })
  if (!allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: NO_STORE })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid' }, { status: 400, headers: NO_STORE })
  }
  const record = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>
  const slugs = Array.isArray(record.slugs) ? record.slugs : []
  const added = await mergeShopWishlist(session.user.id, slugs)
  return NextResponse.json({ added }, { headers: NO_STORE })
}

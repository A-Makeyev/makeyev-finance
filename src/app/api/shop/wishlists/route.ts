import { NextResponse, type NextRequest } from 'next/server'
import { getServerSession } from '@/server/auth/session'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  addShopWishlistItem,
  listShopWishlist,
  removeShopWishlistItem,
} from '@/server/shop/wishlists'
import { isShopSlugFormat } from '@/features/shop/product'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function unauthenticated() {
  return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
}

export async function GET() {
  const session = await getServerSession()
  if (!session) return unauthenticated()
  const slugs = await listShopWishlist(session.user.id)
  return NextResponse.json({ slugs }, { headers: NO_STORE })
}

export async function POST(request: NextRequest) {
  const session = await getServerSession()
  if (!session) return unauthenticated()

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
  const slug = record.slug
  if (!isShopSlugFormat(slug)) {
    return NextResponse.json({ error: 'invalid' }, { status: 400, headers: NO_STORE })
  }
  const added = await addShopWishlistItem(session.user.id, slug)
  return NextResponse.json({ added }, { headers: NO_STORE })
}

export async function DELETE(request: NextRequest) {
  const session = await getServerSession()
  if (!session) return unauthenticated()

  let slug: unknown = request.nextUrl.searchParams.get('slug')
  if (slug === null) {
    try {
      const body = await request.json()
      slug = (body as Record<string, unknown>)?.slug
    } catch {
      slug = null
    }
  }
  if (!isShopSlugFormat(slug)) {
    return NextResponse.json({ error: 'invalid' }, { status: 400, headers: NO_STORE })
  }
  const removed = await removeShopWishlistItem(session.user.id, slug)
  return NextResponse.json({ removed }, { headers: NO_STORE })
}

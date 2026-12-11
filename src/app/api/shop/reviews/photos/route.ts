import { NextResponse, type NextRequest } from 'next/server'
import { getServerSession } from '@/server/auth/session'
import { consumeRateLimit } from '@/server/ratelimit'
import { saveShopImage } from '@/server/shop/images'
import { SHOP_REVIEW_PHOTO_RATE_LIMIT } from '@/server/shop/reviewSchema'

/**
 * POST /api/shop/reviews/photos -> stores one review photo, returns its URL
 *
 * The review itself is a JSON write, so photos go up first and the review body
 * carries only the returned paths (the schema rejects anything else). A session
 * is required, the size and image type are checked by the shared shop image
 * store, and the upload is rate-limited per user.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

/** Review photos are screenshots and fit pics, not print files: keep them small. */
const MAX_REVIEW_PHOTO_BYTES = 4 * 1024 * 1024

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE })
}

export async function POST(request: NextRequest) {
  const session = await getServerSession()
  if (!session) return json({ error: 'unauthenticated' }, 401)

  const allowed = await consumeRateLimit({
    bucket: 'shop-review-photos',
    key: session.user.id,
    ...SHOP_REVIEW_PHOTO_RATE_LIMIT,
  })
  if (!allowed) return json({ error: 'rate_limited' }, 429)

  let file: FormDataEntryValue | null
  try {
    file = (await request.formData()).get('file')
  } catch {
    return json({ error: 'invalid' }, 400)
  }
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_REVIEW_PHOTO_BYTES) {
    return json({ error: 'invalid' }, 400)
  }

  try {
    const url = await saveShopImage(file)
    return json({ url }, 201)
  } catch (error) {
    // saveShopImage only throws for an empty, oversized or unsupported file; a
    // database failure is a 503, so the client can tell the two apart.
    const message = error instanceof Error ? error.message : ''
    if (message.includes('[shop] image')) return json({ error: 'invalid' }, 400)
    console.error(`[shop] review photo upload failed: ${message || 'unknown error'}`)
    return json({ error: 'unavailable' }, 503)
  }
}

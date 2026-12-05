import { NextResponse } from 'next/server'
import { getShopImage } from '@/server/shop/images'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CACHE = {
  // An id never changes its bytes: replacing a photo stores a new id.
  'Cache-Control': 'public, max-age=31536000, immutable',
} as const

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const image = await getShopImage(id).catch(() => null)
  if (!image) return new NextResponse(null, { status: 404 })

  return new NextResponse(new Uint8Array(image.data), {
    status: 200,
    headers: {
      'Content-Type': image.contentType,
      'Content-Length': String(image.data.length),
      ...CACHE,
    },
  })
}

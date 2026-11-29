import { NextResponse, type NextRequest } from 'next/server'
import { requestOrigin, shopPath } from '@/server/shop/origin'
import { releaseOrderHold } from '@/server/shop/stock'

/**
 * PayPal sends a buyer here when they cancel on its approval page.
 *
 * The reference id in the query is ours and unguessable; releasing is a no-op
 * for a paid or in-flight capture. The stock returns immediately instead of
 * waiting for the hold to expire. The cart itself is still in the browser, so
 * the buyer lands back on the bag with the items they had.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const locale = params.get('locale') === 'en' ? 'en' : 'he'
  const referenceId = params.get('ref')
  if (referenceId) {
    try {
      await releaseOrderHold(referenceId)
    } catch (error) {
      console.error(
        `[shop] cancel release failed: ${error instanceof Error ? error.message : 'unknown error'}`,
      )
    }
  }

  const path = shopPath(locale, '/shop/bag?canceled=1')
  return NextResponse.redirect(`${requestOrigin(request)}${path}`, 303)
}

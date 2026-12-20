import { NextResponse } from 'next/server'
import { handlePrimeRate } from '@/server/rates/prime'

/**
 * GET /api/rates/prime - verified Bank of Israel prime-rate anchor.
 *
 * The browser never calls the BOI API directly; the server fetches, validates
 * and caches the policy rate, then returns the calculated prime plus its
 * publication date and status.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const result = await handlePrimeRate()
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

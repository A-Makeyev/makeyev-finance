import { NextResponse } from 'next/server'
import { handleTrackDefaultRates } from '@/server/rates/defaults'

/**
 * GET /api/rates/defaults - the track-type default-rate data source.
 *
 * Node runtime: the service parses legacy BIFF8 workbooks with SheetJS and
 * uses node:fs persistence. The browser only ever sees the normalized rates.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const result = await handleTrackDefaultRates()
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

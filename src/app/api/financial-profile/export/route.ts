import { NextResponse } from 'next/server'
import { getServerSession } from '@/server/auth/session'
import { getFinancialProfile } from '@/server/profile/repo'

/**
 * JSON export of the caller's own financial profile.
 *
 * GET /api/financial-profile/export -> `{ exportedAt, profile }` as a download
 *
 * Only the session's own profile is ever read. The response is never cached
 * and is an attachment, so it does not render in the page or linger in a shared
 * cache. A signed-out caller gets 401 and an empty profile gets 404 instead of
 * an invented document.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

export async function GET() {
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
  }

  const profile = await getFinancialProfile(session.user.id)
  if (!profile) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
  }

  const body = JSON.stringify({ exportedAt: new Date().toISOString(), profile }, null, 2)
  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="financial-profile.json"',
      'Cache-Control': 'no-store',
    },
  })
}

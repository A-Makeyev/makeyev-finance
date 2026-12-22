import { NextResponse } from 'next/server'
import { listClientCaseShares } from '@/server/crm/repo'
import { NO_STORE, requireSessionUser } from '@/server/crm/http'

/**
 * GET /api/case-shares -> the signed-in account's own advisor share records,
 * across all of their mixes. Used by the client workspace to show share status
 * and let the client revoke a share.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response
  const shares = await listClientCaseShares(auth.user.id)
  return NextResponse.json({ shares }, { headers: NO_STORE })
}

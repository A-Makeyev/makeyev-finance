import { NextResponse } from 'next/server'
import { getAdvisorReport } from '@/server/crm/reportsRepo'
import { NO_STORE, errorResponse, requireAdvisorUser } from '@/server/crm/http'

/**
 * GET /api/advisor-reports -> scoped case, task, workflow and survey report.
 *
 * Admins cover every non-revoked case; advisors cover assigned or shared
 * non-revoked cases only. Every figure comes from stored records in that
 * scope, and the CSV export runs the same computation under the same check.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const view = await getAdvisorReport(auth.user)
  if (!view) return errorResponse('forbidden', 403)
  return NextResponse.json(view, { headers: NO_STORE })
}

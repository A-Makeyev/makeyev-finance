import { getAdvisorReport } from '@/server/crm/reportsRepo'
import {
  apiErrorResponse,
  apiJsonResponse,
  apiOwnerActor,
  authorizeApiRequest,
  runApiOperation,
} from '@/server/api/http'

/**
 * GET /api/v1/reports -> scoped case, task, workflow and survey report.
 *
 * Requires reports:read and an advisor or admin owner role. Scope comes only
 * from the key owner account: admins cover every non-revoked case, advisors
 * cover assigned or shared non-revoked cases only. It calls the same report
 * builder as the advisor workspace and its CSV export.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await authorizeApiRequest(request, { scope: 'reports:read', minRole: 'advisor' })
  if (!auth.ok) return auth.response
  return runApiOperation('reports.get', auth.auth, async () => {
    const view = await getAdvisorReport(apiOwnerActor(auth.auth))
    if (!view) {
      return apiErrorResponse(
        'forbidden',
        'The key owner account does not have permission for reports.',
        403,
        auth.auth.requestId,
      )
    }
    return apiJsonResponse(auth.auth, {
      report: view.report,
      scope: view.scope,
      generatedAt: view.generatedAt,
    })
  })
}

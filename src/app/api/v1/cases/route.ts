import { parseCaseListQuery } from '@/server/crm/schema'
import { listAdvisorCases } from '@/server/crm/repo'
import {
  apiErrorResponse,
  apiJsonResponse,
  apiOwnerActor,
  authorizeApiRequest,
  runApiOperation,
} from '@/server/api/http'

/**
 * GET /api/v1/cases -> paginated cases visible to the key owner.
 *
 * Requires cases:read and an advisor or admin owner role. Admins see every
 * non-revoked case; advisors see only cases assigned to or shared with them.
 * The same access rules as the advisor workspace apply on every request.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await authorizeApiRequest(request, { scope: 'cases:read', minRole: 'advisor' })
  if (!auth.ok) return auth.response
  return runApiOperation('cases.list', auth.auth, async () => {
    const url = new URL(request.url)
    const params: Record<string, string> = {}
    url.searchParams.forEach((value, key) => {
      if (!(key in params)) params[key] = value
    })
    const query = parseCaseListQuery(params)
    if (!query) {
      return apiErrorResponse(
        'invalid_query',
        'Query parameters must be q, stage, page and pageSize within their limits.',
        400,
        auth.auth.requestId,
      )
    }
    const result = await listAdvisorCases(apiOwnerActor(auth.auth), query)
    return apiJsonResponse(auth.auth, { ...result })
  })
}

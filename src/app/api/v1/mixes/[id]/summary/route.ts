import { dealOverviewFromSavedMix } from '@/features/advisor/dealOverview'
import {
  apiErrorResponse,
  apiJsonResponse,
  authorizeApiRequest,
  runApiOperation,
} from '@/server/api/http'
import { findSavedMix } from '@/server/mixes/repo'

/**
 * GET /api/v1/mixes/:id/summary -> simulation summary of one owned saved mix.
 *
 * Requires mixes:read. The mix lookup is scoped by the key owner's id, so a
 * guessed or foreign id answers 404 without revealing whether it exists. The
 * summary is computed live by the shared overview helper; missing scenario
 * values stay null and are never replaced with zero.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeApiRequest(request, { scope: 'mixes:read' })
  if (!auth.ok) return auth.response
  return runApiOperation('mixes.summary', auth.auth, async () => {
    const { id } = await params
    const mix = await findSavedMix(auth.auth.owner.id, id)
    if (!mix) {
      return apiErrorResponse('not_found', 'The saved mix was not found.', 404, auth.auth.requestId)
    }
    const summary = dealOverviewFromSavedMix(mix)
    return apiJsonResponse(auth.auth, { summary })
  })
}

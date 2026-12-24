import { authorizeApiRequest, apiJsonResponse, runApiOperation } from '@/server/api/http'
import { listSavedMixes } from '@/server/mixes/repo'
import { MAX_SAVED_MIXES } from '@/server/mixes/schema'

/**
 * GET /api/v1/mixes -> the key owner's own saved mixes.
 *
 * Requires the mixes:read scope. The owner comes only from the authenticated
 * credential; no user id parameter exists. Available to any owner role
 * because every signed-in role may own saved mixes.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await authorizeApiRequest(request, { scope: 'mixes:read' })
  if (!auth.ok) return auth.response
  return runApiOperation('mixes.list', auth.auth, async () => {
    const mixes = await listSavedMixes(auth.auth.owner.id)
    return apiJsonResponse(auth.auth, { mixes, max: MAX_SAVED_MIXES })
  })
}

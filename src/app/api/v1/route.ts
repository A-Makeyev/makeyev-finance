import {
  API_ENDPOINTS,
  API_VERSION,
} from '@/server/api/contract'
import { apiJsonResponse, authorizeApiRequest } from '@/server/api/http'

/**
 * GET /api/v1 -> API version and contract discovery for a valid key.
 *
 * Returns the scopes held by the presented key, the effective owner role and
 * the endpoint list. Any active key may call it. See docs/API.md for the full
 * authentication, permissions, error and compatibility contract.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await authorizeApiRequest(request)
  if (!auth.ok) return auth.response
  return apiJsonResponse(auth.auth, {
    scopes: auth.auth.scopes,
    ownerRole: auth.auth.owner.role,
    endpoints: API_ENDPOINTS,
    contract: API_VERSION,
  })
}

import type { NextResponse } from 'next/server'
import { roleSatisfies } from '../auth/roles'
import {
  errorResponse,
  requireSessionUser,
  type AuthenticatedUser,
} from '../crm/http'

/**
 * Admin gate for partner directory management. Re-checks the session role on
 * every request; the pages and components never decide authorization alone.
 */
export async function requirePartnerAdmin(): Promise<
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse }
> {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth
  if (!roleSatisfies(auth.user.role, 'admin')) {
    return { ok: false, response: errorResponse('forbidden', 403) }
  }
  return auth
}

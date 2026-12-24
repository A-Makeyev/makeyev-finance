import { NextResponse } from 'next/server'
import { requireAdminSession } from '@/server/auth/admin'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { errorResponse, NO_STORE } from '@/server/crm/http'
import { revokeApiCredential } from '@/server/api/credentialsRepo'

/**
 * DELETE /api/admin/api-credentials/:id -> revoke a credential.
 *
 * Revocation is immediate and idempotent: the next request with that secret is
 * refused. Only metadata and the changed flag are audited. The session route is
 * admin-only.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CREDENTIAL_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await requireAdminSession()
  if (!access.ok) {
    return access.reason === 'signed_out'
      ? errorResponse('unauthenticated', 401)
      : errorResponse('forbidden', 403)
  }
  const allowed = await consumeRateLimit({
    bucket: 'api-credentials',
    key: access.session.user.id,
    ...CREDENTIAL_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await revokeApiCredential(access.session.user.id, id)
  if (!result.ok) return errorResponse('not_found', 404)

  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'api.credential.revoke',
    targetType: 'api_credential',
    targetId: result.credential.id,
    metadata: { changed: result.changed, ownerId: result.credential.ownerId },
  })
  return NextResponse.json(
    { credential: result.credential, changed: result.changed },
    { headers: NO_STORE },
  )
}

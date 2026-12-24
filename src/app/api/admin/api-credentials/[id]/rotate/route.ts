import { NextResponse } from 'next/server'
import { requireAdminSession } from '@/server/auth/admin'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { errorResponse, NO_STORE } from '@/server/crm/http'
import { rotateApiCredential } from '@/server/api/credentialsRepo'

/**
 * POST /api/admin/api-credentials/:id/rotate -> replace the secret.
 *
 * The old secret stops working on the next request because the stored hash is
 * replaced. The new plaintext secret is returned once and never logged or
 * audited. Revoked credentials cannot be rotated (invalid_state).
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CREDENTIAL_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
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
  const result = await rotateApiCredential(access.session.user.id, id)
  if (!result.ok) {
    if (result.reason === 'not_found') return errorResponse('not_found', 404)
    if (result.reason === 'invalid_state') return errorResponse('invalid_state', 409)
    return errorResponse('invalid', 400)
  }

  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'api.credential.rotate',
    targetType: 'api_credential',
    targetId: result.credential.id,
    metadata: { scopeCount: result.credential.scopes.length, ownerId: result.credential.ownerId },
  })
  return NextResponse.json(
    { credential: result.credential, secret: result.secret },
    { headers: NO_STORE },
  )
}

import { NextResponse } from 'next/server'
import { requireAdminSession } from '@/server/auth/admin'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { errorResponse, NO_STORE, readJsonBody } from '@/server/crm/http'
import { createApiCredentialInputSchema } from '@/server/api/schema'
import { createApiCredential, listApiCredentials } from '@/server/api/credentialsRepo'

/**
 * GET  /api/admin/api-credentials -> credential metadata (never secrets/hashes)
 * POST /api/admin/api-credentials -> create a scoped key; the secret is shown once
 *
 * Admin-only through the same session gate as the other admin routes. The
 * plaintext secret appears only in the 201 response and is never logged,
 * listed or written to audit metadata.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CREDENTIAL_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const

export async function GET() {
  const access = await requireAdminSession()
  if (!access.ok) {
    return access.reason === 'signed_out'
      ? errorResponse('unauthenticated', 401)
      : errorResponse('forbidden', 403)
  }
  const credentials = await listApiCredentials()
  return NextResponse.json({ credentials }, { headers: NO_STORE })
}

export async function POST(request: Request) {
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

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = createApiCredentialInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const result = await createApiCredential(access.session.user.id, parsed.data)
  if (!result.ok) {
    if (result.reason === 'owner_not_found') return errorResponse('owner_not_found', 404)
    if (result.reason === 'credential_limit') return errorResponse('credential_limit', 409)
    return errorResponse('invalid', 400)
  }

  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'api.credential.create',
    targetType: 'api_credential',
    targetId: result.credential.id,
    metadata: {
      scopeCount: result.credential.scopes.length,
      scopes: result.credential.scopes.join(' '),
      ownerId: result.credential.ownerId,
    },
  })
  return NextResponse.json(
    { credential: result.credential, secret: result.secret },
    { status: 201, headers: NO_STORE },
  )
}

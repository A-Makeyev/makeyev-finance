import { NextResponse } from 'next/server'
import { requireAdminSession } from '@/server/auth/admin'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  DOCUMENT_LIBRARY_WRITE_RATE_LIMIT,
  documentLibraryInputSchema,
} from '@/server/crm/documentsSchema'
import {
  createDocumentLibraryItem,
  listDocumentLibrary,
} from '@/server/crm/documentsRepo'
import { NO_STORE, errorResponse, readJsonBody, requireSessionUser } from '@/server/crm/http'

/**
 * GET  /api/document-library -> official link registry for signed-in users
 * POST /api/document-library -> add an official link (admin only)
 *
 * The registry stores metadata and https links only; no document bytes are
 * copied or hosted here.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response
  const items = await listDocumentLibrary()
  return NextResponse.json({ items }, { headers: NO_STORE })
}

export async function POST(request: Request) {
  const admin = await requireAdminSession()
  if (!admin.ok) {
    return admin.reason === 'signed_out'
      ? errorResponse('unauthenticated', 401)
      : errorResponse('forbidden', 403)
  }
  const actorId = admin.session.user.id
  const allowed = await consumeRateLimit({
    bucket: 'document-library',
    key: actorId,
    ...DOCUMENT_LIBRARY_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = documentLibraryInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const result = await createDocumentLibraryItem(
    { id: actorId, role: 'admin' },
    parsed.data,
  )
  if (!result.ok) {
    if (result.reason === 'forbidden') return errorResponse('forbidden', 403)
    return errorResponse('invalid', 409)
  }

  await recordAuditEvent({
    ...auditActor(admin.session.user),
    action: 'document_library.update',
    targetType: 'document_library_item',
    targetId: result.item.id,
    metadata: {
      language: result.item.language,
      hasVersion: result.item.versionLabel !== null,
      hasEffectiveDate: result.item.effectiveDate !== null,
      created: true,
    },
  })
  return NextResponse.json({ item: result.item }, { status: 201, headers: NO_STORE })
}

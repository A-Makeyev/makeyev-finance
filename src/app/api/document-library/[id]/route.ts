import { NextResponse } from 'next/server'
import { requireAdminSession } from '@/server/auth/admin'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  DOCUMENT_LIBRARY_WRITE_RATE_LIMIT,
  documentLibraryInputSchema,
} from '@/server/crm/documentsSchema'
import {
  deleteDocumentLibraryItem,
  updateDocumentLibraryItem,
} from '@/server/crm/documentsRepo'
import { NO_STORE, errorResponse, readJsonBody } from '@/server/crm/http'

/**
 * PUT    /api/document-library/:id -> edit an official link (admin only)
 * DELETE /api/document-library/:id -> remove an official link (admin only)
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

async function adminActor() {
  const admin = await requireAdminSession()
  if (!admin.ok) {
    return {
      ok: false as const,
      response:
        admin.reason === 'signed_out'
          ? errorResponse('unauthenticated', 401)
          : errorResponse('forbidden', 403),
    }
  }
  return { ok: true as const, admin }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await adminActor()
  if (!auth.ok) return auth.response
  const { admin } = auth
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

  const { id } = await params
  const result = await updateDocumentLibraryItem(
    { id: actorId, role: 'admin' },
    id,
    parsed.data,
  )
  if (!result.ok) {
    if (result.reason === 'forbidden') return errorResponse('forbidden', 403)
    return errorResponse('not_found', 404)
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
      created: false,
    },
  })
  return NextResponse.json({ item: result.item }, { headers: NO_STORE })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await adminActor()
  if (!auth.ok) return auth.response
  const { admin } = auth
  const actorId = admin.session.user.id

  const allowed = await consumeRateLimit({
    bucket: 'document-library',
    key: actorId,
    ...DOCUMENT_LIBRARY_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await deleteDocumentLibraryItem({ id: actorId, role: 'admin' }, id)
  if (!result.ok) {
    if (result.reason === 'forbidden') return errorResponse('forbidden', 403)
    return errorResponse('not_found', 404)
  }

  await recordAuditEvent({
    ...auditActor(admin.session.user),
    action: 'document_library.update',
    targetType: 'document_library_item',
    targetId: result.itemId,
    metadata: { deleted: true },
  })
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}

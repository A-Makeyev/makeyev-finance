import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { NO_STORE, errorResponse, readJsonBody } from '@/server/crm/http'
import { requirePartnerAdmin } from '@/server/partners/http'
import { deletePartner, getPartner, updatePartner } from '@/server/partners/repo'
import { PARTNER_WRITE_RATE_LIMIT, partnerUpdateInputSchema } from '@/server/partners/schema'

/**
 * PATCH  /api/partners/:id -> admin edits a directory record
 * DELETE /api/partners/:id -> admin removes a directory record
 *
 * Existing referrals keep their provider snapshot after deletion.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const idSchema = z.string().uuid()

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePartnerAdmin()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'partners-admin',
    key: auth.user.id,
    ...PARTNER_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  if (!idSchema.safeParse(id).success) return errorResponse('not_found', 404)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = partnerUpdateInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const result = await updatePartner(id, parsed.data)
  if (!result.ok) {
    if (result.reason === 'not_found') return errorResponse('not_found', 404)
    return errorResponse('invalid', 400)
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'partner.update',
    targetType: 'partner',
    targetId: result.partner.id,
    metadata: {
      category: result.partner.category,
      affiliate: result.partner.affiliate,
      enabled: result.partner.enabled,
    },
  })
  return NextResponse.json({ partner: result.partner }, { headers: NO_STORE })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePartnerAdmin()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'partners-admin',
    key: auth.user.id,
    ...PARTNER_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  if (!idSchema.safeParse(id).success) return errorResponse('not_found', 404)

  const existing = await getPartner(id)
  if (!existing) return errorResponse('not_found', 404)
  const deleted = await deletePartner(id)
  if (!deleted) return errorResponse('not_found', 404)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'partner.delete',
    targetType: 'partner',
    targetId: id,
    metadata: { category: existing.category, affiliate: existing.affiliate },
  })
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireSessionUser,
} from '@/server/crm/http'
import { requirePartnerAdmin } from '@/server/partners/http'
import {
  getReferral,
  updateReferralStatus,
  withdrawReferral,
} from '@/server/partners/repo'
import {
  PARTNER_REFERRAL_RATE_LIMIT,
  canViewReferral,
  referralStatusInputSchema,
} from '@/server/partners/schema'

/**
 * GET    /api/partner-referrals/:id -> owner or admin
 * PATCH  /api/partner-referrals/:id -> admin updates status (not withdrawn)
 * DELETE /api/partner-referrals/:id -> owner withdraws consent (terminal)
 *
 * Another user's id answers the same 404 as a missing id. Withdrawal clears
 * the shared contact fields; an admin cannot withdraw on the owner's behalf.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const idSchema = z.string().uuid()

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const { id } = await params
  if (!idSchema.safeParse(id).success) return errorResponse('not_found', 404)
  const referral = await getReferral(id)
  if (!referral || !canViewReferral(auth.user, referral)) {
    return errorResponse('not_found', 404)
  }
  return NextResponse.json({ referral }, { headers: NO_STORE })
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePartnerAdmin()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'partner-referrals-admin',
    key: auth.user.id,
    ...PARTNER_REFERRAL_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  if (!idSchema.safeParse(id).success) return errorResponse('not_found', 404)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = referralStatusInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const result = await updateReferralStatus(id, parsed.data.status)
  if (!result.ok) {
    if (result.reason === 'not_found') return errorResponse('not_found', 404)
    return errorResponse(result.reason, 409)
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'partner.referral.update',
    targetType: 'partner_referral',
    targetId: result.referral.id,
    metadata: {
      status: result.referral.status,
      partnerId: result.referral.partnerId,
    },
  })
  return NextResponse.json({ referral: result.referral }, { headers: NO_STORE })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'partner-referrals',
    key: auth.user.id,
    ...PARTNER_REFERRAL_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  if (!idSchema.safeParse(id).success) return errorResponse('not_found', 404)

  const result = await withdrawReferral(auth.user.id, id)
  if (!result.ok) return errorResponse('not_found', 404)

  if (result.changed) {
    await recordAuditEvent({
      ...auditActor(auth.user),
      action: 'partner.referral.withdraw',
      targetType: 'partner_referral',
      targetId: result.referral.id,
      metadata: { status: result.referral.status },
    })
  }
  return NextResponse.json(
    { referral: result.referral, changed: result.changed },
    { headers: NO_STORE },
  )
}

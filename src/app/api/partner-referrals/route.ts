import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireSessionUser,
} from '@/server/crm/http'
import { createReferral, listAllReferrals, listReferralsForUser } from '@/server/partners/repo'
import {
  PARTNER_REFERRAL_RATE_LIMIT,
  referralInputSchema,
} from '@/server/partners/schema'

/**
 * GET  /api/partner-referrals -> the caller's own referral requests; an admin
 *                              may pass ?scope=all for the management queue
 * POST /api/partner-referrals -> explicit-consent referral request
 *
 * The owner id comes only from the session. Only the contact fields entered
 * in the request are stored, and the audit event never carries them.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const scope = new URL(request.url).searchParams.get('scope')
  const referrals =
    auth.user.role === 'admin' && scope === 'all'
      ? await listAllReferrals()
      : await listReferralsForUser(auth.user.id)
  return NextResponse.json({ referrals }, { headers: NO_STORE })
}

export async function POST(request: Request) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'partner-referrals',
    key: auth.user.id,
    ...PARTNER_REFERRAL_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = referralInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)
  if (!parsed.data.consent) return errorResponse('consent_required', 400)

  const result = await createReferral(auth.user.id, {
    partnerId: parsed.data.partnerId,
    contactEmail: parsed.data.contactEmail,
    phone: parsed.data.phone,
    note: parsed.data.note,
  })
  if (!result.ok) return errorResponse('partner_not_found', 404)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'partner.referral.create',
    targetType: 'partner_referral',
    targetId: result.referral.id,
    metadata: {
      partnerId: result.referral.partnerId,
      category: result.referral.partnerCategory,
      affiliate: result.referral.partnerAffiliate,
      status: result.referral.status,
    },
  })
  return NextResponse.json(
    { referral: result.referral },
    { status: 201, headers: NO_STORE },
  )
}

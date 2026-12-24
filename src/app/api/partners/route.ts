import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireSessionUser,
} from '@/server/crm/http'
import { requirePartnerAdmin } from '@/server/partners/http'
import { createPartner, listEnabledPartners } from '@/server/partners/repo'
import {
  PARTNER_WRITE_RATE_LIMIT,
  partnerInputSchema,
  type PartnerRecord,
} from '@/server/partners/schema'

/**
 * GET  /api/partners -> enabled directory in stable alphabetical order
 * POST /api/partners -> admin creates a directory record
 *
 * The public list never includes internal notes. There is no commission or
 * payment field anywhere in the schema, so display order cannot be bought.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function publicPartner(partner: PartnerRecord) {
  return {
    id: partner.id,
    name: partner.name,
    category: partner.category,
    serviceRegion: partner.serviceRegion,
    specialty: partner.specialty,
    contactEmail: partner.contactEmail,
    phone: partner.phone,
    website: partner.website,
    affiliate: partner.affiliate,
    affiliateTerms: partner.affiliateTerms,
    enabled: partner.enabled,
  }
}

export async function GET() {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response
  const partners = await listEnabledPartners()
  return NextResponse.json({ partners: partners.map(publicPartner) }, { headers: NO_STORE })
}

export async function POST(request: Request) {
  const auth = await requirePartnerAdmin()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'partners-admin',
    key: auth.user.id,
    ...PARTNER_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = partnerInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const partner = await createPartner(parsed.data)
  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'partner.create',
    targetType: 'partner',
    targetId: partner.id,
    metadata: {
      category: partner.category,
      affiliate: partner.affiliate,
      enabled: partner.enabled,
    },
  })
  return NextResponse.json({ partner }, { status: 201, headers: NO_STORE })
}

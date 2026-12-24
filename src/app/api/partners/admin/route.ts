import { NextResponse } from 'next/server'
import { NO_STORE } from '@/server/crm/http'
import { requirePartnerAdmin } from '@/server/partners/http'
import { listAllPartners } from '@/server/partners/repo'

/**
 * GET /api/partners/admin -> admin-only full directory including disabled
 * records and internal notes.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requirePartnerAdmin()
  if (!auth.ok) return auth.response
  const partners = await listAllPartners()
  return NextResponse.json({ partners }, { headers: NO_STORE })
}

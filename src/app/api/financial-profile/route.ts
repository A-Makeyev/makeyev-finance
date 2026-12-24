import { NextResponse, type NextRequest } from 'next/server'
import { getServerSession } from '@/server/auth/session'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  auditActor,
  recordAuditEvent,
} from '@/server/audit/log'
import {
  deleteFinancialProfile,
  getFinancialProfile,
  saveFinancialProfile,
} from '@/server/profile/repo'
import {
  FINANCIAL_PROFILE_RATE_LIMIT,
  financialProfileInputSchema,
  profileEntryCounts,
} from '@/server/profile/schema'
import {
  clearInsuranceReminders,
  syncInsuranceReminders,
} from '@/server/partners/repo'
import {
  clearMortgageResetReminders,
  syncMortgageResetReminders,
} from '@/server/alerts/mortgageRepo'

/**
 * The signed-in user's financial profile.
 *
 * GET    /api/financial-profile -> the caller's own profile, or `{ profile: null }`
 * PUT    /api/financial-profile -> replaces the caller's profile with validated input
 * DELETE /api/financial-profile -> removes the caller's profile
 *
 * The caller comes only from the server session; the client never supplies a
 * user id. All records are manual and the server stamps that provenance, so a
 * request cannot claim its figures were imported or verified. Audit metadata
 * holds only per-section counts, never amounts, labels or dates.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function unauthorised() {
  return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
}

export async function GET() {
  const session = await getServerSession()
  if (!session) return unauthorised()

  const profile = await getFinancialProfile(session.user.id)
  return NextResponse.json({ profile }, { headers: NO_STORE })
}

export async function PUT(request: NextRequest) {
  const session = await getServerSession()
  if (!session) return unauthorised()

  const allowed = await consumeRateLimit({
    bucket: 'financial-profile',
    key: session.user.id,
    ...FINANCIAL_PROFILE_RATE_LIMIT,
  })
  if (!allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: NO_STORE })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid' }, { status: 400, headers: NO_STORE })
  }

  const parsed = financialProfileInputSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid' }, { status: 400, headers: NO_STORE })
  }

  const profile = await saveFinancialProfile(session.user.id, parsed.data)
  try {
    await syncInsuranceReminders(session.user.id, profile.insurances)
  } catch (error) {
    console.error(
      `[insurance-reminders] sync failed: ${error instanceof Error ? error.name : 'unknown error'}`,
    )
  }
  try {
    await syncMortgageResetReminders(session.user.id, profile.mortgages)
  } catch (error) {
    console.error(
      `[mortgage-reminders] sync failed: ${error instanceof Error ? error.name : 'unknown error'}`,
    )
  }
  await recordAuditEvent({
    ...auditActor(session.user),
    action: 'profile.update',
    targetType: 'financial_profile',
    targetId: session.user.id,
    metadata: profileEntryCounts(profile),
  })
  return NextResponse.json({ profile }, { headers: NO_STORE })
}

export async function DELETE() {
  const session = await getServerSession()
  if (!session) return unauthorised()

  const removed = await deleteFinancialProfile(session.user.id)
  if (removed) {
    try {
      await clearInsuranceReminders(session.user.id)
    } catch (error) {
      console.error(
        `[insurance-reminders] clear failed: ${error instanceof Error ? error.name : 'unknown error'}`,
      )
    }
    try {
      await clearMortgageResetReminders(session.user.id)
    } catch (error) {
      console.error(
        `[mortgage-reminders] clear failed: ${error instanceof Error ? error.name : 'unknown error'}`,
      )
    }
    await recordAuditEvent({
      ...auditActor(session.user),
      action: 'profile.delete',
      targetType: 'financial_profile',
      targetId: session.user.id,
    })
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}

import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { recordAuditEvent } from '@/server/audit/log'
import { unsubscribeMortgageResetReminderByToken } from '@/server/alerts/mortgageRepo'

/**
 * GET /api/mortgage-reminders/unsubscribe?token=...
 *
 * One-click unsubscribe target in personal mortgage reset reminder emails.
 * The token cancels that reminder row and turns the matching profile entry's
 * reset-reminder flag off. Invalid tokens redirect with an error status.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function profileUrl(request: NextRequest, locale: 'he' | 'en', status: string): URL {
  const prefix = locale === 'en' ? '/en' : ''
  return new URL(`${prefix}/profile?alerts=${status}#profile-alerts`, request.nextUrl.origin)
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') ?? ''
  const result = await unsubscribeMortgageResetReminderByToken(token).catch(() => null)
  if (!result) {
    return NextResponse.redirect(profileUrl(request, 'he', 'invalid'), 303)
  }

  await recordAuditEvent({
    actorId: null,
    actorRole: null,
    action: 'alerts.mortgage_reminder.unsubscribe',
    targetType: 'mortgage_reset_reminder',
    targetId: result.id,
    metadata: { status: 'cancelled', via: 'email_link' },
  })

  return NextResponse.redirect(
    profileUrl(
      request,
      result.locale,
      result.changed ? 'mortgage-unsubscribed' : 'mortgage-already',
    ),
    303,
  )
}

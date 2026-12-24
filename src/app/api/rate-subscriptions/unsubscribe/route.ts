import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { recordAuditEvent } from '@/server/audit/log'
import { unsubscribeRateSubscriptionByToken } from '@/server/alerts/repo'

/**
 * GET /api/rate-subscriptions/unsubscribe?token=...
 *
 * One-click unsubscribe target in every rate-change email. The token alone
 * identifies the subscription; invalid tokens never reveal whether another
 * token exists. The response is a redirect to the profile alert preferences
 * with a status query that the panel renders in the subscription language.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function profileUrl(request: NextRequest, locale: 'he' | 'en', status: string): URL {
  const prefix = locale === 'en' ? '/en' : ''
  return new URL(`${prefix}/profile?alerts=${status}#profile-alerts`, request.nextUrl.origin)
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') ?? ''
  const result = await unsubscribeRateSubscriptionByToken(token).catch(() => null)
  if (!result) {
    return NextResponse.redirect(profileUrl(request, 'he', 'invalid'), 303)
  }

  await recordAuditEvent({
    actorId: null,
    actorRole: null,
    action: 'alerts.subscription.unsubscribe',
    targetType: 'rate_subscription',
    targetId: result.id,
    metadata: { status: 'unsubscribed', via: 'email_link' },
  })

  return NextResponse.redirect(
    profileUrl(
      request,
      result.locale,
      result.changed ? 'rate-unsubscribed' : 'rate-already',
    ),
    303,
  )
}

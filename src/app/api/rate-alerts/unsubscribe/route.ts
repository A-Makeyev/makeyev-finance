import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { recordAuditEvent } from '@/server/audit/log'
import { unsubscribeOfferExpiryByToken } from '@/server/alerts/repo'

/**
 * GET /api/rate-alerts/unsubscribe?token=...
 *
 * One-click unsubscribe target in saved-offer rate-expiry emails. It disables
 * the account's saved-offer expiry emails (the preference can be re-enabled in
 * the profile alerts panel). Invalid tokens redirect with an error status and
 * never echo the token back.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function profileUrl(request: NextRequest, locale: 'he' | 'en', status: string): URL {
  const prefix = locale === 'en' ? '/en' : ''
  return new URL(`${prefix}/profile?alerts=${status}#profile-alerts`, request.nextUrl.origin)
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') ?? ''
  const result = await unsubscribeOfferExpiryByToken(token).catch(() => null)
  if (!result) {
    return NextResponse.redirect(profileUrl(request, 'he', 'invalid'), 303)
  }

  await recordAuditEvent({
    actorId: null,
    actorRole: null,
    action: 'alerts.preferences.update',
    targetType: 'alert_preferences',
    targetId: result.id,
    metadata: { offerExpiryEnabled: false, via: 'email_link' },
  })

  return NextResponse.redirect(
    profileUrl(
      request,
      result.locale,
      result.changed ? 'offer-unsubscribed' : 'offer-already',
    ),
    303,
  )
}

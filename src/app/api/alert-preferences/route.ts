import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireSessionUser,
} from '@/server/crm/http'
import {
  getOrCreateAlertPreference,
  updateAlertPreference,
} from '@/server/alerts/repo'
import {
  ALERT_PREFERENCE_RATE_LIMIT,
  alertPreferenceInputSchema,
} from '@/server/alerts/schema'

/**
 * GET /api/alert-preferences -> the caller's saved-offer expiry preference
 * PUT /api/alert-preferences -> turn saved-offer expiry emails on or off
 *
 * Rows are keyed by the session user id. The response exposes only the
 * boolean and update time, never the unsubscribe token. Toggling on is an
 * explicit opt-in; toggling off is recorded with an unsubscribe timestamp.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response
  const preference = await getOrCreateAlertPreference(auth.user.id)
  return NextResponse.json(
    {
      preferences: {
        offerExpiryEmails: preference.offerExpiryEmails,
        updatedAt: preference.updatedAt,
      },
    },
    { headers: NO_STORE },
  )
}

export async function PUT(request: Request) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'alert-preferences',
    key: auth.user.id,
    ...ALERT_PREFERENCE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = alertPreferenceInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const preference = await updateAlertPreference(
    auth.user.id,
    parsed.data.offerExpiryEmails,
  )
  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'alerts.preferences.update',
    targetType: 'alert_preferences',
    targetId: auth.user.id,
    metadata: { offerExpiryEnabled: preference.offerExpiryEmails },
  })

  return NextResponse.json(
    {
      preferences: {
        offerExpiryEmails: preference.offerExpiryEmails,
        updatedAt: preference.updatedAt,
      },
    },
    { headers: NO_STORE },
  )
}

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
  listRateSubscriptions,
  publicRateSubscription,
  subscribeToRateAlerts,
} from '@/server/alerts/repo'
import {
  RATE_SUBSCRIPTION_WRITE_RATE_LIMIT,
  rateSubscriptionInputSchema,
} from '@/server/alerts/schema'

/**
 * GET  /api/rate-subscriptions -> the caller's own rate-change subscriptions
 * POST /api/rate-subscriptions -> opt-in (or update) one watched official rate
 *
 * The owner comes only from the session. The unsubscribe token and owner id
 * never leave the server. Creating a subscription records explicit consent at
 * the server clock, independent of any client-supplied timestamp.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response
  const subscriptions = await listRateSubscriptions(auth.user.id)
  return NextResponse.json(
    { subscriptions: subscriptions.map(publicRateSubscription) },
    { headers: NO_STORE },
  )
}

export async function POST(request: Request) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'rate-subscriptions',
    key: auth.user.id,
    ...RATE_SUBSCRIPTION_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = rateSubscriptionInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)
  if (!parsed.data.consent) return errorResponse('consent_required', 400)

  const result = await subscribeToRateAlerts(auth.user.id, parsed.data)
  if (!result.ok) return errorResponse('limit_reached', 409)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'alerts.subscription.subscribe',
    targetType: 'rate_subscription',
    targetId: result.subscription.id,
    metadata: {
      source: result.subscription.source,
      bucket: result.subscription.bucket,
      frequency: result.subscription.frequency,
      thresholdPp: result.subscription.thresholdPp,
      status: result.subscription.status,
    },
  })

  return NextResponse.json(
    { subscription: publicRateSubscription(result.subscription) },
    { status: result.created ? 201 : 200, headers: NO_STORE },
  )
}

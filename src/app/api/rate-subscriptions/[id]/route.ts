import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  NO_STORE,
  errorResponse,
  requireSessionUser,
} from '@/server/crm/http'
import {
  publicRateSubscription,
  unsubscribeRateSubscription,
} from '@/server/alerts/repo'
import { RATE_SUBSCRIPTION_WRITE_RATE_LIMIT } from '@/server/alerts/schema'

/**
 * DELETE /api/rate-subscriptions/:id -> owner stops one rate subscription
 *
 * The lookup is scoped by the session user id, so another account cannot
 * unsubscribe (or probe) someone else's row. The row is retained as
 * `unsubscribed` with its consent and unsubscribe timestamps.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const idSchema = z.string().uuid()

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'rate-subscriptions',
    key: auth.user.id,
    ...RATE_SUBSCRIPTION_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  if (!idSchema.safeParse(id).success) return errorResponse('not_found', 404)

  const result = await unsubscribeRateSubscription(auth.user.id, id)
  if (!result) return errorResponse('not_found', 404)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'alerts.subscription.unsubscribe',
    targetType: 'rate_subscription',
    targetId: result.subscription.id,
    metadata: { status: result.subscription.status },
  })

  return NextResponse.json(
    { subscription: publicRateSubscription(result.subscription) },
    { headers: NO_STORE },
  )
}

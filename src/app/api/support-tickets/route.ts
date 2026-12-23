import { NextResponse } from 'next/server'
import { getServerSession } from '@/server/auth/session'
import { consumeRateLimit } from '@/server/ratelimit'
import { findSavedMix } from '@/server/mixes/repo'
import { dealOverviewFromSavedMix, toSharedCaseSnapshot } from '@/features/advisor/dealOverview'
import { SUPPORT_TICKET_RATE_LIMIT, resolveTicketShare, supportTicketInputSchema } from '@/server/cases/schema'
import { createSupportTicket, listSupportTickets } from '@/server/cases/tickets'
import { notifySupportTicket } from '@/server/cases/notify'
import { auditActor, recordAuditEvent } from '@/server/audit/log'

/**
 * The caller's own support tickets.
 *
 * GET  /api/support-tickets -> own tickets, newest first
 * POST /api/support-tickets -> stores a ticket and emails the support inbox
 *
 * Case sharing is opt-in. When the ticket includes case data, the server
 * re-checks that the mix belongs to the session user, rebuilds the exact shared
 * snapshot from that mix with the shared overview module (never from client
 * values) and stores it. Without explicit consent the request is refused.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function unauthenticated() {
  return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
}

export async function GET() {
  const session = await getServerSession()
  if (!session) return unauthenticated()

  const tickets = await listSupportTickets(session.user.id)
  return NextResponse.json({ tickets }, { headers: NO_STORE })
}

export async function POST(request: Request) {
  const session = await getServerSession()
  if (!session) return unauthenticated()

  const allowed = await consumeRateLimit({
    bucket: 'support-tickets',
    key: session.user.id,
    ...SUPPORT_TICKET_RATE_LIMIT,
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

  const parsed = supportTicketInputSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid' }, { status: 400, headers: NO_STORE })
  }

  const share = resolveTicketShare(parsed.data)
  if (!share.ok) {
    return NextResponse.json({ error: share.reason }, { status: 400, headers: NO_STORE })
  }

  let sharedCase = null
  if (share.mixId) {
    const mix = await findSavedMix(session.user.id, share.mixId)
    if (!mix) {
      return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
    }
    const overview = dealOverviewFromSavedMix({
      id: mix.id,
      label: mix.label,
      tracks: mix.tracks,
      scenario: mix.scenario,
    })
    if (!overview.valid) {
      return NextResponse.json({ error: 'case_invalid' }, { status: 400, headers: NO_STORE })
    }
    sharedCase = toSharedCaseSnapshot(overview)
  }

  const ticket = await createSupportTicket(session.user.id, {
    subject: parsed.data.subject,
    body: parsed.data.body,
    sharedCase,
    sourceMixId: share.mixId,
  })

  await recordAuditEvent({
    ...auditActor(session.user),
    action: 'support.ticket.create',
    targetType: 'support_ticket',
    targetId: ticket.id,
    metadata: { sharedCase: sharedCase !== null },
  })

  const notified = await notifySupportTicket(session.user.id, ticket, {
    name: session.user.name ?? '',
    email: session.user.email ?? '',
  })

  return NextResponse.json({ ticket, notified }, { status: 201, headers: NO_STORE })
}

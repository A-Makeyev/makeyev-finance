import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { notifyInsuranceReminders } from '@/server/notifications/insuranceReminders'

/**
 * POST /api/cron/insurance-reminders
 *
 * Scheduled sweep for opt-in insurance renewal reminder emails. POST-only and
 * gated by the same shared CRON_SECRET as the other cron routes: a missing
 * secret closes the route, and the comparison is constant-time. The response
 * carries counts only, never policy labels, addresses or dates.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function authorized(request: Request, secret: string): boolean {
  const provided = request.headers.get('authorization') ?? ''
  const expected = `Bearer ${secret}`
  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: 'unavailable' },
      { status: 503, headers: NO_STORE },
    )
  }
  if (!authorized(request, secret)) {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401, headers: NO_STORE },
    )
  }

  try {
    const summary = await notifyInsuranceReminders()
    return NextResponse.json({ ok: true, ...summary }, { headers: NO_STORE })
  } catch (error) {
    console.error(
      `[insurance-reminders] sweep failed: ${error instanceof Error ? error.name : 'unknown error'}`,
    )
    return NextResponse.json(
      { ok: false, error: 'failed' },
      { status: 500, headers: NO_STORE },
    )
  }
}

import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { reconcileShopOrders } from '@/server/shop/reconcile'
import { notifyWaitingStockWatchers } from '@/server/shop/stockNotify'

/**
 * POST /api/cron/shop-reconcile
 *
 * The scheduler hook for stale unpaid orders and back-in-stock alerts. It
 * mutates order and stock state and can send mail, so it is POST-only and gated
 * by a shared secret in the Authorization header. A missing secret closes the
 * route instead of running unauthenticated; the comparison is constant-time so
 * a wrong guess learns nothing about the real value.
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
    const summary = await reconcileShopOrders()
    // Stock returned by a cancelled or expired hold reaches watchers on the
    // next hourly run. A mail failure is logged and does not fail the order
    // reconciliation that already succeeded.
    await notifyWaitingStockWatchers().catch(() => {
      console.error('[shop] stock notification sweep failed')
    })
    return NextResponse.json({ ok: true, ...summary }, { headers: NO_STORE })
  } catch (error) {
    // Never echo order or buyer data; the error name keeps the log useful
    // without risking a provider or database message that carries an address.
    console.error(
      `[shop] reconcile sweep failed: ${error instanceof Error ? error.name : 'unknown error'}`,
    )
    return NextResponse.json(
      { ok: false, error: 'failed' },
      { status: 500, headers: NO_STORE },
    )
  }
}

import { NextResponse } from 'next/server'
import { getServerSession } from '@/server/auth/session'
import { claimGuestShopOrders } from '@/server/shop/repo'
import { consumeRateLimit } from '@/server/ratelimit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

export async function POST() {
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
  }
  const allowed = await consumeRateLimit({
    bucket: 'shop-order-claim',
    key: session.user.id,
    windowSeconds: 3600,
    max: 10,
  })
  if (!allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: NO_STORE })
  }
  const email = session.user.email
  const emailVerified = (session.user as { emailVerified?: unknown }).emailVerified === true
  // Guest orders carry delivery details and unlock verified-buyer reviews, so
  // only an account that has proven the address may take them over. A fresh
  // unverified sign-up cannot claim someone else's guest orders by typing their
  // email.
  if (!email || !emailVerified) {
    return NextResponse.json({ claimed: 0 }, { headers: NO_STORE })
  }
  const claimed = await claimGuestShopOrders(session.user.id, email).catch(() => 0)
  return NextResponse.json({ claimed }, { headers: NO_STORE })
}

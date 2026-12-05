import { NextResponse } from 'next/server'
import { getServerSession } from '@/server/auth/session'
import { claimGuestShopOrders } from '@/server/shop/repo'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

export async function POST() {
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
  }
  const email = session.user.email
  if (!email) {
    return NextResponse.json({ claimed: 0 }, { headers: NO_STORE })
  }
  const claimed = await claimGuestShopOrders(session.user.id, email).catch(() => 0)
  return NextResponse.json({ claimed }, { headers: NO_STORE })
}

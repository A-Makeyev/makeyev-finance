import type { ReactNode } from 'react'
import { requireSignedInArea } from '@/server/auth/areaGate'

/** Reads the request's session, so it is never prerendered at build time. */
export const dynamic = 'force-dynamic'

/** Signed-in client-area route layout: guards the whole /client segment. */
export default async function ClientAreaLayout({ children }: { children: ReactNode }) {
  await requireSignedInArea('he', '/client')
  return <>{children}</>
}

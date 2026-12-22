import type { ReactNode } from 'react'
import { requireSignedInArea } from '@/server/auth/areaGate'

/** Reads the request's session, so it is never prerendered at build time. */
export const dynamic = 'force-dynamic'

/** Signed-in account route layout (English mirror). */
export default async function ProfileAreaLayout({ children }: { children: ReactNode }) {
  await requireSignedInArea('en', '/profile')
  return <>{children}</>
}

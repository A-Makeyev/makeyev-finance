import type { ReactNode } from 'react'
import { requireAdvisorArea } from '@/server/auth/areaGate'

/** Reads the request's session, so it is never prerendered at build time. */
export const dynamic = 'force-dynamic'

/** Professional workspace route layout (English mirror). */
export default async function AdvisorAreaLayout({ children }: { children: ReactNode }) {
  await requireAdvisorArea('en', '/advisor')
  return <>{children}</>
}

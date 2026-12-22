import { redirect } from 'next/navigation'
import { roleSatisfies, toRole } from './roles'
import { getServerSession } from './session'

type Locale = 'he' | 'en'

function loginPath(locale: Locale): string {
  return locale === 'en' ? '/en/login' : '/login'
}

/**
 * Server-side gate shared by the workspace route layouts. The optimistic
 * cookie check in src/proxy.ts only avoids rendering a protected page for a
 * cookie-less visitor; this is the authoritative session lookup. Pages keep
 * their own checks as defense in depth and because they pass the session
 * identity down to their views.
 */
export async function requireSignedInArea(locale: Locale, nextPath: string) {
  const session = await getServerSession()
  if (!session) {
    redirect(`${loginPath(locale)}?next=${encodeURIComponent(nextPath)}`)
  }
  return session
}

/** Advisor workspace gate: any role at least `advisor`, else the client area. */
export async function requireAdvisorArea(locale: Locale, nextPath: string) {
  const session = await requireSignedInArea(locale, nextPath)
  const role = toRole((session.user as { role?: unknown }).role)
  if (!roleSatisfies(role, 'advisor')) {
    redirect(locale === 'en' ? '/en/client' : '/client')
  }
  return session
}

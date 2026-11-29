import { roleSatisfies, toRole } from './roles'
import { getServerSession } from './session'

/**
 * The single admin gate, used by both the admin page and every admin server
 * action. The page check alone would not protect an action: a server action is
 * a POST endpoint anyone can call with a guessed body, so the action re-checks
 * here rather than trusting that its form was only rendered to an admin.
 */
export type AdminAccess =
  | { ok: true; session: NonNullable<Awaited<ReturnType<typeof getServerSession>>> }
  | { ok: false; reason: 'signed_out' | 'forbidden' }

export async function requireAdminSession(): Promise<AdminAccess> {
  const session = await getServerSession()
  if (!session) return { ok: false, reason: 'signed_out' }

  const role = toRole((session.user as { role?: unknown }).role)
  if (!roleSatisfies(role, 'admin')) return { ok: false, reason: 'forbidden' }

  return { ok: true, session }
}

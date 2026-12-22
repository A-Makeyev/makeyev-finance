import { NextResponse } from 'next/server'
import { roleSatisfies, toRole, type Role } from '../auth/roles'
import { getServerSession } from '../auth/session'

export const NO_STORE = { 'Cache-Control': 'no-store' } as const

export function errorResponse(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: NO_STORE })
}

export type AuthenticatedUser = { id: string; role: Role }

type AuthResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse }

export async function requireSessionUser(): Promise<AuthResult> {
  const session = await getServerSession()
  if (!session) return { ok: false, response: errorResponse('unauthenticated', 401) }
  return {
    ok: true,
    user: {
      id: session.user.id,
      role: toRole((session.user as { role?: unknown }).role),
    },
  }
}

export async function requireAdvisorUser(): Promise<AuthResult> {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth
  if (!roleSatisfies(auth.user.role, 'advisor')) {
    return { ok: false, response: errorResponse('forbidden', 403) }
  }
  return auth
}

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    return { ok: true, data: await request.json() }
  } catch {
    return { ok: false, response: errorResponse('invalid', 400) }
  }
}

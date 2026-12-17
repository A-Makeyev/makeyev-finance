import { NextResponse, type NextRequest } from 'next/server'
import { getServerSession } from '@/server/auth/session'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  MAX_REFINANCE_DOCUMENT_BYTES,
  saveRefinanceDocument,
} from '@/server/refinances/documents'
import { REFINANCE_DOCUMENT_RATE_LIMIT } from '@/server/refinances/schema'

/**
 * POST /api/refinances/documents -> stores one private refinance document
 *
 * Requires a session, rate-limits per user, and validates size and type in the
 * shared store. The file is never logged and is only readable by its owner.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE })
}

export async function POST(request: NextRequest) {
  const session = await getServerSession()
  if (!session) return json({ error: 'unauthenticated' }, 401)

  const allowed = await consumeRateLimit({
    bucket: 'refinance-documents',
    key: session.user.id,
    ...REFINANCE_DOCUMENT_RATE_LIMIT,
  })
  if (!allowed) return json({ error: 'rate_limited' }, 429)

  let file: FormDataEntryValue | null
  try {
    file = (await request.formData()).get('file')
  } catch {
    return json({ error: 'invalid' }, 400)
  }
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_REFINANCE_DOCUMENT_BYTES) {
    return json({ error: 'invalid' }, 400)
  }

  try {
    const result = await saveRefinanceDocument(session.user.id, file)
    if (!result.ok) {
      if (result.reason === 'cap') return json({ error: 'cap' }, 409)
      return json({ error: 'invalid' }, 400)
    }
    return json({ document: result.document }, 201)
  } catch {
    return json({ error: 'unavailable' }, 503)
  }
}

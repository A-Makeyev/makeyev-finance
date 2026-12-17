import { NextResponse, type NextRequest } from 'next/server'
import { getServerSession } from '@/server/auth/session'
import {
  deleteRefinanceDocument,
  getRefinanceDocument,
} from '@/server/refinances/documents'

/**
 * GET    /api/refinances/documents/[id] -> the caller's own document
 * DELETE /api/refinances/documents/[id] -> removes the caller's own document
 *
 * Every read and delete is scoped by the session's user id, so an id belonging
 * to another user resolves to 404 rather than leaking whether it exists.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store' } as const

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
  }
  const { id } = await params
  const document = await getRefinanceDocument(session.user.id, id).catch(() => null)
  if (!document) return new NextResponse(null, { status: 404, headers: NO_STORE })

  return new NextResponse(new Uint8Array(document.data), {
    status: 200,
    headers: {
      'Content-Type': document.contentType,
      'Content-Length': String(document.data.length),
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(document.filename)}`,
      ...NO_STORE,
    },
  })
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
  }
  const { id } = await params
  const deleted = await deleteRefinanceDocument(session.user.id, id).catch(() => false)
  if (!deleted) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
  }
  return new NextResponse(null, { status: 204, headers: NO_STORE })
}

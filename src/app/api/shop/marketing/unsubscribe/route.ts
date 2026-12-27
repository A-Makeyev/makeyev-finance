import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { shopPath } from '@/server/shop/origin'
import { withdrawMarketingConsent } from '@/server/shop/marketing'
import { FORM_JSON_MAX_BYTES, readJsonBody } from '@/server/http/jsonBody'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'

/**
 * Marketing withdrawal link target, present in the confirmation mail and in
 * every marketing broadcast. The address is identified by the token only; no
 * account binding exists for marketing consent.
 *
 * GET is the link in the mail. POST is the shop form's button, which sends the
 * token this browser saved when it opted in.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const allowed = await consumeRateLimit({
    bucket: 'shop-marketing-token',
    key: clientIp(request.headers),
    windowSeconds: 600,
    max: 30,
  })
  if (!allowed) {
    return NextResponse.json(
      { ok: false, error: 'rate_limited' },
      { status: 429, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const token = request.nextUrl.searchParams.get('token') ?? ''
  const result = await withdrawMarketingConsent(token).catch(() => null)
  const locale = result ?? 'he'
  const status = result ? 'marketing_unsubscribed' : 'marketing_invalid'
  const url = new URL(
    shopPath(locale, `/shop/bag?notify=${status}`),
    request.nextUrl.origin,
  )
  return NextResponse.redirect(url, 303)
}

export async function POST(request: Request) {
  const allowed = await consumeRateLimit({
    bucket: 'shop-marketing-token',
    key: clientIp(request.headers),
    windowSeconds: 600,
    max: 30,
  })
  if (!allowed) {
    return NextResponse.json(
      { ok: false, error: 'rate_limited' },
      { status: 429, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  let token = ''
  const read = await readJsonBody(request, FORM_JSON_MAX_BYTES)
  if (read.ok && typeof read.value === 'object' && read.value !== null) {
    const body = read.value as { token?: unknown }
    if (typeof body.token === 'string') token = body.token
  }
  // A malformed or oversized body is treated as a missing token.

  if (token.length === 0) return NextResponse.json({ ok: false }, { status: 400 })
  const locale = await withdrawMarketingConsent(token).catch(() => null)
  if (!locale) return NextResponse.json({ ok: false }, { status: 400 })
  return NextResponse.json({ ok: true, locale }, { status: 200 })
}

/**
 * Baseline security headers for every response.
 *
 * The baseline carries the full Content-Security-Policy: enforced in
 * production, and Report-Only in development and test so local dev tooling is
 * not blocked while the policy is still observed. `frame-ancestors` is
 * deliberately absent from this shared policy: it applies to every route, so
 * naming embed origins here would allow framing login, profile, shop and API
 * responses too. Framing stays governed by X-Frame-Options: DENY everywhere
 * and by the public embeddable routes' own enforced frame-ancestors header
 * (see `embedHeaders` below).
 * HSTS is production-only so local HTTP development is not pinned to HTTPS.
 * Keep this list free of values that depend on the request.
 */

export interface SecurityHeader {
  key: string
  value: string
}

/**
 * Origins allowed to frame the public, read-only pages (see
 * EMBEDDABLE_SOURCES). This is the ONE place to edit when the portfolio origin
 * changes ~ no env var, no other file. Each entry is an exact origin
 * (`scheme://host[:port]`, no path or trailing slash; apex and www are
 * different origins).
 *
 * X-Frame-Options cannot name another origin, so those routes also send CSP
 * `frame-ancestors`, which modern browsers let win over the global
 * `X-Frame-Options: DENY`; old browsers that do not understand CSP
 * frame-ancestors keep the DENY fallback. Every other route ~ login, profile,
 * admin, advisor, client, shop, bag, wishlist, thank-you and /api ~ keeps only
 * `X-Frame-Options: DENY` and stays unembeddable.
 */
export const EMBED_ORIGINS = ['https://makeyev.onrender.com'] as const

/**
 * Public routes that may be framed by the origins above, in both locales.
 * Only pages without a session or a state-changing server action belong here
 * ~ add a route only deliberately, never as a catch-all prefix.
 */
export const EMBEDDABLE_SOURCES = [
  '/',
  '/en',
  '/calculators',
  '/en/calculators',
  '/compare',
  '/en/compare',
  '/rates',
  '/en/rates',
  '/refinance',
  '/en/refinance',
  '/services',
  '/en/services',
  '/contact',
  '/en/contact',
  '/articles/:path*',
  '/en/articles/:path*',
] as const

/**
 * Extra headers for an embeddable route. The baseline (nosniff, referrer,
 * HSTS, X-Frame-Options: DENY) still comes from the catch-all entry in
 * next.config.ts; this entry replaces the baseline Content-Security-Policy
 * on that route (a later matching entry wins for the same header key), so in
 * production it repeats the full policy with the frame-ancestors allowlist
 * appended. In development the baseline policy is Report-Only, so this only
 * adds the enforced frame-ancestors allowlist that supersedes XFO in browsers
 * supporting it.
 */
export function embedHeaders(
  env: Record<string, string | undefined> = process.env,
): SecurityHeader[] {
  const frameAncestors = ['frame-ancestors', "'self'", ...EMBED_ORIGINS].join(' ')
  const value =
    env.NODE_ENV === 'production'
      ? `${contentSecurityPolicy()}; ${frameAncestors}`
      : frameAncestors
  return [{ key: 'Content-Security-Policy', value }]
}

/**
 * Content-Security-Policy for every response. Origins are the ones the browser
 * actually touches today: Google Fonts (styles + font files), flagcdn.com
 * (the navbar language flags), the Google Maps iframe on the contact page,
 * and inline styles/scripts from React and Next's bootstrap (no nonce plumbing
 * yet). PayPal checkout is a top-level redirect (window.location.assign), not
 * an iframe or SDK, and market/rate calls go to our own /api routes, so no
 * PayPal origin is needed here. No frame-ancestors directive lives here; see
 * `embedHeaders` for the public routes that may be framed. React probes
 * `Function("")` once at boot to test eval support and catches the failure,
 * so that probe is the one expected script-src violation on a normal page.
 */
export function contentSecurityPolicy(): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://flagcdn.com",
    "connect-src 'self' https://api.cbs.gov.il",
    "frame-src 'self' https://www.google.com",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "media-src 'self'",
  ].join('; ')
}

export function securityHeaders(
  env: Record<string, string | undefined> = process.env,
): SecurityHeader[] {
  const production = env.NODE_ENV === 'production'
  const headers: SecurityHeader[] = [
    production
      ? { key: 'Content-Security-Policy', value: contentSecurityPolicy() }
      : { key: 'Content-Security-Policy-Report-Only', value: contentSecurityPolicy() },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Frame-Options', value: 'DENY' },
    // The checkout uses a PayPal redirect and sign-in is a redirect flow, so
    // no page uses these browser features. COOP keeps the popup flows
    // (Google sign-in, PayPal windows) working while isolating openers.
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
  ]
  if (production) {
    headers.push({
      key: 'Strict-Transport-Security',
      value: 'max-age=63072000; includeSubDomains',
    })
  }
  return headers
}

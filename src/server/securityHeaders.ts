/**
 * Baseline security headers for every response.
 *
 * The baseline carries a full Content-Security-Policy in Report-Only mode:
 * it only reports violations and blocks nothing, so it can be tuned against
 * real traffic before enforcement. The enforced policy is still only
 * `frame-ancestors` on the public embeddable routes (see `embedHeaders`
 * below) ~ it governs who may put a page in an iframe and does not restrict
 * the page's own scripts or frames. Enforcing the full policy needs an explicit
 * decision after the reports are reviewed.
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
 * next.config.ts; this only adds the CSP allowlist that supersedes XFO in
 * browsers supporting frame-ancestors.
 */
export function embedHeaders(): SecurityHeader[] {
  return [
    {
      key: 'Content-Security-Policy',
      value: ['frame-ancestors', "'self'", ...EMBED_ORIGINS].join(' '),
    },
  ]
}

/**
 * Report-Only CSP for every response. Origins are the ones the browser
 * actually touches today: Google Fonts (styles + font files), flagcdn.com
 * (the navbar language flags), and inline styles/scripts from React and
 * Next's bootstrap (no nonce plumbing yet). PayPal checkout is a top-level
 * redirect (window.location.assign), not an iframe or SDK, and market/rate
 * calls go to our own /api routes, so no PayPal origin is needed here. This
 * header is observational only and ignores frame-ancestors; embedding stays
 * governed by the enforced frame-ancestors header on embeddable routes.
 */
export function contentSecurityPolicyReportOnly(): string {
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
    "frame-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "media-src 'self'",
    `frame-ancestors 'self' ${EMBED_ORIGINS.join(' ')}`,
  ].join('; ')
}

export function securityHeaders(
  env: Record<string, string | undefined> = process.env,
): SecurityHeader[] {
  const headers: SecurityHeader[] = [
    { key: 'Content-Security-Policy-Report-Only', value: contentSecurityPolicyReportOnly() },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Frame-Options', value: 'DENY' },
    // The checkout uses a PayPal redirect and sign-in is a redirect flow, so
    // no page uses these browser features. COOP keeps the popup flows
    // (Google sign-in, PayPal windows) working while isolating openers.
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
  ]
  if (env.NODE_ENV === 'production') {
    headers.push({
      key: 'Strict-Transport-Security',
      value: 'max-age=63072000; includeSubDomains',
    })
  }
  return headers
}

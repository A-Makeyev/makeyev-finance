/**
 * Baseline security headers for every response.
 *
 * A Content-Security-Policy is deliberately absent: PayPal's SDK and Next's
 * inline bootstrap scripts need their own allowlist, which is a separate
 * change. HSTS is production-only so local HTTP development is not pinned to
 * HTTPS. Keep this list free of values that depend on the request.
 */

export interface SecurityHeader {
  key: string
  value: string
}

export function securityHeaders(
  env: Record<string, string | undefined> = process.env,
): SecurityHeader[] {
  const headers: SecurityHeader[] = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Frame-Options', value: 'DENY' },
  ]
  if (env.NODE_ENV === 'production') {
    headers.push({
      key: 'Strict-Transport-Security',
      value: 'max-age=63072000; includeSubDomains',
    })
  }
  return headers
}

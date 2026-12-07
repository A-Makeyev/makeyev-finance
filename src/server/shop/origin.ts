/**
 * The browser-facing origin for PayPal return links.
 *
 * Prefer `SHOP_PUBLIC_ORIGIN` when it is set (the explicit, spoof-proof value),
 * otherwise reconstruct it from the proxy headers Render sets. The origin is
 * only used for PayPal's return and cancel pages; the capture itself is
 * authorized by our API credentials, so a forged origin cannot capture money,
 * but a canonical value keeps buyers on the real site.
 */
export function requestOrigin(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): string {
  const configured = env.SHOP_PUBLIC_ORIGIN?.trim()
  if (configured) return configured.replace(/\/+$/, '')

  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || request.headers.get('host')
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
  const proto = forwardedProto || (host?.startsWith('localhost') ? 'http' : 'https')
  if (host) return `${proto}://${host}`

  return new URL(request.url).origin
}

/**
 * Whether the order endpoint may build return and cancel URLs.
 *
 * Production requires the explicit origin: inferring it from `Host` or
 * `X-Forwarded-Host` is spoofable, so a missing value closes checkout with the
 * existing 503 rather than trusting a request header. Development and tests
 * keep the proxy-header fallback, which is what local PayPal returns need.
 */
export function shopOriginReady(env: Record<string, string | undefined> = process.env): boolean {
  return (env.SHOP_PUBLIC_ORIGIN ?? '').trim() !== '' || env.NODE_ENV !== 'production'
}

/** The unprefixed shop path; the router's locale prefix is added by callers. */
export function shopPath(locale: 'he' | 'en', path: string): string {
  return `${locale === 'en' ? '/en' : ''}${path}`
}

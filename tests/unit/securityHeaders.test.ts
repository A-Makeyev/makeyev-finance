import { describe, expect, it } from 'vitest'
import {
  EMBEDDABLE_SOURCES,
  EMBED_ORIGINS,
  embedHeaders,
  securityHeaders,
} from '@/server/securityHeaders'

function values(env: Record<string, string | undefined>) {
  return Object.fromEntries(securityHeaders(env).map((header) => [header.key, header.value]))
}

function embedValues() {
  return Object.fromEntries(embedHeaders().map((header) => [header.key, header.value]))
}

describe('security headers', () => {
  it('sets the baseline headers in every environment', () => {
    const headers = values({ NODE_ENV: 'development' })
    expect(headers['X-Content-Type-Options']).toBe('nosniff')
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
    expect(headers['X-Frame-Options']).toBe('DENY')
    expect(headers['Permissions-Policy']).toBe(
      'camera=(), microphone=(), geolocation=(), payment=()',
    )
    expect(headers['Cross-Origin-Opener-Policy']).toBe('same-origin-allow-popups')
  })

  it('adds HSTS only in production', () => {
    expect(values({ NODE_ENV: 'development' })['Strict-Transport-Security']).toBeUndefined()
    expect(values({ NODE_ENV: 'test' })['Strict-Transport-Security']).toBeUndefined()
    expect(values({ NODE_ENV: 'production' })['Strict-Transport-Security']).toBe(
      'max-age=63072000; includeSubDomains',
    )
  })

  it('keeps the baseline free of Content-Security-Policy', () => {
    expect(values({ NODE_ENV: 'production' })['Content-Security-Policy']).toBeUndefined()
  })

  it('sends the new headers in production too', () => {
    const headers = values({ NODE_ENV: 'production' })
    expect(headers['Permissions-Policy']).toBe(
      'camera=(), microphone=(), geolocation=(), payment=()',
    )
    expect(headers['Cross-Origin-Opener-Policy']).toBe('same-origin-allow-popups')
  })
})

describe('embeddable pages framing policy', () => {
  it('allows only the portfolio origin', () => {
    expect(EMBED_ORIGINS).toEqual(['https://makeyev.onrender.com'])
    expect(embedValues()).toEqual({
      'Content-Security-Policy': `frame-ancestors 'self' ${EMBED_ORIGINS.join(' ')}`,
    })
  })

  it('never marks a session, admin, shop or API route as embeddable', () => {
    const forbidden = [
      'login',
      'profile',
      'admin',
      'advisor',
      'client',
      'shop',
      'bag',
      'wishlist',
      'thank-you',
      'api',
    ]
    for (const source of EMBEDDABLE_SOURCES) {
      const segments = source.split('/').filter((part) => part !== '' && part !== 'en')
      for (const privatePrefix of forbidden) {
        expect(segments[0]).not.toBe(privatePrefix)
      }
    }
    expect(EMBEDDABLE_SOURCES).toContain('/')
    expect(EMBEDDABLE_SOURCES).toContain('/en')
    expect(EMBEDDABLE_SOURCES).toContain('/calculators')
  })
})

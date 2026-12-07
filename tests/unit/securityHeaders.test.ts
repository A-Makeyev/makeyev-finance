import { describe, expect, it } from 'vitest'
import { securityHeaders } from '@/server/securityHeaders'

function values(env: Record<string, string | undefined>) {
  return Object.fromEntries(securityHeaders(env).map((header) => [header.key, header.value]))
}

describe('security headers', () => {
  it('sets the baseline headers in every environment', () => {
    const headers = values({ NODE_ENV: 'development' })
    expect(headers['X-Content-Type-Options']).toBe('nosniff')
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
    expect(headers['X-Frame-Options']).toBe('DENY')
  })

  it('adds HSTS only in production', () => {
    expect(values({ NODE_ENV: 'development' })['Strict-Transport-Security']).toBeUndefined()
    expect(values({ NODE_ENV: 'test' })['Strict-Transport-Security']).toBeUndefined()
    expect(values({ NODE_ENV: 'production' })['Strict-Transport-Security']).toBe(
      'max-age=63072000; includeSubDomains',
    )
  })

  it('never sets a Content-Security-Policy in this pass', () => {
    expect(values({ NODE_ENV: 'production' })['Content-Security-Policy']).toBeUndefined()
  })
})

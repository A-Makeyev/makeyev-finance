import { describe, expect, it } from 'vitest'
import {
  API_ENDPOINTS,
  API_KEY_PATTERN,
  API_SCOPES,
  canonicalJson,
  extractApiKey,
  generateApiSecret,
  hashApiRequest,
  hashApiSecret,
  isValidApiKeyFormat,
  isValidIdempotencyKey,
  tokenPrefixOf,
} from '@/server/api/contract'
import { createApiCredentialInputSchema } from '@/server/api/schema'

describe('API key helpers', () => {
  it('generates unique prefixed secrets with a short display prefix', () => {
    const first = generateApiSecret()
    const second = generateApiSecret()
    expect(first).not.toBe(second)
    expect(first.startsWith('mfk_')).toBe(true)
    expect(API_KEY_PATTERN.test(first)).toBe(true)
    expect(isValidApiKeyFormat(first)).toBe(true)
    expect(tokenPrefixOf(first)).toHaveLength(12)
    expect(tokenPrefixOf(first)).toBe(first.slice(0, 12))
    expect(isValidApiKeyFormat('not-a-key')).toBe(false)
    expect(isValidApiKeyFormat('mfk_short')).toBe(false)
    expect(isValidApiKeyFormat(`${first} `)).toBe(false)
  })

  it('hashes secrets deterministically without containing the secret', () => {
    const secret = generateApiSecret()
    const hash = hashApiSecret(secret)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hash).toBe(hashApiSecret(secret))
    expect(hash).not.toBe(hashApiSecret(generateApiSecret()))
    expect(hash).not.toContain(secret)
  })

  it('reads Bearer or X-API-Key headers and refuses a malformed Authorization header', () => {
    const headers = (entries: Record<string, string>) => new Headers(entries)
    expect(extractApiKey(headers({}))).toBeNull()
    expect(extractApiKey(headers({ authorization: 'Bearer  abc123  ' }))).toBe('abc123')
    expect(extractApiKey(headers({ authorization: 'bearer abc123' }))).toBe('abc123')
    expect(extractApiKey(headers({ 'x-api-key': '  key-two ' }))).toBe('key-two')
    expect(extractApiKey(headers({ authorization: 'Basic dXNlcjpwYXNz' }))).toBeNull()
    expect(extractApiKey(headers({ authorization: 'Bearer   ' }))).toBeNull()
    // Authorization takes precedence over X-API-Key when both are present.
    expect(
      extractApiKey(headers({ authorization: 'Bearer first', 'x-api-key': 'second' })),
    ).toBe('first')
  })
})

describe('idempotency request hashing', () => {
  it('accepts bounded idempotency keys only', () => {
    expect(isValidIdempotencyKey('task-12345678')).toBe(true)
    expect(isValidIdempotencyKey('A_b-12345678')).toBe(true)
    expect(isValidIdempotencyKey('short')).toBe(false)
    expect(isValidIdempotencyKey('has space')).toBe(false)
    expect(isValidIdempotencyKey('x'.repeat(101))).toBe(false)
    expect(isValidIdempotencyKey(null)).toBe(false)
    expect(isValidIdempotencyKey('x'.repeat(100))).toBe(true)
  })

  it('canonicalizes object keys but keeps array order', () => {
    expect(canonicalJson({ b: 1, a: 2 })).toBe('{"a":2,"b":1}')
    expect(canonicalJson({ nested: { z: 1, a: 2 }, list: [1, { b: 1, a: 2 }] })).toBe(
      '{"list":[1,{"a":2,"b":1}],"nested":{"a":2,"z":1}}',
    )
    expect(canonicalJson([1, 2])).not.toBe(canonicalJson([2, 1]))
    expect(canonicalJson({ a: undefined, b: 1 })).toBe('{"b":1}')
    expect(canonicalJson(null)).toBe('null')
    expect(canonicalJson(Number.NaN)).toBe('null')
    expect(canonicalJson(true)).toBe('true')
    expect(canonicalJson('text')).toBe('"text"')
  })

  it('hashes method, path and body stably and detects any difference', () => {
    const base = hashApiRequest('POST', '/api/v1/cases/case-1/tasks', {
      title: 'Call',
      priority: 'high',
    })
    expect(base).toMatch(/^[0-9a-f]{64}$/)
    expect(
      hashApiRequest('post', '/api/v1/cases/case-1/tasks', {
        priority: 'high',
        title: 'Call',
      }),
    ).toBe(base)
    expect(
      hashApiRequest('POST', '/api/v1/cases/case-1/tasks', { title: 'Call', priority: 'low' }),
    ).not.toBe(base)
    expect(
      hashApiRequest('POST', '/api/v1/cases/case-2/tasks', { title: 'Call', priority: 'high' }),
    ).not.toBe(base)
    expect(
      hashApiRequest('PATCH', '/api/v1/cases/case-1/tasks', { title: 'Call', priority: 'high' }),
    ).not.toBe(base)
  })
})

describe('credential input schema and endpoint list', () => {
  it('validates credential creation strictly', () => {
    const parsed = createApiCredentialInputSchema.safeParse({
      name: '  CRM sync  ',
      ownerEmail: '  Advisor@Example.Test ',
      scopes: ['cases:read', 'tasks:write'],
    })
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.name).toBe('CRM sync')
      expect(parsed.data.ownerEmail).toBe('advisor@example.test')
    }
    expect(
      createApiCredentialInputSchema.safeParse({
        name: 'Key',
        ownerEmail: 'a@example.test',
        scopes: [],
      }).success,
    ).toBe(false)
    expect(
      createApiCredentialInputSchema.safeParse({
        name: 'Key',
        ownerEmail: 'a@example.test',
        scopes: ['cases:read', 'cases:read'],
      }).success,
    ).toBe(false)
    expect(
      createApiCredentialInputSchema.safeParse({
        name: 'Key',
        ownerEmail: 'a@example.test',
        scopes: ['admin:everything'],
      }).success,
    ).toBe(false)
    expect(
      createApiCredentialInputSchema.safeParse({
        name: '',
        ownerEmail: 'a@example.test',
        scopes: ['cases:read'],
      }).success,
    ).toBe(false)
    expect(
      createApiCredentialInputSchema.safeParse({
        name: 'Key',
        ownerEmail: 'a@example.test',
        scopes: ['cases:read'],
        extra: true,
      }).success,
    ).toBe(false)
  })

  it('lists scoped endpoints and the full allowlisted scope set', () => {
    expect(API_SCOPES).toEqual([
      'mixes:read',
      'cases:read',
      'cases:workflow',
      'tasks:write',
      'reports:read',
    ])
    expect(API_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      'GET /api/v1',
      'GET /api/v1/mixes',
      'GET /api/v1/mixes/{id}/summary',
      'GET /api/v1/cases',
      'GET /api/v1/cases/{id}',
      'PATCH /api/v1/cases/{id}',
      'POST /api/v1/cases/{id}/tasks',
      'GET /api/v1/reports',
    ])
    expect(API_ENDPOINTS.filter((endpoint) => endpoint.scope !== null)).toHaveLength(7)
  })
})

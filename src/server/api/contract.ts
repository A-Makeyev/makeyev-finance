import { createHash, randomBytes } from 'node:crypto'

/**
 * Pure contract helpers for the versioned public API (v1).
 *
 * Secrets are random 256-bit values with a fixed prefix. Only a SHA-256 hash
 * and a short display prefix are stored; the plaintext secret is returned
 * once at creation or rotation and is never logged. Idempotency keys are
 * hashed together with the HTTP method, path and a canonical JSON body so a
 * retried write can be matched safely.
 */

export const API_VERSION = 'v1' as const

export const API_SCOPES = [
  'mixes:read',
  'cases:read',
  'cases:workflow',
  'tasks:write',
  'reports:read',
] as const

export type ApiScope = (typeof API_SCOPES)[number]

export const API_KEY_PREFIX = 'mfk_'
export const API_KEY_PATTERN = /^mfk_[A-Za-z0-9_-]{20,100}$/
export const API_KEY_DISPLAY_PREFIX_LENGTH = 12

export const API_READ_RATE_LIMIT = { windowSeconds: 60, max: 120 } as const
export const API_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 60 } as const

export const MAX_API_CREDENTIALS_PER_OWNER = 20
export const MAX_API_CREDENTIAL_NAME_LENGTH = 80

export const API_IDEMPOTENCY_HEADER = 'idempotency-key'
export const API_IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{8,100}$/
export const API_IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000

/** Generates a new plaintext API secret. Returned to the admin once. */
export function generateApiSecret(): string {
  return `${API_KEY_PREFIX}${randomBytes(32).toString('base64url')}`
}

/** SHA-256 hex digest stored in place of the plaintext secret. */
export function hashApiSecret(secret: string): string {
  return createHash('sha256').update(secret, 'utf8').digest('hex')
}

/** Short non-secret prefix shown in credential lists. */
export function tokenPrefixOf(secret: string): string {
  return secret.slice(0, API_KEY_DISPLAY_PREFIX_LENGTH)
}

export function isValidApiKeyFormat(value: string): boolean {
  return API_KEY_PATTERN.test(value)
}

/**
 * Reads the API key from `Authorization: Bearer ...` or `X-API-Key`. A
 * present but malformed Authorization header returns null rather than falling
 * through, so two conflicting credentials are never accepted silently.
 */
export function extractApiKey(headers: Pick<Headers, 'get'>): string | null {
  const authorization = headers.get('authorization')
  if (authorization !== null && authorization.trim().length > 0) {
    const trimmed = authorization.trim()
    const match = /^Bearer\s+(.+)$/i.exec(trimmed)
    if (!match) return null
    const value = match[1].trim()
    return value.length > 0 ? value : null
  }
  const raw = headers.get('x-api-key')
  if (raw === null) return null
  const value = raw.trim()
  return value.length > 0 ? value : null
}

export function isValidIdempotencyKey(value: string | null): value is string {
  return typeof value === 'string' && API_IDEMPOTENCY_KEY_PATTERN.test(value)
}

/**
 * Deterministic JSON encoding with sorted object keys. Used for request
 * hashing, so two equivalent JSON bodies with different key order match.
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return 'null'
  if (typeof value === 'number') return Number.isFinite(value) ? JSON.stringify(value) : 'null'
  if (typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`).join(',')}}`
  }
  return 'null'
}

/** Stable hash of one API request for idempotency matching. */
export function hashApiRequest(method: string, path: string, body: unknown): string {
  const input = `${method.toUpperCase()} ${path} ${canonicalJson(body)}`
  return createHash('sha256').update(input, 'utf8').digest('hex')
}

/** Endpoint list returned by GET /api/v1 for contract discovery. */
export const API_ENDPOINTS: ReadonlyArray<{
  method: string
  path: string
  scope: ApiScope | null
}> = [
  { method: 'GET', path: '/api/v1', scope: null },
  { method: 'GET', path: '/api/v1/mixes', scope: 'mixes:read' },
  { method: 'GET', path: '/api/v1/mixes/{id}/summary', scope: 'mixes:read' },
  { method: 'GET', path: '/api/v1/cases', scope: 'cases:read' },
  { method: 'GET', path: '/api/v1/cases/{id}', scope: 'cases:read' },
  { method: 'PATCH', path: '/api/v1/cases/{id}', scope: 'cases:workflow' },
  { method: 'POST', path: '/api/v1/cases/{id}/tasks', scope: 'tasks:write' },
  { method: 'GET', path: '/api/v1/reports', scope: 'reports:read' },
] as const

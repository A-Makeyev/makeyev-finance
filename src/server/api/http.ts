import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { roleSatisfies, type Role } from '../auth/roles'
import { consumeRateLimit } from '../ratelimit'
import {
  API_READ_RATE_LIMIT,
  API_VERSION,
  API_WRITE_RATE_LIMIT,
  extractApiKey,
  type ApiScope,
} from './contract'
import { authenticateApiCredential } from './credentialsRepo'

/**
 * Request authentication and uniform responses for the versioned API.
 *
 * Every v1 route authenticates the presented key, reloads the owner account
 * and role, applies a per-credential rate limit, checks the required scope and
 * minimum role, and returns either success or an error in one stable JSON
 * envelope with `apiVersion`, `requestId` and `error.code`. Secrets, hashes
 * and request bodies are never logged; failure logs carry only the operation,
 * request id, credential id and error name.
 */

export const API_NO_STORE = { 'Cache-Control': 'no-store' } as const

export interface ApiAuthContext {
  requestId: string
  credentialId: string
  scopes: ApiScope[]
  owner: {
    id: string
    email: string | null
    role: Role
  }
}

export type ApiAuthResult =
  | { ok: true; auth: ApiAuthContext }
  | { ok: false; response: NextResponse }

export interface ApiAuthorizeOptions {
  /** Required scope; omit only for the version discovery endpoint. */
  scope?: ApiScope
  /** Minimum account role (for example advisor for case and report routes). */
  minRole?: Role
  /** Applies the lower write rate limit bucket. */
  write?: boolean
}

function baseHeaders(requestId: string, extra?: Record<string, string>): Record<string, string> {
  return {
    ...API_NO_STORE,
    'X-Request-Id': requestId,
    'X-API-Version': API_VERSION,
    ...(extra ?? {}),
  }
}

export function apiErrorResponse(
  code: string,
  message: string,
  status: number,
  requestId: string = randomUUID(),
  extraHeaders?: Record<string, string>,
): NextResponse {
  return NextResponse.json(
    {
      apiVersion: API_VERSION,
      requestId,
      error: { code, message },
    },
    { status, headers: baseHeaders(requestId, extraHeaders) },
  )
}

export function apiJsonResponse(
  auth: ApiAuthContext,
  data: Record<string, unknown>,
  status = 200,
  extraHeaders?: Record<string, string>,
): NextResponse {
  return NextResponse.json(
    {
      apiVersion: API_VERSION,
      requestId: auth.requestId,
      ...data,
    },
    { status, headers: baseHeaders(auth.requestId, extraHeaders) },
  )
}

export type ApiOwnerActor = { id: string; role: Role }

/** The repo-facing actor shape for the authenticated key owner (no email). */
export function apiOwnerActor(auth: ApiAuthContext): ApiOwnerActor {
  return { id: auth.owner.id, role: auth.owner.role }
}

export function logApiFailure(
  operation: string,
  auth: Pick<ApiAuthContext, 'requestId' | 'credentialId'>,
  error: unknown,
): void {
  console.error(
    `[api] ${operation} failed requestId=${auth.requestId} credentialId=${auth.credentialId}: ${
      error instanceof Error ? error.name : 'unknown error'
    }`,
  )
}

/** Runs a route operation, turns unexpected failures into a safe 500 envelope. */
export async function runApiOperation(
  operation: string,
  auth: ApiAuthContext,
  fn: () => Promise<NextResponse>,
): Promise<NextResponse> {
  try {
    return await fn()
  } catch (error) {
    logApiFailure(operation, auth, error)
    return apiErrorResponse(
      'internal_error',
      'The request could not be processed.',
      500,
      auth.requestId,
    )
  }
}

export async function authorizeApiRequest(
  request: Request,
  options: ApiAuthorizeOptions = {},
): Promise<ApiAuthResult> {
  const requestId = randomUUID()
  const presented = extractApiKey(request.headers)
  if (!presented) {
    return {
      ok: false,
      response: apiErrorResponse(
        'missing_api_key',
        'Provide an API key with Authorization: Bearer <key> or X-API-Key.',
        401,
        requestId,
      ),
    }
  }

  let credential
  try {
    const result = await authenticateApiCredential(presented)
    if (!result.ok) {
      return {
        ok: false,
        response: apiErrorResponse(
          'invalid_api_key',
          'The API key is invalid, revoked or not active.',
          401,
          requestId,
        ),
      }
    }
    credential = result.credential
  } catch (error) {
    console.error(
      `[api] auth failed requestId=${requestId}: ${
        error instanceof Error ? error.name : 'unknown error'
      }`,
    )
    return {
      ok: false,
      response: apiErrorResponse(
        'internal_error',
        'The request could not be processed.',
        500,
        requestId,
      ),
    }
  }

  const allowed = await consumeRateLimit({
    bucket: options.write ? 'api-v1-write' : 'api-v1-read',
    key: credential.id,
    ...(options.write ? API_WRITE_RATE_LIMIT : API_READ_RATE_LIMIT),
  })
  if (!allowed) {
    return {
      ok: false,
      response: apiErrorResponse(
        'rate_limited',
        'Too many requests for this API key. Retry later.',
        429,
        requestId,
        { 'Retry-After': '60' },
      ),
    }
  }

  if (options.scope && !credential.scopes.includes(options.scope)) {
    return {
      ok: false,
      response: apiErrorResponse(
        'insufficient_scope',
        `This key does not have the ${options.scope} scope.`,
        403,
        requestId,
      ),
    }
  }

  if (options.minRole && !roleSatisfies(credential.ownerRole, options.minRole)) {
    return {
      ok: false,
      response: apiErrorResponse(
        'forbidden',
        'The key owner account does not have permission for this operation.',
        403,
        requestId,
      ),
    }
  }

  return {
    ok: true,
    auth: {
      requestId,
      credentialId: credential.id,
      scopes: credential.scopes,
      owner: {
        id: credential.ownerId,
        email: credential.ownerEmail,
        role: credential.ownerRole,
      },
    },
  }
}

/** Parses a JSON request body without exposing parser details. */
export async function readApiJsonBody(
  request: Request,
  requestId: string,
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse }
> {
  try {
    return { ok: true, data: await request.json() }
  } catch {
    return {
      ok: false,
      response: apiErrorResponse(
        'invalid_body',
        'The request body must be valid JSON.',
        400,
        requestId,
      ),
    }
  }
}

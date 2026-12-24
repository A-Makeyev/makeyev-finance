# Makeyev Finance versioned API (v1)

This document is the contract for the server-side HTTP API at `/api/v1`. It covers authentication, scopes, endpoints, errors, idempotency, rate limits, credential lifecycle and compatibility. It also records the external-integration decision for Step 43.

## Status and scope

- The API is versioned under `/api/v1` and runs on Node.js (`runtime = 'nodejs'`).
- It exposes approved operations only: API key discovery, the key owner's saved mixes and a simulation summary of one mix, the owner's CRM cases and case detail, case workflow updates, task creation with idempotency, and the scoped advisor report.
- Every request acts as the credential's owner account. There is no parameter to select another user: the owner id and role are read from the stored credential and reloaded from the user row on every request. A role change, case revocation, reassignment, collaborator removal or deleted account takes effect on the next request.
- No SmartNPV, bank or other external provider integration was added. None has a verified need, a supported contract and authorization to integrate. No sample credentials, undocumented endpoints or simulated provider receipts exist in the code or docs. A provider integration can be proposed later with its need, official contract, authorization and revocation path.

## Authentication

Admin users create API credentials in the server database through admin-only routes. Each credential belongs to one user account, has a name, a set of scopes and a random secret.

- Secret format: `mfk_` followed by 43 base64url characters (256 random bits).
- At rest: only a SHA-256 hash of the secret and a 12-character display prefix (`tokenPrefix`) are stored. The plaintext secret is returned once, on creation or rotation, and cannot be read again.
- Transport: send the secret in either header:
  - `Authorization: Bearer mfk_...`
  - `X-API-Key: mfk_...`
- `Authorization` takes precedence when both headers are present. A malformed `Authorization` header is rejected even if `X-API-Key` is present.
- Active credentials only. Rotation replaces the stored hash immediately so the previous secret stops working. Revocation marks the credential revoked and rejects it immediately. Deleting the owner account removes its credentials and cached idempotent responses.
- Active credential cap: 20 per owner account. Creating another active credential for the same owner answers `credential_limit`.

### Admin credential routes

All admin routes require an authenticated admin session (`requireAdminSession`). The write routes (create, rotate, revoke) are rate-limited (30 requests per minute per admin user, `api-credentials` bucket); the list route is not rate-limited. They answer `no-store`, use the session API error shape `{ error: "token" }` (not the v1 envelope), and never return a secret or hash except the one-time secret on create and rotate.

| Method and path | Purpose | Success |
| --- | --- | --- |
| `GET /api/admin/api-credentials` | List credentials with owner email, name, prefix, scopes, status and timestamps. No secret or hash. | `200 { credentials }` |
| `POST /api/admin/api-credentials` | Create a credential. Body: `{ name, ownerEmail, scopes }` with unique allowlisted scopes. | `201 { credential, secret }` |
| `POST /api/admin/api-credentials/{id}/rotate` | Replace the secret; the previous secret stops working. | `200 { credential, secret }` |
| `DELETE /api/admin/api-credentials/{id}` | Revoke a credential. Idempotent on an already revoked key (`changed: false`). | `200 { credential, changed }` |

Admin failures: `400 invalid` (bad body), `401 unauthenticated` (signed out), `403 forbidden` (not admin), `404 owner_not_found` (unknown owner email) or `not_found` (unknown credential id), `409 credential_limit` (owner already has 20 active credentials) or `invalid_state` (rotating a revoked credential), `429 rate_limited`.

Audit actions `api.credential.create`, `api.credential.rotate` and `api.credential.revoke` record the admin actor, target credential id, scope count/scopes and owner id only. They never record secrets, hashes, names or owner email.

## Scopes and permissions

Scopes are allowlisted strings attached to a credential at creation. The owner's live role is checked separately.

| Scope | Allows |
| --- | --- |
| `mixes:read` | `GET /api/v1/mixes`, `GET /api/v1/mixes/{id}/summary` |
| `cases:read` | `GET /api/v1/cases`, `GET /api/v1/cases/{id}` |
| `cases:workflow` | `PATCH /api/v1/cases/{id}` |
| `tasks:write` | `POST /api/v1/cases/{id}/tasks` |
| `reports:read` | `GET /api/v1/reports` |

Every active credential may call `GET /api/v1`; it needs no scope.

Case, workflow, task and report operations require the key owner to have at least the `advisor` role at request time (`admin` also passes). A `client` owner gets `403 forbidden` on those routes, and the same refusal applies if an advisor is demoted after a key was issued. Mix routes remain available to any owner role because every signed-in role can own saved mixes.

Data access uses the same rules as the browser routes:

- Mixes and summaries are queried by the owner user id. A guessed or foreign mix id answers `404 not_found` without revealing whether the record exists.
- Admins see all non-revoked cases and reports for all non-revoked cases; advisors see only cases assigned to or shared with them. Foreign, revoked or malformed case ids answer `404 not_found`.
- Task creation re-checks case access and owner eligibility through the existing CRM task repository.

## Endpoints

Every endpoint returns JSON with the common envelope (see [Responses and errors](#responses-and-errors)) and `Cache-Control: no-store`. Success responses carry `X-Request-Id` and `X-API-Version: v1`.

### `GET /api/v1`

Version and contract discovery for any active credential. Request body is ignored.

```json
{
  "apiVersion": "v1",
  "requestId": "4b7f3a9e-0f4c-4a56-9d5a-2f8f0c7b1e10",
  "contract": "v1",
  "scopes": ["mixes:read", "cases:read"],
  "ownerRole": "advisor",
  "endpoints": [
    { "method": "GET", "path": "/api/v1", "scope": null },
    { "method": "GET", "path": "/api/v1/mixes", "scope": "mixes:read" }
  ]
}
```

The endpoint list is the full allowlist; each entry has `method`, `path` and `scope` (`null` for this discovery route). The owner's email and credential id are not returned.

### `GET /api/v1/mixes`

Scope: `mixes:read`, any owner role. Returns the owner's saved mixes and the saved-mix cap.

```json
{
  "apiVersion": "v1",
  "requestId": "...",
  "mixes": [],
  "max": 4
}
```

### `GET /api/v1/mixes/{id}/summary`

Scope: `mixes:read`, any owner role. Returns the live summary computed from the owned saved mix by the shared `dealOverviewFromSavedMix` helper. Missing scenario values are `null`, never `0`.

```json
{
  "apiVersion": "v1",
  "requestId": "...",
  "summary": {
    "mixId": "mix-1",
    "label": "My mix",
    "hasScenario": false,
    "propertyValue": null,
    "equity": null,
    "equitySource": "unknown",
    "income": null,
    "requestedLoan": 0,
    "monthlyPayment": 0,
    "purpose": null,
    "tracks": [],
    "valid": false
  }
}
```

Foreign or missing mix id: `404 not_found`.

### `GET /api/v1/cases`

Scope: `cases:read`, minimum role `advisor`. Query parameters are validated strictly: only `q`, `stage`, `page` and `pageSize` are accepted, each within its schema bounds. Unknown keys or out-of-range values answer `400 invalid_query`.

Returns `{ cases, page, pageSize, total, hasMore }` using the existing advisor case listing and scope rules.

### `GET /api/v1/cases/{id}`

Scope: `cases:read`, minimum role `advisor`. Returns `{ case }` from the existing case detail builder (workflow fields plus the live deal summary from the linked saved mix). Missing, malformed, foreign or revoked case: `404 not_found`.

### `PATCH /api/v1/cases/{id}`

Scope: `cases:workflow`, minimum role `advisor`. Supports the existing workflow update body: at least one of `stageId`, `nextAction` or `assignedAdvisorEmail`. Unknown keys and invalid values answer `400 invalid_body`.

Success `200`:

```json
{
  "apiVersion": "v1",
  "requestId": "...",
  "case": {
    "id": "case-1",
    "stageId": "documents",
    "nextAction": "Send documents",
    "assignedAdvisorId": "advisor-1",
    "changed": true
  }
}
```

The route records the same audit actions as the browser route (`crm.case.stage`, `crm.case.next_action`, `crm.case.assign`) with metadata `{ changed, source: 'api_key', credentialId }`. Stage names, next-action text and advisor email are never logged.

Errors: `404 not_found`, `403 forbidden`, `400 invalid_stage`, `404 advisor_not_found`, `400 invalid_target`, `400 invalid_body`.

### `POST /api/v1/cases/{id}/tasks`

Scope: `tasks:write`, minimum role `advisor`. Creates a workflow task with the existing task validation (title, optional notes, stage, owner email, due time, time zone, priority and reminder).

The `Idempotency-Key` header is required: 8 to 100 characters using letters, digits, underscore or hyphen.

- First request: claims the key and creates the task. Success answers `201` with `{ apiVersion, requestId, task }` and echoes `Idempotency-Key`.
- Retry with the same credential, key and request body within 24 hours: replays the stored `201` response body with `Idempotent-Replayed: true`. No second task is created and no second audit is written.
- Same credential and key with a different method path or body: `409 idempotency_conflict`.
- Same credential and key while the first request is still running: `409 idempotency_in_progress`.
- A failed request (`not_found`, `forbidden`, validation failure, repository error, `500`) releases the claim so a corrected retry is not blocked. The 24-hour completed cache keeps only successful responses.
- Keys are scoped to the credential: a different credential has its own namespace.

Task creation records `crm.task.create` with metadata `{ caseId, priority, status, hasDue, reminder, source: 'api_key', credentialId }`. Title and notes are never logged or audited.

Errors: `400 idempotency_key_required`, `400 invalid_idempotency_key`, `400 invalid_body`, `404 not_found`, `403 forbidden`, `400 invalid_stage`, `404 owner_not_found`, `400 invalid_owner`, `400 reminder_requires_due`, `409 idempotency_conflict`, `409 idempotency_in_progress`.

### `GET /api/v1/reports`

Scope: `reports:read`, minimum role `advisor`. Returns the same scoped report object as `GET /api/advisor-reports` with `scope` and `generatedAt`:

```json
{
  "apiVersion": "v1",
  "requestId": "...",
  "report": { "totals": {}, "casesByStage": [], "tasks": {}, "workflow": {}, "surveys": {} },
  "scope": "shared",
  "generatedAt": "2026-12-24T10:00:00.000Z"
}
```

If the repository refuses the owner for reports, the route answers `403 forbidden`.

## Responses and errors

All responses are JSON with `apiVersion`, `requestId` and `Cache-Control: no-store`. Successful responses include the endpoint payload fields. Error responses have this shape:

```json
{
  "apiVersion": "v1",
  "requestId": "4b7f3a9e-0f4c-4a56-9d5a-2f8f0c7b1e10",
  "error": {
    "code": "invalid_body",
    "message": "Provide stageId, nextAction or assignedAdvisorEmail."
  }
}
```

Error codes are stable machine tokens. Messages are short English text meant for developers and may not be localized. The response also carries `X-Request-Id`, `X-API-Version: v1`, and for rate limits `Retry-After: 60`.

| Code | HTTP | Meaning |
| --- | --- | --- |
| `missing_api_key` | 401 | No `Authorization: Bearer` or `X-API-Key` key was sent. |
| `invalid_api_key` | 401 | The key is malformed, unknown, revoked or its owner no longer exists. |
| `insufficient_scope` | 403 | The credential does not hold the scope required by the route. |
| `forbidden` | 403 | The owner role or account cannot perform the operation (for example a client owner on a case route). |
| `rate_limited` | 429 | The per-credential rate limit is exceeded; retry after `Retry-After` seconds. |
| `invalid_query` | 400 | Query parameters are unknown or outside their schema bounds. |
| `invalid_body` | 400 | Body is not valid JSON or fails strict validation. |
| `not_found` | 404 | The record does not exist, is malformed or is outside the owner's scope. |
| `invalid_stage` | 400 | The stage is not on the owner's pipeline. |
| `advisor_not_found` | 404 | The target advisor account was not found. |
| `invalid_target` | 400 | The target advisor cannot be assigned to this case. |
| `owner_not_found` | 404 | The task owner was not found or lacks case access. |
| `invalid_owner` | 400 | The task owner cannot own tasks on this case. |
| `reminder_requires_due` | 400 | A reminder was requested without a due time. |
| `idempotency_key_required` | 400 | `Idempotency-Key` header is missing. |
| `invalid_idempotency_key` | 400 | `Idempotency-Key` is outside 8-100 allowed characters. |
| `idempotency_conflict` | 409 | The key was already used with a different request. |
| `idempotency_in_progress` | 409 | A request with this key is still being processed. |
| `internal_error` | 500 | Unexpected server failure. The original error message is not returned. |

## Rate limits

Rate limits are applied per credential id, not per IP or per owner, using the shared Mongo limiter:

- Read requests (`GET`): 120 per 60 seconds, bucket `api-v1-read`.
- Write requests (`PATCH` and `POST`): 60 per 60 seconds, bucket `api-v1-write`.

When the limit is reached the route answers `429 rate_limited` with `Retry-After: 60` before reading or changing any record.

## Logging and redaction

- Failure logs carry only the operation name, `requestId`, credential id and the error class name (`error.name`). Request bodies, headers, secrets, hashes, emails, messages and stack details are not logged.
- API responses never contain the credential secret, its hash or another account's data.
- Audit metadata is filtered by the existing sanitizer (drops keys such as `email`, `token`, `secret`, `body`, `note`, `reason`, `account`, `address`, `phone`, `file`, `card`, `iban`). New API actions record ids, counts, flags and status only.
- Validation and authorization errors are returned as the stable error envelope, never as stack traces.

## Compatibility policy for v1

- The path prefix `/api/v1` is the major version. Within v1:
  - additive fields in responses, new optional request fields, new scopes and new endpoints are compatible and may ship in minor updates;
  - existing field names, types, status codes and error codes are not changed and fields are not removed;
  - unknown keys in request bodies and query strings continue to be rejected, so new input must be documented here;
  - clients should ignore unknown response fields.
- Breaking changes ship under a new prefix (`/api/v2`). v1 endpoints stay available through a documented deprecation window after a successor is released.
- Maximums such as the saved-mix cap, case page size, task field limits and credential caps follow the existing server schemas and are documented on the endpoint.
- The legacy browser routes (`/api/saved-mixes`, `/api/advisor-cases`, `/api/advisor-reports`, and so on) are session-cookie APIs for the app UI and are not part of this contract. They keep working unchanged.
- Response timestamps are ISO 8601 strings in UTC. Dates enter requests as ISO 8601 strings; time zones for tasks use IANA names.

## Example request

Replace the placeholder with a real key from an admin create or rotate response. Never commit real keys or put them in client-side code.

```bash
curl -sS https://example.test/api/v1/cases?page=1 \
  -H "Authorization: Bearer mfk_REPLACE_WITH_REAL_KEY"

curl -sS -X POST https://example.test/api/v1/cases/CASE_ID/tasks \
  -H "Authorization: Bearer mfk_REPLACE_WITH_REAL_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: task-2026-12-24-0001" \
  -d '{"title":"Call the client","priority":"high"}'
```

## Tests

Automated coverage lives in `tests/unit/apiContract.test.ts` (secret format, headers, canonical hashing, schema, endpoint list), `apiCredentialsRepo.test.ts` (hash-only storage, owner role reload, rotation/revocation, cap, idempotency repository, account purge), `apiAdminRoutes.test.ts` (admin session gate, validation, rate limits, one-time secret, redacted audit) and `apiV1Routes.test.ts` (missing/invalid keys, scope and role checks, rate limits, envelope, replay/conflict, safe failures and redacted 500 logging).

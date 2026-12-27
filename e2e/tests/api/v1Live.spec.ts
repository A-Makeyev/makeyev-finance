import type { APIRequestContext, Browser, BrowserContext } from '@playwright/test'
import { expect, e2eSeedDbStatus, test } from '../../fixtures'
import {
  createSignedInAccount,
  type SeededRole,
  type SignedInAccount,
} from '../../fixtures/session'

/**
 * Live-session checks for the versioned API from Step 43.
 *
 * These tests issue real API credentials through the admin session routes and
 * call `/api/v1` over HTTP against the running app. They use the guarded
 * `_e2e` Mongo database (see e2e/fixtures/session.ts) and skip with a reason
 * when it is unavailable. No app backdoor is used: accounts come from the
 * public sign-up endpoint and the last-admin role change writes to the
 * guarded test database only.
 */

// A task or document owner cannot be the case client, so the seeded case links
// a separate synthetic client id to the signed-in advisor account.
const SYNTHETIC_CLIENT_ID = '000000000000000000000001'

const ALL_SCOPES = [
  'mixes:read',
  'cases:read',
  'cases:workflow',
  'tasks:write',
  'reports:read',
]

function requireSeedDatabase(): void {
  const status = e2eSeedDbStatus()
  if (!status.ok) test.skip(true, `v1 api spec skipped: ${status.reason}`)
}

interface TestAccount {
  context: BrowserContext
  account: SignedInAccount
}

async function openAccount(
  browser: Browser,
  baseURL: string,
  role: SeededRole,
): Promise<TestAccount> {
  const context = await browser.newContext({ baseURL })
  const created = await createSignedInAccount(context, baseURL, role)
  if (!created.ok) {
    await context.close()
    test.skip(true, `v1 api fixture skipped: ${created.reason}`)
    throw new Error(created.reason)
  }
  return { context, account: created.account }
}

async function jsonOf<T>(response: { json: () => Promise<unknown> }): Promise<T> {
  return (await response.json()) as T
}

test.describe('versioned API v1 live session', () => {
  test.describe.configure({ timeout: 180_000 })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('admin issues a scoped key, v1 routes enforce scope and the key lifecycle works', async ({
    browser,
    playwright,
    baseURL,
  }) => {
    const url = baseURL ?? 'http://localhost:3100'
    const admin = await openAccount(browser, url, 'admin')
    let advisor: TestAccount | null = null
    let apiClient: TestAccount | null = null
    let anon: APIRequestContext | null = null
    let api: APIRequestContext | null = null
    try {
      advisor = await openAccount(browser, url, 'advisor')
      anon = await playwright.request.newContext({ baseURL: url })
      api = await playwright.request.newContext({ baseURL: url })

      const stamp = Date.now()
      const mix = await advisor.account.seedMix({ label: `E2E API Plan ${stamp}` })
      const seededCase = await advisor.account.seedCase({
        mixId: mix.id,
        clientUserId: SYNTHETIC_CLIENT_ID,
        assignedAdvisorId: advisor.account.id,
      })

      // Admin credential routes require an admin session.
      const noSession = await anon.post('/api/admin/api-credentials', {
        data: { name: 'E2E silent', ownerEmail: advisor.account.email, scopes: ALL_SCOPES },
      })
      expect(noSession.status()).toBe(401)
      expect(await jsonOf<{ error: string }>(noSession)).toEqual({ error: 'unauthenticated' })

      const nonAdmin = await advisor.context.request.post('/api/admin/api-credentials', {
        data: { name: 'E2E silent', ownerEmail: advisor.account.email, scopes: ALL_SCOPES },
      })
      expect(nonAdmin.status()).toBe(403)
      expect(await jsonOf<{ error: string }>(nonAdmin)).toEqual({ error: 'forbidden' })

      const created = await admin.context.request.post('/api/admin/api-credentials', {
        data: { name: 'E2E live key', ownerEmail: advisor.account.email, scopes: ALL_SCOPES },
      })
      expect(created.status()).toBe(201)
      const createdBody = await jsonOf<{
        credential: {
          id: string
          ownerId: string
          scopes: string[]
          status: string
          tokenPrefix: string
        }
        secret: string
      }>(created)
      const credential = createdBody.credential
      const secret = createdBody.secret
      expect(secret).toMatch(/^mfk_[A-Za-z0-9_-]{43}$/)
      expect(credential.ownerId).toBe(advisor.account.id)
      expect(credential.scopes).toEqual(ALL_SCOPES)
      expect(credential.status).toBe('active')
      expect(credential.tokenPrefix.length).toBeGreaterThan(0)

      const listed = await admin.context.request.get('/api/admin/api-credentials')
      expect(listed.status()).toBe(200)
      const listedText = await listed.text()
      expect(listedText).not.toContain(secret)
      const listedBody = JSON.parse(listedText) as {
        credentials: Array<Record<string, unknown>>
      }
      const listedCredential = listedBody.credentials.find((item) => item.id === credential.id)
      expect(listedCredential).toBeTruthy()
      expect(listedCredential).not.toHaveProperty('secret')
      expect(listedCredential).not.toHaveProperty('secretHash')

      const bearer = { Authorization: `Bearer ${secret}` }

      // Missing and valid key discovery.
      const missing = await api.get('/api/v1')
      expect(missing.status()).toBe(401)
      expect((await jsonOf<{ error: { code: string } }>(missing)).error.code).toBe(
        'missing_api_key',
      )

      const discovery = await api.get('/api/v1', { headers: bearer })
      expect(discovery.status()).toBe(200)
      expect(discovery.headers()['x-api-version']).toBe('v1')
      expect(discovery.headers()['cache-control']).toBe('no-store')
      expect(discovery.headers()['x-request-id']).toBeTruthy()
      const discoveryBody = await jsonOf<{
        apiVersion: string
        scopes: string[]
        ownerRole: string
        endpoints: unknown[]
      }>(discovery)
      expect(discoveryBody.apiVersion).toBe('v1')
      expect(discoveryBody.scopes).toEqual(ALL_SCOPES)
      expect(discoveryBody.ownerRole).toBe('advisor')
      expect(discoveryBody.endpoints.length).toBeGreaterThan(0)

      // Mixes and summary through the X-API-Key header.
      const mixes = await api.get('/api/v1/mixes', { headers: { 'X-API-Key': secret } })
      expect(mixes.status()).toBe(200)
      const mixesBody = await jsonOf<{ mixes: Array<{ id: string }>; max: number }>(mixes)
      expect(mixesBody.mixes.some((item) => item.id === mix.id)).toBe(true)
      expect(mixesBody.max).toBeGreaterThan(0)

      const summary = await api.get(`/api/v1/mixes/${mix.id}/summary`, { headers: bearer })
      expect(summary.status()).toBe(200)
      const summaryBody = await jsonOf<{ summary: unknown }>(summary)
      expect(summaryBody.summary).toBeTruthy()

      const foreignSummary = await api.get('/api/v1/mixes/000000000000000000000009/summary', {
        headers: bearer,
      })
      expect(foreignSummary.status()).toBe(404)
      expect((await jsonOf<{ error: { code: string } }>(foreignSummary)).error.code).toBe(
        'not_found',
      )

      // Cases, detail and a workflow update.
      const cases = await api.get('/api/v1/cases', { headers: bearer })
      expect(cases.status()).toBe(200)
      const casesBody = await jsonOf<{ cases: Array<{ id: string }> }>(cases)
      expect(casesBody.cases.some((item) => item.id === seededCase.id)).toBe(true)

      const caseDetail = await api.get(`/api/v1/cases/${seededCase.id}`, { headers: bearer })
      expect(caseDetail.status()).toBe(200)
      const caseDetailBody = await jsonOf<{ case: { id: string; access: string } }>(caseDetail)
      expect(caseDetailBody.case.id).toBe(seededCase.id)
      expect(caseDetailBody.case.access).toBe('assignedAdvisor')

      const foreignCase = await api.get('/api/v1/cases/000000000000000000000009', {
        headers: bearer,
      })
      expect(foreignCase.status()).toBe(404)
      expect((await jsonOf<{ error: { code: string } }>(foreignCase)).error.code).toBe(
        'not_found',
      )

      const nextAction = `E2E API next action ${stamp}`
      const patched = await api.patch(`/api/v1/cases/${seededCase.id}`, {
        headers: bearer,
        data: { nextAction },
      })
      expect(patched.status()).toBe(200)
      const patchedBody = await jsonOf<{
        case: { id: string; nextAction: string; changed: boolean }
      }>(patched)
      expect(patchedBody.case.id).toBe(seededCase.id)
      expect(patchedBody.case.nextAction).toBe(nextAction)
      expect(patchedBody.case.changed).toBe(true)

      const afterPatch = await api.get(`/api/v1/cases/${seededCase.id}`, { headers: bearer })
      expect(
        (await jsonOf<{ case: { nextAction: string } }>(afterPatch)).case.nextAction,
      ).toBe(nextAction)

      // Task creation needs an Idempotency-Key and replays without duplicates.
      const taskBody = {
        title: `E2E API task ${stamp}`,
        ownerEmail: advisor.account.email,
      }
      const noKey = await api.post(`/api/v1/cases/${seededCase.id}/tasks`, {
        headers: bearer,
        data: taskBody,
      })
      expect(noKey.status()).toBe(400)
      expect((await jsonOf<{ error: { code: string } }>(noKey)).error.code).toBe(
        'idempotency_key_required',
      )

      const idempotencyKey = `e2e-api-task-${stamp}`
      const taskHeaders = { ...bearer, 'Idempotency-Key': idempotencyKey }
      const firstTask = await api.post(`/api/v1/cases/${seededCase.id}/tasks`, {
        headers: taskHeaders,
        data: taskBody,
      })
      expect(firstTask.status()).toBe(201)
      expect(firstTask.headers()['idempotency-key']).toBe(idempotencyKey)
      expect(firstTask.headers()['x-api-version']).toBe('v1')
      const firstTaskBody = await jsonOf<{
        task: { id: string; title: string; status: string }
      }>(firstTask)
      expect(firstTaskBody.task.id).toBeTruthy()
      expect(firstTaskBody.task.title).toBe(taskBody.title)
      expect(firstTaskBody.task.status).toBe('open')

      const replay = await api.post(`/api/v1/cases/${seededCase.id}/tasks`, {
        headers: taskHeaders,
        data: taskBody,
      })
      expect(replay.status()).toBe(201)
      expect(replay.headers()['idempotent-replayed']).toBe('true')
      expect((await jsonOf<{ task: { id: string } }>(replay)).task.id).toBe(firstTaskBody.task.id)

      const conflict = await api.post(`/api/v1/cases/${seededCase.id}/tasks`, {
        headers: taskHeaders,
        data: { ...taskBody, title: `${taskBody.title} changed` },
      })
      expect(conflict.status()).toBe(409)
      expect((await jsonOf<{ error: { code: string } }>(conflict)).error.code).toBe(
        'idempotency_conflict',
      )

      const sessionTasks = await advisor.context.request.get(
        `/api/advisor-cases/${seededCase.id}/tasks`,
      )
      expect(sessionTasks.status()).toBe(200)
      const sessionTasksBody = await jsonOf<{ tasks: Array<{ title: string }> }>(sessionTasks)
      expect(sessionTasksBody.tasks.filter((task) => task.title === taskBody.title)).toHaveLength(
        1,
      )

      // Reports use the same scoped builder as the advisor workspace.
      const reports = await api.get('/api/v1/reports', { headers: bearer })
      expect(reports.status()).toBe(200)
      const reportsBody = await jsonOf<{
        report: { totals: unknown }
        scope: string
        generatedAt: string
      }>(reports)
      expect(reportsBody.report.totals).toBeTruthy()
      expect(reportsBody.scope.length).toBeGreaterThan(0)
      expect(Number.isNaN(Date.parse(reportsBody.generatedAt))).toBe(false)

      // The per-credential write rate limit (60 per 60 seconds) returns 429.
      // The main credential already used 4 write requests above, and 130
      // attempts cover a loop that crosses a window boundary (two budgets).
      let writeLimitedStatus: number | null = null
      let writeLimitedRetryAfter: string | undefined
      let writeLimitedCode: string | null = null
      for (let attempt = 0; attempt < 130; attempt += 1) {
        const response = await api.patch(`/api/v1/cases/${seededCase.id}`, {
          headers: bearer,
          data: { nextAction },
        })
        if (response.status() === 429) {
          writeLimitedStatus = response.status()
          writeLimitedRetryAfter = response.headers()['retry-after']
          writeLimitedCode = (await jsonOf<{ error: { code: string } }>(response)).error.code
          break
        }
        expect(response.status()).toBe(200)
      }
      expect(writeLimitedStatus).toBe(429)
      expect(writeLimitedRetryAfter).toBe('60')
      expect(writeLimitedCode).toBe('rate_limited')

      // A narrow credential cannot call routes outside its scopes.
      const narrowRes = await admin.context.request.post('/api/admin/api-credentials', {
        data: {
          name: 'E2E narrow key',
          ownerEmail: advisor.account.email,
          scopes: ['mixes:read'],
        },
      })
      expect(narrowRes.status()).toBe(201)
      const narrowBody = await jsonOf<{ secret: string }>(narrowRes)
      const narrowHeaders = { Authorization: `Bearer ${narrowBody.secret}` }
      const narrowCases = await api.get('/api/v1/cases', { headers: narrowHeaders })
      expect(narrowCases.status()).toBe(403)
      expect((await jsonOf<{ error: { code: string } }>(narrowCases)).error.code).toBe(
        'insufficient_scope',
      )
      const narrowMixes = await api.get('/api/v1/mixes', { headers: narrowHeaders })
      expect(narrowMixes.status()).toBe(200)

      // The per-credential read rate limit returns 429 with Retry-After. The
      // fixed window is 60 seconds, so a loop that crosses one boundary can
      // use two full budgets; 250 attempts covers two windows of 120 plus the
      // narrow key's two earlier requests.
      let limitedStatus: number | null = null
      let limitedRetryAfter: string | undefined
      let limitedCode: string | null = null
      for (let attempt = 0; attempt < 250; attempt += 1) {
        const response = await api.get('/api/v1', { headers: narrowHeaders })
        if (response.status() === 429) {
          limitedStatus = response.status()
          limitedRetryAfter = response.headers()['retry-after']
          limitedCode = (await jsonOf<{ error: { code: string } }>(response)).error.code
          break
        }
        expect(response.status()).toBe(200)
      }
      expect(limitedStatus).toBe(429)
      expect(limitedRetryAfter).toBe('60')
      expect(limitedCode).toBe('rate_limited')

      // A client-role owner gets 403 on advisor-only routes, while mix routes work.
      apiClient = await openAccount(browser, url, 'client')
      const clientMix = await apiClient.account.seedMix({
        label: `E2E API Client Plan ${stamp}`,
      })
      const clientCredential = await admin.context.request.post('/api/admin/api-credentials', {
        data: {
          name: 'E2E client key',
          ownerEmail: apiClient.account.email,
          scopes: ['mixes:read', 'cases:read'],
        },
      })
      expect(clientCredential.status()).toBe(201)
      const clientSecret = (await jsonOf<{ secret: string }>(clientCredential)).secret
      const clientHeaders = { Authorization: `Bearer ${clientSecret}` }
      const clientCases = await api.get('/api/v1/cases', { headers: clientHeaders })
      expect(clientCases.status()).toBe(403)
      expect((await jsonOf<{ error: { code: string } }>(clientCases)).error.code).toBe(
        'forbidden',
      )
      const clientMixes = await api.get('/api/v1/mixes', { headers: clientHeaders })
      expect(clientMixes.status()).toBe(200)
      expect(
        (await jsonOf<{ mixes: Array<{ id: string }> }>(clientMixes)).mixes.some(
          (item) => item.id === clientMix.id,
        ),
      ).toBe(true)

      // Rotation invalidates the old secret and revocation is immediate.
      const rotated = await admin.context.request.post(
        `/api/admin/api-credentials/${credential.id}/rotate`,
      )
      expect(rotated.status()).toBe(200)
      const rotatedBody = await jsonOf<{ credential: { id: string }; secret: string }>(rotated)
      expect(rotatedBody.credential.id).toBe(credential.id)
      expect(rotatedBody.secret).not.toBe(secret)

      const oldKey = await api.get('/api/v1', { headers: bearer })
      expect(oldKey.status()).toBe(401)
      expect((await jsonOf<{ error: { code: string } }>(oldKey)).error.code).toBe(
        'invalid_api_key',
      )

      const rotatedSecret = rotatedBody.secret
      const rotatedKey = await api.get('/api/v1', {
        headers: { Authorization: `Bearer ${rotatedSecret}` },
      })
      expect(rotatedKey.status()).toBe(200)

      const revoked = await admin.context.request.delete(
        `/api/admin/api-credentials/${credential.id}`,
      )
      expect(revoked.status()).toBe(200)
      expect((await jsonOf<{ changed: boolean }>(revoked)).changed).toBe(true)

      const revokedAgain = await admin.context.request.delete(
        `/api/admin/api-credentials/${credential.id}`,
      )
      expect(revokedAgain.status()).toBe(200)
      expect((await jsonOf<{ changed: boolean }>(revokedAgain)).changed).toBe(false)

      const deadKey = await api.get('/api/v1', {
        headers: { Authorization: `Bearer ${rotatedSecret}` },
      })
      expect(deadKey.status()).toBe(401)
      expect((await jsonOf<{ error: { code: string } }>(deadKey)).error.code).toBe(
        'invalid_api_key',
      )

      const rotateRevoked = await admin.context.request.post(
        `/api/admin/api-credentials/${credential.id}/rotate`,
      )
      expect(rotateRevoked.status()).toBe(409)
      expect(await jsonOf<{ error: string }>(rotateRevoked)).toEqual({ error: 'invalid_state' })
    } finally {
      if (api) await api.dispose()
      if (anon) await anon.dispose()
      if (apiClient) {
        await apiClient.account.cleanup()
        await apiClient.context.close()
      }
      if (advisor) {
        await advisor.account.cleanup()
        await advisor.context.close()
      }
      await admin.account.cleanup()
      await admin.context.close()
    }
  })
})

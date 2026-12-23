import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const repo = vi.hoisted(() => ({
  listCaseBankLetters: vi.fn(),
  createBankLetter: vi.fn(),
  updateBankLetter: vi.fn(),
  regenerateBankLetter: vi.fn(),
  approveBankLetter: vi.fn(),
  deleteBankLetter: vi.fn(),
  getBankLetterForExport: vi.fn(),
  listSubmissionEvents: vi.fn(),
  createSubmissionEvent: vi.fn(),
  deleteSubmissionEvent: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/crm/lettersRepo', () => repo)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))

import {
  GET as listLetters,
  POST as createLetterRoute,
} from '@/app/api/advisor-cases/[id]/bank-letters/route'
import {
  PATCH as updateLetterRoute,
  DELETE as deleteLetterRoute,
} from '@/app/api/bank-letters/[id]/route'
import { POST as regenerateRoute } from '@/app/api/bank-letters/[id]/regenerate/route'
import { POST as approveRoute } from '@/app/api/bank-letters/[id]/approve/route'
import { GET as exportRoute } from '@/app/api/bank-letters/[id]/export/route'
import {
  GET as listSubmissionsRoute,
  POST as createSubmissionRoute,
} from '@/app/api/advisor-cases/[id]/submissions/route'
import { DELETE as deleteSubmissionRoute } from '@/app/api/case-submissions/[id]/route'

const CLIENT = { id: 'client-1', name: 'Dana', email: 'dana@example.test', role: 'client' }
const ADVISOR = { id: 'advisor-1', name: 'Avi', email: 'avi@example.test', role: 'advisor' }
const ADMIN = { id: 'admin-1', name: 'Admin', email: 'admin@example.test', role: 'admin' }

function jsonRequest(url: string, body: unknown, method = 'POST') {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const idParams = (id: string) => ({ params: Promise.resolve({ id }) })
const getRequest = (url: string) => new Request(url, { method: 'GET' })

const LETTER = {
  id: 'letter-1',
  caseId: 'case-1',
  templateId: 'bank_cover_letter',
  templateVersion: 'v1',
  locale: 'en',
  recipient: 'Bank Leumi',
  subject: 'Secret subject text',
  body: 'Secret letter body text',
  officialLink: null,
  snapshot: {} as Record<string, unknown>,
  missingFields: [],
  status: 'draft',
  approvedBy: null,
  approvedAt: null,
  approvedTemplateVersion: null,
  snapshotHash: null,
  contentHash: null,
  createdBy: ADVISOR.id,
  createdAt: new Date('2026-12-23T10:00:00.000Z'),
  updatedAt: new Date('2026-12-23T10:00:00.000Z'),
  history: [],
  canManage: true,
  canExport: false,
  previewHtml: '<html>Secret letter body text</html>',
}

const EVENT = {
  id: 'event-1',
  caseId: 'case-1',
  letterId: 'letter-1',
  channel: 'email',
  submittedAt: '2026-12-22',
  reference: 'SECRET-REF-123',
  note: 'SECRET-NOTE-TEXT',
  recordedBy: ADVISOR.id,
  source: 'advisor_reported',
  createdAt: new Date('2026-12-23T10:00:00.000Z'),
}

function signedIn(user: typeof CLIENT | typeof ADVISOR | typeof ADMIN | null) {
  session.getServerSession.mockResolvedValue(user ? { user } : null)
}

beforeEach(() => {
  vi.clearAllMocks()
  rate.consumeRateLimit.mockResolvedValue(true)
  audit.recordAuditEvent.mockResolvedValue(undefined)
  session.getServerSession.mockResolvedValue(null)
  repo.listCaseBankLetters.mockResolvedValue({ letters: [], access: 'assignedAdvisor', canManage: true })
  repo.listSubmissionEvents.mockResolvedValue({ events: [], access: 'assignedAdvisor', canManage: true })
})

describe('bank letter routes', () => {
  it('returns 401 on every route when signed out', async () => {
    signedIn(null)
    const calls = [
      listLetters(getRequest('http://localhost/api/advisor-cases/case-1/bank-letters'), idParams('case-1')),
      createLetterRoute(jsonRequest('http://localhost/api/advisor-cases/case-1/bank-letters', { locale: 'en' }), idParams('case-1')),
      updateLetterRoute(jsonRequest('http://localhost/api/bank-letters/letter-1', { body: 'x' }, 'PATCH'), idParams('letter-1')),
      deleteLetterRoute(new Request('http://localhost/api/bank-letters/letter-1', { method: 'DELETE' }), idParams('letter-1')),
      regenerateRoute(new Request('http://localhost/api/bank-letters/letter-1/regenerate', { method: 'POST' }), idParams('letter-1')),
      approveRoute(jsonRequest('http://localhost/api/bank-letters/letter-1/approve', {}), idParams('letter-1')),
      exportRoute(getRequest('http://localhost/api/bank-letters/letter-1/export'), idParams('letter-1')),
      listSubmissionsRoute(getRequest('http://localhost/api/advisor-cases/case-1/submissions'), idParams('case-1')),
      createSubmissionRoute(jsonRequest('http://localhost/api/advisor-cases/case-1/submissions', { channel: 'email', submittedAt: '2026-12-22' }), idParams('case-1')),
      deleteSubmissionRoute(new Request('http://localhost/api/case-submissions/event-1', { method: 'DELETE' }), idParams('event-1')),
    ]
    const responses = await Promise.all(calls)
    for (const response of responses) expect(response.status).toBe(401)
    expect(repo.createBankLetter).not.toHaveBeenCalled()
    expect(repo.createSubmissionEvent).not.toHaveBeenCalled()
  })

  it('blocks clients from every advisor-only write but lets them read and export', async () => {
    signedIn(CLIENT)
    const writes: Promise<Response>[] = [
      createLetterRoute(jsonRequest('http://localhost/api/advisor-cases/case-1/bank-letters', { locale: 'en' }), idParams('case-1')),
      updateLetterRoute(jsonRequest('http://localhost/api/bank-letters/letter-1', { body: 'x' }, 'PATCH'), idParams('letter-1')),
      deleteLetterRoute(new Request('http://localhost/api/bank-letters/letter-1', { method: 'DELETE' }), idParams('letter-1')),
      regenerateRoute(new Request('http://localhost/api/bank-letters/letter-1/regenerate', { method: 'POST' }), idParams('letter-1')),
      approveRoute(jsonRequest('http://localhost/api/bank-letters/letter-1/approve', {}), idParams('letter-1')),
      createSubmissionRoute(jsonRequest('http://localhost/api/advisor-cases/case-1/submissions', { channel: 'email', submittedAt: '2026-12-22' }), idParams('case-1')),
      deleteSubmissionRoute(new Request('http://localhost/api/case-submissions/event-1', { method: 'DELETE' }), idParams('event-1')),
    ]
    for (const response of await Promise.all(writes)) expect(response.status).toBe(403)
    expect(repo.createBankLetter).not.toHaveBeenCalled()
    expect(repo.updateBankLetter).not.toHaveBeenCalled()

    const list = await listLetters(getRequest('http://localhost/api/advisor-cases/case-1/bank-letters'), idParams('case-1'))
    expect(list.status).toBe(200)
    const submissions = await listSubmissionsRoute(
      getRequest('http://localhost/api/advisor-cases/case-1/submissions'),
      idParams('case-1'),
    )
    expect(submissions.status).toBe(200)
  })

  it('validates bodies and returns 400 before calling the repo', async () => {
    signedIn(ADVISOR)
    const cases: Promise<Response>[] = [
      createLetterRoute(jsonRequest('http://localhost/api/advisor-cases/case-1/bank-letters', { locale: 'fr' }), idParams('case-1')),
      updateLetterRoute(jsonRequest('http://localhost/api/bank-letters/letter-1', {}, 'PATCH'), idParams('letter-1')),
      updateLetterRoute(
        jsonRequest('http://localhost/api/bank-letters/letter-1', { body: 'x'.repeat(10_001) }, 'PATCH'),
        idParams('letter-1'),
      ),
      approveRoute(
        jsonRequest('http://localhost/api/bank-letters/letter-1/approve', { acknowledgeMissing: 'yes' }),
        idParams('letter-1'),
      ),
      createSubmissionRoute(
        jsonRequest('http://localhost/api/advisor-cases/case-1/submissions', {
          channel: 'fax',
          submittedAt: '2026-12-22',
        }),
        idParams('case-1'),
      ),
      createSubmissionRoute(
        jsonRequest('http://localhost/api/advisor-cases/case-1/submissions', {
          channel: 'email',
          submittedAt: '2026-02-30',
        }),
        idParams('case-1'),
      ),
    ]
    for (const response of await Promise.all(cases)) expect(response.status).toBe(400)
    expect(repo.createBankLetter).not.toHaveBeenCalled()
    expect(repo.updateBankLetter).not.toHaveBeenCalled()
    expect(repo.approveBankLetter).not.toHaveBeenCalled()
    expect(repo.createSubmissionEvent).not.toHaveBeenCalled()
  })

  it('enforces rate limits with the configured buckets', async () => {
    signedIn(ADVISOR)
    rate.consumeRateLimit.mockResolvedValue(false)
    const create = await createLetterRoute(
      jsonRequest('http://localhost/api/advisor-cases/case-1/bank-letters', { locale: 'en' }),
      idParams('case-1'),
    )
    expect(create.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'crm-bank-letters-create',
      key: ADVISOR.id,
      windowSeconds: 3600,
      max: 20,
    })

    const update = await updateLetterRoute(
      jsonRequest('http://localhost/api/bank-letters/letter-1', { body: 'x' }, 'PATCH'),
      idParams('letter-1'),
    )
    expect(update.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'crm-bank-letters',
      key: ADVISOR.id,
      windowSeconds: 60,
      max: 60,
    })

    const exported = await exportRoute(
      getRequest('http://localhost/api/bank-letters/letter-1/export'),
      idParams('letter-1'),
    )
    expect(exported.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'crm-bank-letters-export',
      key: ADVISOR.id,
      windowSeconds: 60,
      max: 30,
    })

    const submission = await createSubmissionRoute(
      jsonRequest('http://localhost/api/advisor-cases/case-1/submissions', {
        channel: 'email',
        submittedAt: '2026-12-22',
      }),
      idParams('case-1'),
    )
    expect(submission.status).toBe(429)
    expect(repo.createBankLetter).not.toHaveBeenCalled()
    expect(repo.getBankLetterForExport).not.toHaveBeenCalled()
    expect(repo.createSubmissionEvent).not.toHaveBeenCalled()
  })

  it('maps repository failures to safe statuses', async () => {
    signedIn(ADVISOR)
    repo.createBankLetter.mockResolvedValue({ ok: false, reason: 'letter_limit' })
    const limit = await createLetterRoute(
      jsonRequest('http://localhost/api/advisor-cases/case-1/bank-letters', { locale: 'en' }),
      idParams('case-1'),
    )
    expect(limit.status).toBe(409)
    expect(await limit.json()).toEqual({ error: 'letter_limit' })

    repo.approveBankLetter.mockResolvedValue({ ok: false, reason: 'acknowledge_required' })
    const approve = await approveRoute(
      jsonRequest('http://localhost/api/bank-letters/letter-1/approve', {}),
      idParams('letter-1'),
    )
    expect(approve.status).toBe(400)
    expect(await approve.json()).toEqual({ error: 'acknowledge_required' })

    repo.getBankLetterForExport.mockResolvedValue({ ok: false, reason: 'not_approved' })
    const exported = await exportRoute(
      getRequest('http://localhost/api/bank-letters/letter-1/export'),
      idParams('letter-1'),
    )
    expect(exported.status).toBe(400)
    expect(await exported.json()).toEqual({ error: 'not_approved' })

    repo.updateBankLetter.mockResolvedValue({ ok: false, reason: 'not_found' })
    const update = await updateLetterRoute(
      jsonRequest('http://localhost/api/bank-letters/missing', { body: 'x' }, 'PATCH'),
      idParams('missing'),
    )
    expect(update.status).toBe(404)
    expect(await update.json()).toEqual({ error: 'not_found' })

    repo.deleteSubmissionEvent.mockResolvedValue({ ok: false, reason: 'forbidden' })
    const removed = await deleteSubmissionRoute(
      new Request('http://localhost/api/case-submissions/event-1', { method: 'DELETE' }),
      idParams('event-1'),
    )
    expect(removed.status).toBe(403)
  })

  it('creates, updates and approves without putting letter text in audit payloads', async () => {
    signedIn(ADVISOR)
    repo.createBankLetter.mockResolvedValue({ ok: true, caseId: 'case-1', letter: LETTER })
    const created = await createLetterRoute(
      jsonRequest('http://localhost/api/advisor-cases/case-1/bank-letters', { locale: 'en' }),
      idParams('case-1'),
    )
    expect(created.status).toBe(201)
    expect(audit.recordAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'crm.bank_letter.create',
        targetType: 'case_bank_letter',
        targetId: 'letter-1',
        metadata: {
          caseId: 'case-1',
          templateId: 'bank_cover_letter',
          templateVersion: 'v1',
          locale: 'en',
          missingCount: 0,
          hasLink: false,
        },
      }),
    )

    repo.updateBankLetter.mockResolvedValue({
      ok: true,
      caseId: 'case-1',
      changed: true,
      reopened: true,
      letter: { ...LETTER, status: 'draft' },
    })
    const updated = await updateLetterRoute(
      jsonRequest('http://localhost/api/bank-letters/letter-1', { body: 'Secret letter body text' }, 'PATCH'),
      idParams('letter-1'),
    )
    expect(updated.status).toBe(200)
    expect(await updated.json()).toMatchObject({ changed: true, reopened: true })

    repo.approveBankLetter.mockResolvedValue({
      ok: true,
      caseId: 'case-1',
      missingCount: 2,
      acknowledgeMissing: true,
      letter: { ...LETTER, status: 'approved', approvedTemplateVersion: 'v1' },
    })
    const approved = await approveRoute(
      jsonRequest('http://localhost/api/bank-letters/letter-1/approve', { acknowledgeMissing: true }),
      idParams('letter-1'),
    )
    expect(approved.status).toBe(200)
    expect(audit.recordAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'crm.bank_letter.approve',
        metadata: expect.objectContaining({
          caseId: 'case-1',
          status: 'approved',
          templateVersion: 'v1',
          missingCount: 2,
          acknowledgeMissing: true,
        }),
      }),
    )

    const serialized = JSON.stringify(audit.recordAuditEvent.mock.calls)
    expect(serialized).not.toContain('Secret subject text')
    expect(serialized).not.toContain('Secret letter body text')
    expect(serialized).not.toContain('Dana')
  })

  it('returns the approved package as a private attachment and audits ids only', async () => {
    signedIn(CLIENT)
    const html = '<!doctype html><html><body>Approved package</body></html>'
    repo.getBankLetterForExport.mockResolvedValue({
      ok: true,
      letterId: 'letter-1',
      caseId: 'case-1',
      filename: 'bank-package-letter-1.html',
      html,
      locale: 'en',
      status: 'approved',
      templateVersion: 'v1',
    })
    const response = await exportRoute(
      getRequest('http://localhost/api/bank-letters/letter-1/export'),
      idParams('letter-1'),
    )
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('content-disposition')).toBe(
      "attachment; filename*=UTF-8''bank-package-letter-1.html",
    )
    expect(response.headers.get('content-length')).toBe(String(Buffer.byteLength(html, 'utf8')))
    expect(await response.text()).toBe(html)
    expect(audit.recordAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'crm.bank_letter.export',
        targetType: 'case_bank_letter',
        targetId: 'letter-1',
        metadata: { caseId: 'case-1', status: 'approved', templateVersion: 'v1' },
      }),
    )
  })

  it('records submission events with flags only and never reference or note text', async () => {
    signedIn(ADVISOR)
    repo.createSubmissionEvent.mockResolvedValue({
      ok: true,
      caseId: 'case-1',
      event: EVENT,
    })
    const response = await createSubmissionRoute(
      jsonRequest('http://localhost/api/advisor-cases/case-1/submissions', {
        channel: 'email',
        submittedAt: '2026-12-22',
        reference: 'SECRET-REF-123',
        note: 'SECRET-NOTE-TEXT',
        letterId: 'letter-1',
      }),
      idParams('case-1'),
    )
    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({
      event: { ...EVENT, createdAt: EVENT.createdAt.toISOString() },
    })
    expect(audit.recordAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'crm.submission.record',
        targetType: 'case_submission_event',
        targetId: 'event-1',
        metadata: {
          caseId: 'case-1',
          channel: 'email',
          hasLetter: true,
          hasReference: true,
          hasNote: true,
          source: 'advisor_reported',
        },
      }),
    )
    const serialized = JSON.stringify(audit.recordAuditEvent.mock.calls)
    expect(serialized).not.toContain('SECRET-REF-123')
    expect(serialized).not.toContain('SECRET-NOTE-TEXT')

    repo.deleteSubmissionEvent.mockResolvedValue({
      ok: true,
      eventId: 'event-1',
      caseId: 'case-1',
      channel: 'email',
    })
    const deleted = await deleteSubmissionRoute(
      new Request('http://localhost/api/case-submissions/event-1', { method: 'DELETE' }),
      idParams('event-1'),
    )
    expect(deleted.status).toBe(200)
    expect(audit.recordAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'crm.submission.delete',
        targetType: 'case_submission_event',
        targetId: 'event-1',
        metadata: { caseId: 'case-1', channel: 'email' },
      }),
    )
  })

  it('regenerates only as an advisor and audits fixed flags', async () => {
    signedIn(ADMIN)
    repo.regenerateBankLetter.mockResolvedValue({
      ok: true,
      caseId: 'case-1',
      missingCount: 1,
      letter: LETTER,
    })
    const response = await regenerateRoute(
      new Request('http://localhost/api/bank-letters/letter-1/regenerate', { method: 'POST' }),
      idParams('letter-1'),
    )
    expect(response.status).toBe(200)
    expect(audit.recordAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'crm.bank_letter.update',
        metadata: {
          caseId: 'case-1',
          status: 'draft',
          regenerated: true,
          missingCount: 1,
          templateVersion: 'v1',
        },
      }),
    )
  })
})

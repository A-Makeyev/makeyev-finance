import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const repo = vi.hoisted(() => ({
  listCaseChecklist: vi.fn(),
  createChecklistItem: vi.fn(),
  updateChecklistItem: vi.fn(),
  deleteChecklistItem: vi.fn(),
  uploadCaseDocument: vi.fn(),
  getCaseDocumentFile: vi.fn(),
  deleteCaseDocumentFile: vi.fn(),
  listDocumentLibrary: vi.fn(),
  createDocumentLibraryItem: vi.fn(),
  updateDocumentLibraryItem: vi.fn(),
  deleteDocumentLibraryItem: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/crm/documentsRepo', () => repo)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))

import {
  GET as getChecklist,
  POST as createChecklistItemRoute,
} from '@/app/api/advisor-cases/[id]/checklist/route'
import {
  PATCH as patchChecklistItem,
  DELETE as deleteChecklistItemRoute,
} from '@/app/api/case-checklist/[id]/route'
import { POST as uploadDocumentRoute } from '@/app/api/advisor-cases/[id]/documents/route'
import {
  GET as downloadDocument,
  DELETE as deleteDocumentRoute,
} from '@/app/api/case-documents/[id]/route'
import {
  GET as getLibrary,
  POST as createLibraryItemRoute,
} from '@/app/api/document-library/route'
import {
  PUT as putLibraryItem,
  DELETE as deleteLibraryItemRoute,
} from '@/app/api/document-library/[id]/route'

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

const ITEM = {
  id: 'item-1',
  caseId: 'case-1',
  title: 'Three payslips',
  docType: 'payslip',
  required: true,
  dueDate: '2026-12-31',
  status: 'requested',
  note: null,
  requestedBy: ADVISOR.id,
  reviewerId: null,
  reviewedAt: null,
  createdAt: new Date('2026-12-23T10:00:00.000Z'),
  updatedAt: new Date('2026-12-23T10:00:00.000Z'),
  history: [],
  files: [],
  canManage: true,
}

const FILE = {
  id: 'file-1',
  checklistItemId: 'item-1',
  docType: 'payslip',
  title: 'Three payslips',
  filename: 'secret-payslip.pdf',
  contentType: 'application/pdf',
  size: 12,
  uploadedBy: CLIENT.id,
  uploadedByRole: 'client',
  uploadedAt: new Date('2026-12-23T10:00:00.000Z'),
  canDelete: true,
}

const LIBRARY_ITEM = {
  id: 'lib-1',
  title: 'Mortgage guide',
  publisher: 'Ministry of Housing',
  url: 'https://example.gov.il/guide',
  language: 'he',
  versionLabel: '2026',
  effectiveDate: '2026-01-01',
  reviewedAt: new Date('2026-12-23T10:00:00.000Z'),
  updatedAt: new Date('2026-12-23T10:00:00.000Z'),
}

function signedIn(user: typeof CLIENT | typeof ADVISOR | typeof ADMIN | null) {
  session.getServerSession.mockResolvedValue(user ? { user } : null)
}

beforeEach(() => {
  vi.clearAllMocks()
  rate.consumeRateLimit.mockResolvedValue(true)
  audit.recordAuditEvent.mockResolvedValue(undefined)
  session.getServerSession.mockResolvedValue(null)
  repo.listCaseChecklist.mockResolvedValue({
    items: [ITEM],
    generalFiles: [],
    access: 'client',
    canManage: false,
    canUpload: true,
  })
  repo.createChecklistItem.mockResolvedValue({ ok: true, item: ITEM })
  repo.updateChecklistItem.mockResolvedValue({
    ok: true,
    item: ITEM,
    caseId: 'case-1',
    changed: true,
  })
  repo.deleteChecklistItem.mockResolvedValue({
    ok: true,
    itemId: 'item-1',
    caseId: 'case-1',
    removedFiles: 2,
  })
  repo.uploadCaseDocument.mockResolvedValue({ ok: true, file: FILE, itemId: 'item-1' })
  repo.getCaseDocumentFile.mockResolvedValue({
    data: Buffer.from('%PDF-1.7 hello', 'ascii'),
    filename: 'secret-payslip.pdf',
    contentType: 'application/pdf',
    size: 15,
  })
  repo.deleteCaseDocumentFile.mockResolvedValue({
    ok: true,
    fileId: 'file-1',
    caseId: 'case-1',
    checklistItemId: 'item-1',
  })
  repo.listDocumentLibrary.mockResolvedValue([LIBRARY_ITEM])
  repo.createDocumentLibraryItem.mockResolvedValue({ ok: true, item: LIBRARY_ITEM })
  repo.updateDocumentLibraryItem.mockResolvedValue({ ok: true, item: LIBRARY_ITEM })
  repo.deleteDocumentLibraryItem.mockResolvedValue({ ok: true, itemId: 'lib-1' })
})

describe('checklist routes', () => {
  it('requires a session for reads and returns no-store metadata', async () => {
    const signedOut = await getChecklist(new Request('http://test/checklist'), idParams('case-1'))
    expect(signedOut.status).toBe(401)
    expect(repo.listCaseChecklist).not.toHaveBeenCalled()

    signedIn(CLIENT)
    const response = await getChecklist(new Request('http://test/checklist'), idParams('case-1'))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toMatchObject({ access: 'client', canUpload: true })
    expect(repo.listCaseChecklist).toHaveBeenCalledWith(
      { id: CLIENT.id, role: 'client' },
      'case-1',
    )

    repo.listCaseChecklist.mockResolvedValue(null)
    const missing = await getChecklist(new Request('http://test/checklist'), idParams('case-x'))
    expect(missing.status).toBe(404)
  })

  it('lets only advisors and admins create requests, rate limits and audits without titles', async () => {
    signedIn(CLIENT)
    const forbidden = await createChecklistItemRoute(
      jsonRequest('http://test/checklist', { title: 'Three payslips', docType: 'payslip' }),
      idParams('case-1'),
    )
    expect(forbidden.status).toBe(403)
    expect(repo.createChecklistItem).not.toHaveBeenCalled()

    signedIn(ADVISOR)
    const invalid = await createChecklistItemRoute(
      jsonRequest('http://test/checklist', { title: '', docType: 'payslip' }),
      idParams('case-1'),
    )
    expect(invalid.status).toBe(400)

    const ok = await createChecklistItemRoute(
      jsonRequest('http://test/checklist', {
        title: 'Three payslips',
        docType: 'payslip',
        required: true,
        dueDate: '2026-12-31',
      }),
      idParams('case-1'),
    )
    expect(ok.status).toBe(201)
    expect(repo.createChecklistItem).toHaveBeenCalledWith(
      { id: ADVISOR.id, role: 'advisor' },
      'case-1',
      { title: 'Three payslips', docType: 'payslip', required: true, dueDate: '2026-12-31' },
    )
    expect(audit.recordAuditEvent).toHaveBeenCalledTimes(1)
    const event = audit.recordAuditEvent.mock.calls[0][0]
    expect(event).toMatchObject({
      action: 'crm.document.request',
      targetType: 'case_checklist_item',
      targetId: 'item-1',
    })
    expect(JSON.stringify(event.metadata)).not.toContain('payslips')

    rate.consumeRateLimit.mockResolvedValue(false)
    const limited = await createChecklistItemRoute(
      jsonRequest('http://test/checklist', { title: 'ID', docType: 'identity' }),
      idParams('case-1'),
    )
    expect(limited.status).toBe(429)

    rate.consumeRateLimit.mockResolvedValue(true)
    repo.createChecklistItem.mockResolvedValue({ ok: false, reason: 'item_limit' })
    const capped = await createChecklistItemRoute(
      jsonRequest('http://test/checklist', { title: 'ID', docType: 'identity' }),
      idParams('case-1'),
    )
    expect(capped.status).toBe(409)
    expect(await capped.json()).toEqual({ error: 'item_limit' })
  })

  it('reviews, reopens, cancels and deletes with an audit record', async () => {
    signedIn(CLIENT)
    const clientPatch = await patchChecklistItem(
      jsonRequest('http://test/checklist/item-1', { status: 'verified' }, 'PATCH'),
      idParams('item-1'),
    )
    expect(clientPatch.status).toBe(403)

    signedIn(ADVISOR)
    const patch = await patchChecklistItem(
      jsonRequest('http://test/checklist/item-1', { status: 'needs_correction', note: 'x' }, 'PATCH'),
      idParams('item-1'),
    )
    expect(patch.status).toBe(200)
    expect(audit.recordAuditEvent.mock.calls[0][0]).toMatchObject({
      action: 'crm.document.review',
      targetType: 'case_checklist_item',
      targetId: 'item-1',
    })
    expect(JSON.stringify(audit.recordAuditEvent.mock.calls[0][0].metadata)).not.toContain('x')

    repo.updateChecklistItem.mockResolvedValue({ ok: false, reason: 'invalid_transition' })
    const invalidTransition = await patchChecklistItem(
      jsonRequest('http://test/checklist/item-1', { status: 'verified' }, 'PATCH'),
      idParams('item-1'),
    )
    expect(invalidTransition.status).toBe(400)
    expect(await invalidTransition.json()).toEqual({ error: 'invalid_transition' })

    const removed = await deleteChecklistItemRoute(
      new Request('http://test/checklist/item-1', { method: 'DELETE' }),
      idParams('item-1'),
    )
    expect(removed.status).toBe(200)
    expect(audit.recordAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'crm.document.delete',
        targetType: 'case_checklist_item',
        metadata: { caseId: 'case-1', removedFiles: 2 },
      }),
    )
  })
})

describe('document upload, download and delete routes', () => {
  function uploadRequest(
    fields: Record<string, string>,
    file: File | null,
    url = 'http://test/documents',
  ) {
    const form = new FormData()
    for (const [key, value] of Object.entries(fields)) form.append(key, value)
    if (file) form.append('file', file)
    return { request: new Request(url, { method: 'POST', body: form }), form }
  }

  it('accepts client uploads, passes metadata to the repo and audits without names', async () => {
    signedIn(CLIENT)
    const file = new File([new Uint8Array(Buffer.from('%PDF-1.7 hello'))], 'payslip.pdf', {
      type: 'application/pdf',
    })
    const { request } = uploadRequest({ checklistItemId: 'item-1' }, file)
    const response = await uploadDocumentRoute(request, idParams('case-1'))
    expect(response.status).toBe(201)
    expect(repo.uploadCaseDocument).toHaveBeenCalledWith(
      { id: CLIENT.id, role: 'client' },
      'case-1',
      expect.any(File),
      { checklistItemId: 'item-1' },
    )
    const event = audit.recordAuditEvent.mock.calls[0][0]
    expect(event).toMatchObject({
      action: 'crm.document.upload',
      targetType: 'case_document_file',
      targetId: 'file-1',
      metadata: { caseId: 'case-1', contentType: 'application/pdf', size: 12 },
    })
    const serialized = JSON.stringify(event)
    expect(serialized).not.toContain('Three payslips')
    expect(serialized).not.toContain('secret-payslip.pdf')
  })

  it('rejects missing, empty and oversized files before calling the repo', async () => {
    signedIn(CLIENT)
    const missing = await uploadDocumentRoute(
      uploadRequest({}, null).request,
      idParams('case-1'),
    )
    expect(missing.status).toBe(400)

    const emptyFile = new File([], 'empty.pdf', { type: 'application/pdf' })
    const empty = await uploadDocumentRoute(
      uploadRequest({}, emptyFile).request,
      idParams('case-1'),
    )
    expect(empty.status).toBe(400)

    const big = new Uint8Array(10 * 1024 * 1024 + 1)
    big.set([0x25, 0x50, 0x44, 0x46, 0x2d])
    const over = await uploadDocumentRoute(
      uploadRequest({}, new File([big], 'big.pdf', { type: 'application/pdf' })).request,
      idParams('case-1'),
    )
    expect(over.status).toBe(400)
    expect(await over.json()).toEqual({ error: 'too_large' })
    expect(repo.uploadCaseDocument).not.toHaveBeenCalled()
  })

  it('maps repo failures and rate limits', async () => {
    signedIn(CLIENT)
    const file = () =>
      new File([new Uint8Array(Buffer.from('%PDF-1.7 hello'))], 'a.pdf', {
        type: 'application/pdf',
      })

    repo.uploadCaseDocument.mockResolvedValue({ ok: false, reason: 'unsupported' })
    const unsupported = await uploadDocumentRoute(
      uploadRequest({}, file()).request,
      idParams('case-1'),
    )
    expect(unsupported.status).toBe(400)
    expect(await unsupported.json()).toEqual({ error: 'unsupported' })

    repo.uploadCaseDocument.mockResolvedValue({ ok: false, reason: 'item_not_found' })
    const missingItem = await uploadDocumentRoute(
      uploadRequest({ checklistItemId: 'item-x' }, file()).request,
      idParams('case-1'),
    )
    expect(missingItem.status).toBe(404)
    expect(await missingItem.json()).toEqual({ error: 'item_not_found' })

    repo.uploadCaseDocument.mockResolvedValue({ ok: false, reason: 'invalid_status' })
    const wrongStatus = await uploadDocumentRoute(
      uploadRequest({ checklistItemId: 'item-1' }, file()).request,
      idParams('case-1'),
    )
    expect(wrongStatus.status).toBe(409)
    expect(await wrongStatus.json()).toEqual({ error: 'invalid_status' })

    repo.uploadCaseDocument.mockResolvedValue({ ok: false, reason: 'case_quota' })
    const quota = await uploadDocumentRoute(
      uploadRequest({}, file()).request,
      idParams('case-1'),
    )
    expect(quota.status).toBe(409)
    expect(await quota.json()).toEqual({ error: 'case_quota' })

    repo.uploadCaseDocument.mockResolvedValue({ ok: false, reason: 'forbidden' })
    const forbidden = await uploadDocumentRoute(
      uploadRequest({}, file()).request,
      idParams('case-1'),
    )
    expect(forbidden.status).toBe(403)

    rate.consumeRateLimit.mockResolvedValue(false)
    const limited = await uploadDocumentRoute(
      uploadRequest({}, file()).request,
      idParams('case-1'),
    )
    expect(limited.status).toBe(429)
  })

  it('serves downloads only to signed-in users as attachment with nosniff', async () => {
    const signedOut = await downloadDocument(
      new Request('http://test/case-documents/file-1'),
      idParams('file-1'),
    )
    expect(signedOut.status).toBe(401)
    expect(repo.getCaseDocumentFile).not.toHaveBeenCalled()

    signedIn(CLIENT)
    const response = await downloadDocument(
      new Request('http://test/case-documents/file-1'),
      idParams('file-1'),
    )
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('application/pdf')
    expect(response.headers.get('content-length')).toBe('14')
    expect(response.headers.get('content-disposition')).toMatch(/^attachment;/)
    expect(response.headers.get('content-disposition')).toContain('secret-payslip.pdf')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(Buffer.from(await response.arrayBuffer()).toString('ascii')).toBe('%PDF-1.7 hello')
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()

    repo.getCaseDocumentFile.mockResolvedValue(null)
    const missing = await downloadDocument(
      new Request('http://test/case-documents/file-x'),
      idParams('file-x'),
    )
    expect(missing.status).toBe(404)
  })

  it('deletes files with rate limiting and an audit record', async () => {
    signedIn(CLIENT)
    const ok = await deleteDocumentRoute(
      new Request('http://test/case-documents/file-1', { method: 'DELETE' }),
      idParams('file-1'),
    )
    expect(ok.status).toBe(200)
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'crm.document.file_delete',
        targetType: 'case_document_file',
        targetId: 'file-1',
        metadata: { caseId: 'case-1', checklistItemId: 'item-1' },
      }),
    )

    repo.deleteCaseDocumentFile.mockResolvedValue({ ok: false, reason: 'forbidden' })
    const forbidden = await deleteDocumentRoute(
      new Request('http://test/case-documents/file-1', { method: 'DELETE' }),
      idParams('file-1'),
    )
    expect(forbidden.status).toBe(403)

    rate.consumeRateLimit.mockResolvedValue(false)
    const limited = await deleteDocumentRoute(
      new Request('http://test/case-documents/file-1', { method: 'DELETE' }),
      idParams('file-1'),
    )
    expect(limited.status).toBe(429)
  })
})

describe('official document library routes', () => {
  const validBody = {
    title: 'Mortgage guide',
    publisher: 'Ministry of Housing',
    url: 'https://example.gov.il/guide',
    language: 'he',
  }

  it('lists links for signed-in users and keeps writes admin-only', async () => {
    const signedOutList = await getLibrary()
    expect(signedOutList.status).toBe(401)

    signedIn(CLIENT)
    const list = await getLibrary()
    expect(list.status).toBe(200)
    expect(await list.json()).toEqual({ items: [expect.objectContaining({ id: 'lib-1' })] })

    const clientPost = await createLibraryItemRoute(
      jsonRequest('http://test/document-library', validBody),
    )
    expect(clientPost.status).toBe(403)
    expect(repo.createDocumentLibraryItem).not.toHaveBeenCalled()

    signedIn(ADVISOR)
    const advisorDelete = await deleteLibraryItemRoute(
      new Request('http://test/document-library/lib-1', { method: 'DELETE' }),
      idParams('lib-1'),
    )
    expect(advisorDelete.status).toBe(403)
  })

  it('validates https links, audits admin writes and maps limits', async () => {
    signedIn(ADMIN)
    const http = await createLibraryItemRoute(
      jsonRequest('http://test/document-library', {
        ...validBody,
        url: 'http://example.gov.il/guide',
      }),
    )
    expect(http.status).toBe(400)
    expect(repo.createDocumentLibraryItem).not.toHaveBeenCalled()

    const created = await createLibraryItemRoute(
      jsonRequest('http://test/document-library', validBody),
    )
    expect(created.status).toBe(201)
    expect(repo.createDocumentLibraryItem).toHaveBeenCalledWith(
      { id: ADMIN.id, role: 'admin' },
      expect.objectContaining({ url: validBody.url }),
    )
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'document_library.update',
        targetType: 'document_library_item',
        targetId: 'lib-1',
        metadata: expect.objectContaining({ created: true }),
      }),
    )
    const event = audit.recordAuditEvent.mock.calls[0][0]
    expect(JSON.stringify(event.metadata)).not.toContain('Ministry')
    expect(JSON.stringify(event.metadata)).not.toContain('example.gov.il')

    const updated = await putLibraryItem(
      jsonRequest('http://test/document-library/lib-1', validBody, 'PUT'),
      idParams('lib-1'),
    )
    expect(updated.status).toBe(200)
    expect(audit.recordAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'document_library.update',
        metadata: expect.objectContaining({ created: false }),
      }),
    )

    const deleted = await deleteLibraryItemRoute(
      new Request('http://test/document-library/lib-1', { method: 'DELETE' }),
      idParams('lib-1'),
    )
    expect(deleted.status).toBe(200)

    repo.deleteDocumentLibraryItem.mockResolvedValue({ ok: false, reason: 'not_found' })
    const missing = await deleteLibraryItemRoute(
      new Request('http://test/document-library/lib-x', { method: 'DELETE' }),
      idParams('lib-x'),
    )
    expect(missing.status).toBe(404)

    rate.consumeRateLimit.mockResolvedValue(false)
    const limited = await putLibraryItem(
      jsonRequest('http://test/document-library/lib-1', validBody, 'PUT'),
      idParams('lib-1'),
    )
    expect(limited.status).toBe(429)
  })
})

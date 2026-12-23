import { describe, expect, it } from 'vitest'
import {
  MAX_CHECKLIST_TITLE_LENGTH,
  MAX_FILENAME_LENGTH,
  MAX_LIBRARY_URL_LENGTH,
  canTransitionChecklistStatus,
  cleanCaseDocumentFilename,
  createChecklistItemInputSchema,
  defaultDocumentTitle,
  documentLibraryInputSchema,
  historyActionForStatus,
  isHttpsUrl,
  isValidDateOnly,
  nextChecklistStatusAfterUpload,
  sniffCaseDocumentType,
  updateChecklistItemInputSchema,
} from '@/server/crm/documentsSchema'

describe('checklist input schemas', () => {
  it('accepts a valid request and applies the required default', () => {
    const parsed = createChecklistItemInputSchema.parse({
      title: 'Last three payslips',
      docType: 'payslip',
      dueDate: '2026-12-31',
    })
    expect(parsed.required).toBeUndefined()
    const withRequired = createChecklistItemInputSchema.parse({
      title: 'ID',
      docType: 'identity',
      required: false,
      dueDate: null,
    })
    expect(withRequired.required).toBe(false)
    expect(withRequired.dueDate).toBeNull()
  })

  it('enforces title and note boundaries and the doc type allowlist', () => {
    expect(
      createChecklistItemInputSchema.safeParse({
        title: 'a'.repeat(MAX_CHECKLIST_TITLE_LENGTH),
        docType: 'other',
      }).success,
    ).toBe(true)
    expect(
      createChecklistItemInputSchema.safeParse({
        title: 'a'.repeat(MAX_CHECKLIST_TITLE_LENGTH + 1),
        docType: 'other',
      }).success,
    ).toBe(false)
    expect(
      createChecklistItemInputSchema.safeParse({ title: ' ', docType: 'other' }).success,
    ).toBe(false)
    expect(
      createChecklistItemInputSchema.safeParse({
        title: 'Passport',
        docType: 'passport',
      }).success,
    ).toBe(false)
    expect(
      createChecklistItemInputSchema.safeParse({
        title: 'ID',
        docType: 'identity',
        extra: true,
      }).success,
    ).toBe(false)
    expect(
      updateChecklistItemInputSchema.safeParse({ note: 'n'.repeat(500) }).success,
    ).toBe(true)
    expect(
      updateChecklistItemInputSchema.safeParse({ note: 'n'.repeat(501) }).success,
    ).toBe(false)
    expect(updateChecklistItemInputSchema.safeParse({}).success).toBe(false)
    expect(updateChecklistItemInputSchema.safeParse({ status: 'received' }).success).toBe(
      true,
    )
    expect(updateChecklistItemInputSchema.safeParse({ status: 'lost' }).success).toBe(false)
  })

  it('accepts only real calendar dates for dueDate', () => {
    expect(isValidDateOnly('2026-02-28')).toBe(true)
    expect(isValidDateOnly('2024-02-29')).toBe(true)
    expect(isValidDateOnly('2026-02-30')).toBe(false)
    expect(isValidDateOnly('2026-2-3')).toBe(false)
    expect(isValidDateOnly('2026-12-31T00:00:00Z')).toBe(false)
    expect(
      createChecklistItemInputSchema.safeParse({
        title: 'ID',
        docType: 'identity',
        dueDate: '2026-02-30',
      }).success,
    ).toBe(false)
  })
})

describe('document library schema', () => {
  const base = {
    title: 'Mortgage guide',
    publisher: 'Ministry of Housing',
    url: 'https://example.gov.il/guide',
    language: 'he' as const,
  }

  it('accepts https links and optional metadata', () => {
    const parsed = documentLibraryInputSchema.parse({
      ...base,
      versionLabel: '2026',
      effectiveDate: '2026-01-01',
    })
    expect(parsed.url).toBe(base.url)
    expect(documentLibraryInputSchema.safeParse({ ...base, language: 'en' }).success).toBe(
      true,
    )
    expect(
      documentLibraryInputSchema.safeParse({ ...base, versionLabel: 'v'.repeat(60) }).success,
    ).toBe(true)
    expect(
      documentLibraryInputSchema.safeParse({ ...base, versionLabel: 'v'.repeat(61) }).success,
    ).toBe(false)
  })

  it('rejects non-https, credentialed and malformed links', () => {
    expect(isHttpsUrl('https://example.gov.il')).toBe(true)
    expect(isHttpsUrl('http://example.gov.il')).toBe(false)
    expect(isHttpsUrl('javascript:alert(1)')).toBe(false)
    expect(isHttpsUrl('https://user:pass@example.gov.il')).toBe(false)
    expect(isHttpsUrl('not a url')).toBe(false)
    expect(isHttpsUrl(`https://example.gov.il/${'a'.repeat(MAX_LIBRARY_URL_LENGTH)}`)).toBe(
      false,
    )
    expect(isHttpsUrl('')).toBe(false)
    expect(
      documentLibraryInputSchema.safeParse({ ...base, url: 'http://example.gov.il' }).success,
    ).toBe(false)
    expect(
      documentLibraryInputSchema.safeParse({ ...base, language: 'ru' }).success,
    ).toBe(false)
  })
})

describe('checklist transitions', () => {
  it('maps uploads to received only from open states', () => {
    expect(nextChecklistStatusAfterUpload('requested')).toBe('received')
    expect(nextChecklistStatusAfterUpload('needs_correction')).toBe('received')
    expect(nextChecklistStatusAfterUpload('received')).toBe('received')
    expect(nextChecklistStatusAfterUpload('verified')).toBeNull()
    expect(nextChecklistStatusAfterUpload('cancelled')).toBeNull()
  })

  it('allows review moves and blocks moves out of cancelled or into verified from cancelled', () => {
    expect(canTransitionChecklistStatus('requested', 'received')).toBe(true)
    expect(canTransitionChecklistStatus('requested', 'needs_correction')).toBe(true)
    expect(canTransitionChecklistStatus('requested', 'verified')).toBe(true)
    expect(canTransitionChecklistStatus('requested', 'cancelled')).toBe(true)
    expect(canTransitionChecklistStatus('received', 'verified')).toBe(true)
    expect(canTransitionChecklistStatus('needs_correction', 'verified')).toBe(true)
    expect(canTransitionChecklistStatus('verified', 'requested')).toBe(true)
    expect(canTransitionChecklistStatus('verified', 'needs_correction')).toBe(false)
    expect(canTransitionChecklistStatus('verified', 'cancelled')).toBe(false)
    expect(canTransitionChecklistStatus('cancelled', 'requested')).toBe(false)
    expect(canTransitionChecklistStatus('cancelled', 'received')).toBe(false)
    expect(canTransitionChecklistStatus('cancelled', 'verified')).toBe(false)
    expect(canTransitionChecklistStatus('requested', 'requested')).toBe(true)
  })

  it('names history actions from the move', () => {
    expect(historyActionForStatus(null, 'requested')).toBe('requested')
    expect(historyActionForStatus('received', 'requested')).toBe('reopened')
    expect(historyActionForStatus('verified', 'requested')).toBe('reopened')
    expect(historyActionForStatus('received', 'verified')).toBe('verified')
    expect(historyActionForStatus('received', 'needs_correction')).toBe('needsCorrection')
    expect(historyActionForStatus('requested', 'cancelled')).toBe('cancelled')
    expect(historyActionForStatus('requested', 'received')).toBe('uploaded')
  })
})

describe('file sniffing and filename cleanup', () => {
  it('detects the four allowlisted signatures and rejects anything else', () => {
    expect(sniffCaseDocumentType(Buffer.from('%PDF-1.7 hello'))).toBe('application/pdf')
    expect(
      sniffCaseDocumentType(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
    ).toBe('image/png')
    expect(sniffCaseDocumentType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
    expect(
      sniffCaseDocumentType(Buffer.from('RIFF1234WEBPxxxx', 'ascii')),
    ).toBe('image/webp')
    expect(sniffCaseDocumentType(Buffer.from('<html><script>alert(1)</script>'))).toBeNull()
    expect(sniffCaseDocumentType(Buffer.from('%PDF'))).toBeNull()
    expect(sniffCaseDocumentType(Buffer.from([0x89, 0x50, 0x4e]))).toBeNull()
    expect(sniffCaseDocumentType(Buffer.from('RIFF1234WAVExxxx', 'ascii'))).toBeNull()
    expect(sniffCaseDocumentType(Buffer.alloc(0))).toBeNull()
  })

  it('strips path separators and control characters and caps the name', () => {
    expect(cleanCaseDocumentFilename('../../etc/passwd')).toBe('....etcpasswd')
    expect(cleanCaseDocumentFilename('a\\b/c.pdf')).toBe('abc.pdf')
    expect(cleanCaseDocumentFilename('  my\u0000 file\tname.pdf  ')).toBe(
      'my filename.pdf',
    )
    expect(cleanCaseDocumentFilename('a'.repeat(500))).toHaveLength(MAX_FILENAME_LENGTH)
    expect(cleanCaseDocumentFilename('   ')).toBe('document')
    expect(defaultDocumentTitle('  payslip.pdf  ')).toBe('payslip.pdf')
    expect(defaultDocumentTitle('x'.repeat(300))).toHaveLength(MAX_CHECKLIST_TITLE_LENGTH)
  })
})

import { z } from 'zod'

/**
 * Pure shapes, limits, validation, file sniffing and checklist transitions for
 * the private case document vault, the document checklist and the official
 * document link registry.
 *
 * Private files are stored like refinance documents: the bytes never leave the
 * database except through the owner/case-scoped download route, and the type
 * is decided by magic bytes, never by the browser-supplied MIME type or name.
 */

export const CASE_CHECKLIST_COLLECTION = 'case_document_checklist'
export const CASE_DOCUMENTS_COLLECTION = 'case_document_files'
export const DOCUMENT_LIBRARY_COLLECTION = 'document_library'

export const MAX_CASE_DOCUMENT_BYTES = 10 * 1024 * 1024
export const MAX_CASE_TOTAL_BYTES = 100 * 1024 * 1024
export const MAX_FILES_PER_ITEM = 10
export const MAX_FILES_PER_CASE = 50
export const MAX_CHECKLIST_ITEMS_PER_CASE = 50
export const MAX_CHECKLIST_TITLE_LENGTH = 120
export const MAX_CHECKLIST_NOTE_LENGTH = 500
export const MAX_FILENAME_LENGTH = 200
export const MAX_LIBRARY_ITEMS = 200
export const MAX_LIBRARY_TITLE_LENGTH = 120
export const MAX_LIBRARY_PUBLISHER_LENGTH = 120
export const MAX_LIBRARY_URL_LENGTH = 500
export const MAX_LIBRARY_VERSION_LENGTH = 60

export const CHECKLIST_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 60 } as const
export const CASE_DOCUMENT_UPLOAD_RATE_LIMIT = { windowSeconds: 3600, max: 20 } as const
export const CASE_DOCUMENT_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 60 } as const
export const DOCUMENT_LIBRARY_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const

export const DOCUMENT_TYPES = [
  'identity',
  'payslip',
  'bank_statement',
  'tax_assessment',
  'property_contract',
  'mortgage_statement',
  'other',
] as const

export type DocumentType = (typeof DOCUMENT_TYPES)[number]

export const CHECKLIST_STATUSES = [
  'requested',
  'received',
  'needs_correction',
  'verified',
  'cancelled',
] as const

export type ChecklistStatus = (typeof CHECKLIST_STATUSES)[number]

export type ChecklistHistoryAction =
  | 'requested'
  | 'uploaded'
  | 'needsCorrection'
  | 'verified'
  | 'reopened'
  | 'cancelled'
  | 'fileRemoved'

export type CaseDocumentContentType =
  | 'application/pdf'
  | 'image/png'
  | 'image/jpeg'
  | 'image/webp'

export const DOCUMENT_LANGUAGES = ['he', 'en'] as const
export type DocumentLanguage = (typeof DOCUMENT_LANGUAGES)[number]

const docTypeSchema = z.enum(DOCUMENT_TYPES)
const statusSchema = z.enum(CHECKLIST_STATUSES)
const languageSchema = z.enum(DOCUMENT_LANGUAGES)

export function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) return false
  return date.toISOString().slice(0, 10) === value
}

const dateOnlySchema = z
  .string()
  .trim()
  .refine(isValidDateOnly, { message: 'invalid_date' })

const noteSchema = z.string().trim().max(MAX_CHECKLIST_NOTE_LENGTH).nullable()

export const createChecklistItemInputSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_CHECKLIST_TITLE_LENGTH),
    docType: docTypeSchema,
    required: z.boolean().optional(),
    dueDate: dateOnlySchema.nullable().optional(),
  })
  .strict()

export const updateChecklistItemInputSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_CHECKLIST_TITLE_LENGTH).optional(),
    docType: docTypeSchema.optional(),
    required: z.boolean().optional(),
    dueDate: dateOnlySchema.nullable().optional(),
    status: statusSchema.optional(),
    note: noteSchema.optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.title !== undefined ||
      value.docType !== undefined ||
      value.required !== undefined ||
      value.dueDate !== undefined ||
      value.status !== undefined ||
      value.note !== undefined,
    { message: 'empty_patch' },
  )

export const uploadCaseDocumentMetaSchema = z
  .object({
    checklistItemId: z.string().trim().min(1).max(64).nullable().optional(),
    docType: docTypeSchema.optional(),
    title: z.string().trim().min(1).max(MAX_CHECKLIST_TITLE_LENGTH).optional(),
  })
  .strict()

export type CreateChecklistItemInput = z.infer<typeof createChecklistItemInputSchema>
export type UpdateChecklistItemInput = z.infer<typeof updateChecklistItemInputSchema>
export type UploadCaseDocumentMeta = z.infer<typeof uploadCaseDocumentMetaSchema>

export function isHttpsUrl(value: string): boolean {
  if (!value || value.length > MAX_LIBRARY_URL_LENGTH) return false
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  if (url.protocol !== 'https:') return false
  if (url.username || url.password) return false
  return Boolean(url.hostname)
}

const libraryUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_LIBRARY_URL_LENGTH)
  .refine(isHttpsUrl, { message: 'invalid_url' })

export const documentLibraryInputSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_LIBRARY_TITLE_LENGTH),
    publisher: z.string().trim().min(1).max(MAX_LIBRARY_PUBLISHER_LENGTH),
    url: libraryUrlSchema,
    language: languageSchema,
    versionLabel: z.string().trim().max(MAX_LIBRARY_VERSION_LENGTH).nullable().optional(),
    effectiveDate: dateOnlySchema.nullable().optional(),
  })
  .strict()

export type DocumentLibraryInput = z.infer<typeof documentLibraryInputSchema>

/**
 * Status transitions for a checklist item. The client can only produce
 * `received` through an upload; every review move is an advisor/admin action.
 * A verified item can only be reopened to `requested` (then cancelled or
 * replaced); `cancelled` is terminal for the item and is removed by deleting it.
 */
export function canTransitionChecklistStatus(
  from: ChecklistStatus,
  to: ChecklistStatus,
): boolean {
  if (from === to) return true
  switch (from) {
    case 'requested':
      return to === 'received' || to === 'needs_correction' || to === 'verified' || to === 'cancelled'
    case 'received':
      return to === 'needs_correction' || to === 'verified' || to === 'requested' || to === 'cancelled'
    case 'needs_correction':
      return to === 'received' || to === 'verified' || to === 'requested' || to === 'cancelled'
    case 'verified':
      return to === 'requested'
    case 'cancelled':
      return false
  }
}

/**
 * Resulting item status after an upload, or null when uploads are refused.
 * Verified and cancelled items refuse new files until the advisor reopens the
 * item, so a verified document cannot change silently.
 */
export function nextChecklistStatusAfterUpload(status: ChecklistStatus): ChecklistStatus | null {
  if (status === 'requested' || status === 'needs_correction') return 'received'
  if (status === 'received') return 'received'
  return null
}

export function historyActionForStatus(
  from: ChecklistStatus | null,
  to: ChecklistStatus,
): ChecklistHistoryAction {
  if (to === 'needs_correction') return 'needsCorrection'
  if (to === 'verified') return 'verified'
  if (to === 'cancelled') return 'cancelled'
  if (to === 'received') return 'uploaded'
  if (to === 'requested') return from === null ? 'requested' : 'reopened'
  return 'requested'
}

/** Magic-byte sniffing for the file types the vault accepts. */
export function sniffCaseDocumentType(buffer: Buffer): CaseDocumentContentType | null {
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf'
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png'
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

/** Strips path separators and control characters and caps the display name. */
export function cleanCaseDocumentFilename(name: string): string {
  const base = Array.from(name)
    .filter((ch) => ch.charCodeAt(0) >= 0x20 && ch !== '\\' && ch !== '/')
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_FILENAME_LENGTH)
  return base || 'document'
}

export function defaultDocumentTitle(filename: string): string {
  const cleaned = cleanCaseDocumentFilename(filename)
  return cleaned.slice(0, MAX_CHECKLIST_TITLE_LENGTH) || 'document'
}

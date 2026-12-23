import { createHash } from 'node:crypto'
import { z } from 'zod'
import type { PropertyPurpose, TrackType } from '@/lib/amortization'
import { parseDateOnly, rateValidityStatus, type RateValidityStatus } from '@/lib/rateValidity'
import { dealOverviewFromSavedMix } from '@/features/advisor/dealOverview'
import type { SavedMix } from '@/server/mixes/repo'
import { isValidDateOnly, type ChecklistStatus } from './documentsSchema'

/**
 * Step 39: reviewed bank letters, package export and the advisor-reported
 * submission log.
 *
 * Pure shapes, limits, snapshot capture and validation live here. The snapshot
 * is taken server-side from the case, its saved mix and the document checklist
 * through the shared pure deal helper; missing values stay null and are listed
 * as missing field tokens, never guessed. The render is a pure function of the
 * stored snapshot, the letter fields and the template version.
 */

export const CASE_BANK_LETTERS_COLLECTION = 'case_bank_letters'
export const CASE_SUBMISSION_EVENTS_COLLECTION = 'case_submission_events'

export const BANK_LETTER_TEMPLATE_ID = 'bank_cover_letter'
export const BANK_LETTER_TEMPLATE_VERSION = 'v1'

export const BANK_LETTER_LOCALES = ['he', 'en'] as const
export type BankLetterLocale = (typeof BANK_LETTER_LOCALES)[number]

export const BANK_LETTER_STATUSES = ['draft', 'approved'] as const
export type BankLetterStatus = (typeof BANK_LETTER_STATUSES)[number]

export const MAX_LETTERS_PER_CASE = 10
export const MAX_LETTER_RECIPIENT = 120
export const MAX_LETTER_SUBJECT = 200
export const MAX_LETTER_BODY = 10_000

export const MAX_SUBMISSION_EVENTS_PER_CASE = 20
export const MAX_SUBMISSION_REFERENCE = 80
export const MAX_SUBMISSION_NOTE = 500
export const SUBMISSION_CHANNELS = ['bank_website', 'email', 'branch', 'other'] as const
export type SubmissionChannel = (typeof SUBMISSION_CHANNELS)[number]

export const BANK_LETTER_CREATE_RATE_LIMIT = { windowSeconds: 3600, max: 20 } as const
export const BANK_LETTER_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 60 } as const
export const BANK_LETTER_EXPORT_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const
export const SUBMISSION_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const

export const MISSING_FIELD_TOKENS = [
  'clientName',
  'mixLabel',
  'propertyValue',
  'equity',
  'income',
  'requestedLoan',
  'monthlyPayment',
  'purpose',
  'tracks',
  'approvalDate',
  'requiredDocuments',
] as const
export type MissingFieldToken = (typeof MISSING_FIELD_TOKENS)[number]

export type LetterHistoryAction = 'created' | 'regenerated' | 'edited' | 'approved' | 'reopened'

export interface LetterHistoryEntry {
  action: LetterHistoryAction
  actorId: string
  actorRole: 'advisor' | 'admin'
  at: Date
  detail: string | null
}

export interface BankLetterSnapshotTrack {
  type: TrackType
  amount: number | null
  annualRatePercent: number | null
  years: number | null
}

export interface BankLetterSnapshotChecklist {
  requested: number
  received: number
  needsCorrection: number
  verified: number
  cancelled: number
  /** Required items not yet verified or cancelled. */
  requiredMissing: number
}

export interface BankLetterSnapshot {
  capturedAt: string
  clientName: string | null
  mixLabel: string | null
  propertyValue: number | null
  equity: number | null
  income: number | null
  requestedLoan: number | null
  monthlyPayment: number | null
  purpose: PropertyPurpose | null
  approvalDate: string | null
  rateValidity: {
    status: RateValidityStatus
    daysRemaining: number
    validUntil: string
  } | null
  tracks: BankLetterSnapshotTrack[]
  checklist: BankLetterSnapshotChecklist
}

export interface BankLetterOfficialLink {
  id: string
  title: string
  url: string
}

export interface BankLetterDoc {
  caseId: string
  clientUserId: string
  templateId: typeof BANK_LETTER_TEMPLATE_ID
  templateVersion: string
  locale: BankLetterLocale
  recipient: string
  subject: string
  body: string
  officialLink: BankLetterOfficialLink | null
  snapshot: BankLetterSnapshot
  missingFields: MissingFieldToken[]
  status: BankLetterStatus
  approvedBy: string | null
  approvedAt: Date | null
  approvedTemplateVersion: string | null
  snapshotHash: string | null
  contentHash: string | null
  createdBy: string
  createdAt: Date
  updatedAt: Date
  history: LetterHistoryEntry[]
}

export interface BankLetterSnapshotInput {
  capturedAt: Date
  clientName: string | null
  mix: Pick<SavedMix, 'id' | 'label' | 'tracks' | 'scenario'> | null
  checklist: ReadonlyArray<{ status: ChecklistStatus; required: boolean }>
}

function positiveOrNull(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

/** Captures the known client and deal values for a letter snapshot. */
export function buildBankLetterSnapshot(input: BankLetterSnapshotInput): BankLetterSnapshot {
  const overview = input.mix ? dealOverviewFromSavedMix(input.mix) : null
  const approvalText = input.mix?.scenario?.approvalDateText?.trim() ?? ''
  const approvalDate = parseDateOnly(approvalText) !== null ? approvalText : null
  const validity = approvalDate ? rateValidityStatus(approvalDate, input.capturedAt) : null

  const checklist: BankLetterSnapshotChecklist = {
    requested: 0,
    received: 0,
    needsCorrection: 0,
    verified: 0,
    cancelled: 0,
    requiredMissing: 0,
  }
  for (const item of input.checklist) {
    if (item.status === 'requested') checklist.requested += 1
    else if (item.status === 'received') checklist.received += 1
    else if (item.status === 'needs_correction') checklist.needsCorrection += 1
    else if (item.status === 'verified') checklist.verified += 1
    else checklist.cancelled += 1
    if (item.required && item.status !== 'verified' && item.status !== 'cancelled') {
      checklist.requiredMissing += 1
    }
  }

  const clientName = input.clientName?.trim() ? input.clientName.trim() : null
  const mixLabel = input.mix?.label?.trim() ? input.mix.label.trim() : null
  const requestedLoan = overview ? positiveOrNull(overview.requestedLoan) : null
  const monthlyPayment = overview ? positiveOrNull(overview.monthlyPayment) : null

  return {
    capturedAt: input.capturedAt.toISOString(),
    clientName,
    mixLabel,
    propertyValue: overview ? positiveOrNull(overview.propertyValue) : null,
    equity: overview ? positiveOrNull(overview.equity) : null,
    income: overview ? positiveOrNull(overview.income) : null,
    requestedLoan: requestedLoan === null ? null : roundMoney(requestedLoan),
    monthlyPayment: monthlyPayment === null ? null : roundMoney(monthlyPayment),
    purpose: overview?.purpose ?? null,
    approvalDate,
    rateValidity: validity
      ? {
          status: validity.status,
          daysRemaining: validity.daysRemaining,
          validUntil: validity.validUntil,
        }
      : null,
    tracks: overview
      ? overview.tracks.map((track) => ({
          type: track.type,
          amount: positiveOrNull(track.amount) === null ? null : roundMoney(track.amount),
          annualRatePercent: positiveOrNull(track.annualRatePercent),
          years: Number.isInteger(track.years) && track.years > 0 ? track.years : null,
        }))
      : [],
    checklist,
  }
}

/** Fixed tokens for values that are missing from the snapshot. */
export function computeMissingLetterFields(
  snapshot: BankLetterSnapshot,
): MissingFieldToken[] {
  const missing: MissingFieldToken[] = []
  if (!snapshot.clientName) missing.push('clientName')
  if (!snapshot.mixLabel) missing.push('mixLabel')
  if (snapshot.propertyValue === null) missing.push('propertyValue')
  if (snapshot.equity === null) missing.push('equity')
  if (snapshot.income === null) missing.push('income')
  if (snapshot.requestedLoan === null) missing.push('requestedLoan')
  if (snapshot.monthlyPayment === null) missing.push('monthlyPayment')
  if (snapshot.purpose === null) missing.push('purpose')
  if (
    snapshot.tracks.length === 0 ||
    snapshot.tracks.some(
      (track) =>
        track.amount === null || track.annualRatePercent === null || track.years === null,
    )
  ) {
    missing.push('tracks')
  }
  if (snapshot.approvalDate === null) missing.push('approvalDate')
  if (snapshot.checklist.requiredMissing > 0) missing.push('requiredDocuments')
  return missing
}

/** Stable JSON (object keys sorted recursively) for reproducible hashing. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    return `{${Object.keys(obj)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(obj[key])}`)
      .join(',')}}`
  }
  if (value === undefined) return 'null'
  return JSON.stringify(value)
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

export function snapshotHashOf(snapshot: BankLetterSnapshot): string {
  return sha256Hex(canonicalJson(snapshot))
}

const recipientSchema = z.string().trim().max(MAX_LETTER_RECIPIENT)
const subjectSchema = z.string().trim().min(1).max(MAX_LETTER_SUBJECT)
const bodySchema = z.string().trim().min(1).max(MAX_LETTER_BODY)
const linkIdSchema = z.string().trim().min(1).max(64).nullable()

export const createBankLetterInputSchema = z
  .object({
    locale: z.enum(BANK_LETTER_LOCALES),
    officialLinkId: z.string().trim().min(1).max(64).nullable().optional(),
  })
  .strict()

export const updateBankLetterInputSchema = z
  .object({
    recipient: recipientSchema.optional(),
    subject: subjectSchema.optional(),
    body: bodySchema.optional(),
    officialLinkId: linkIdSchema.optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.recipient !== undefined ||
      value.subject !== undefined ||
      value.body !== undefined ||
      value.officialLinkId !== undefined,
    { message: 'empty_patch' },
  )

export const approveBankLetterInputSchema = z
  .object({
    acknowledgeMissing: z.boolean().optional(),
  })
  .strict()

const submissionDateSchema = z
  .string()
  .trim()
  .refine((value) => isValidDateOnly(value), { message: 'invalid_date' })

export const createSubmissionEventInputSchema = z
  .object({
    channel: z.enum(SUBMISSION_CHANNELS),
    submittedAt: submissionDateSchema,
    reference: z.string().trim().max(MAX_SUBMISSION_REFERENCE).nullable().optional(),
    note: z.string().trim().max(MAX_SUBMISSION_NOTE).nullable().optional(),
    letterId: z.string().trim().min(1).max(64).nullable().optional(),
  })
  .strict()

export type CreateBankLetterInput = z.infer<typeof createBankLetterInputSchema>
export type UpdateBankLetterInput = z.infer<typeof updateBankLetterInputSchema>
export type ApproveBankLetterInput = z.infer<typeof approveBankLetterInputSchema>
export type CreateSubmissionEventInput = z.infer<typeof createSubmissionEventInputSchema>

export interface SubmissionEventDoc {
  caseId: string
  clientUserId: string
  letterId: string | null
  channel: SubmissionChannel
  submittedAt: Date
  reference: string | null
  note: string | null
  recordedBy: string
  /** Always stamped by the server; never accepted from the client. */
  source: 'advisor_reported'
  createdAt: Date
}

/** Date-only input to a UTC-midnight Date, or null when it is not a real date. */
export function parseSubmittedDate(value: string): Date | null {
  const ms = parseDateOnly(value)
  return ms === null ? null : new Date(ms)
}

export function toDateOnlyString(date: Date): string {
  return date.toISOString().slice(0, 10)
}

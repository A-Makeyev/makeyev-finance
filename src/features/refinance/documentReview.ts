import { MAX_YEARS } from '@/lib/amortization'
import { parseDateOnly } from '@/lib/rateValidity'
import type { ExistingMortgageTrack } from './existingMortgage'

/**
 * Reviewed document extraction, without any document source.
 *
 * OCR output is untrusted candidate text, not data. This module is the gate
 * between the two: it parses one candidate value under a strict rule for its
 * field, and applies only the candidates the user accepted. It deliberately
 * does not know about PDFs, image bytes or an OCR provider, so the rules can be
 * tested without a network call or a fixture, and so a provider swap cannot
 * change how a value is accepted.
 *
 * WHY PARSING IS STRICT
 * `parseAmountText` treats anything it cannot read as 0, which is right for a
 * form the user is actively typing into but wrong here: a payoff statement the
 * extractor misread must stay unknown, not become a zero balance. Every
 * failure is returned as a reason instead of a default.
 *
 * WHAT IT DOES NOT DECIDE
 * `dataStatus` is left untouched. A document-backed value is reviewable, but
 * whether that counts as `userReviewed` or `verified` is a product decision
 * that belongs with the review screen, not with parsing.
 */

/** The only amounts this app will store, matching `existingMortgage`. */
const MAX_MONEY = 1_000_000_000_000
const MAX_RATE_PERCENT = 100
const MAX_RESET_MONTHS = 120
/** `existingMortgageSchema` caps `sourceDocumentIds` at this length. */
export const MAX_SOURCE_DOCUMENTS = 20

export const REVIEWABLE_TRACK_FIELDS = [
  'currentBalance',
  'originalPrincipal',
  'contractedAnnualRate',
  'originalStartDate',
  'maturityDate',
  'lastRateResetDate',
  'nextRateResetDate',
  'originalTermMonths',
  'remainingMonths',
  'resetMonths',
] as const

export type ReviewableTrackField = (typeof REVIEWABLE_TRACK_FIELDS)[number]

type FieldKind = 'money' | 'percent' | 'termMonths' | 'resetMonths' | 'date'

interface FieldRule {
  kind: FieldKind
  min?: number
  max?: number
}

const TERM_MONTHS = MAX_YEARS * 12

/**
 * One rule per reviewable field. Fields left out on purpose:
 * - `type`, `linkage`, `method`, `rateBasis` and `graceMode` need the
 *   bank-specific label mapping, which requires a fixture per format.
 * - `marginPercent` can be negative and is derived from a stated basis the
 *   documents print differently, so it is not parsed from raw text yet.
 */
const FIELD_RULES: Record<ReviewableTrackField, FieldRule> = {
  currentBalance: { kind: 'money' },
  originalPrincipal: { kind: 'money' },
  contractedAnnualRate: { kind: 'percent', min: 0, max: MAX_RATE_PERCENT },
  originalStartDate: { kind: 'date' },
  maturityDate: { kind: 'date' },
  lastRateResetDate: { kind: 'date' },
  nextRateResetDate: { kind: 'date' },
  originalTermMonths: { kind: 'termMonths', min: 1, max: TERM_MONTHS },
  remainingMonths: { kind: 'termMonths', min: 1, max: TERM_MONTHS },
  resetMonths: { kind: 'resetMonths', min: 0, max: MAX_RESET_MONTHS },
}

export type FieldParseFailure =
  | 'empty'
  | 'not_a_number'
  | 'negative'
  | 'too_large'
  | 'out_of_range'
  | 'not_a_date'
  | 'unknown_field'

export type FieldParseResult =
  | { ok: true; value: number | string }
  | { ok: false; reason: FieldParseFailure }

/** One value the extractor claims to have read from a document. */
export interface ExtractedCandidate {
  /** Client-side id of the document the value came from. */
  documentId: string
  /** The existing track the value claims to belong to. */
  trackId: string
  /** `ReviewableTrackField`; typed as string so unknown input is refused. */
  field: string
  /** Exactly what the extractor read, kept for the review screen. */
  rawText: string
  /** 1-based source page, when the extractor reports it. */
  page: number | null
  /** 0 to 1, when the extractor reports it. */
  confidence: number | null
}

export type ApplyRejectionReason =
  | 'unknown_track'
  | 'unknown_field'
  | 'conflict'
  | FieldParseFailure

export interface RejectedCandidate {
  candidate: ExtractedCandidate
  reason: ApplyRejectionReason
}

export interface ApplyChange {
  trackId: string
  field: ReviewableTrackField
  from: number | string | null
  to: number | string
}

export interface ApplyReviewedResult {
  tracks: ExistingMortgageTrack[]
  /** Only fields whose value actually changed. */
  changes: ApplyChange[]
  rejected: RejectedCandidate[]
}

export function isReviewableTrackField(field: string): field is ReviewableTrackField {
  return Object.prototype.hasOwnProperty.call(FIELD_RULES, field)
}

/**
 * Parses one candidate under the rule for its field.
 *
 * Money accepts an optional currency sign, en-US grouping and a dot decimal
 * ("₪ 850,000", "1,234,567.89"). It refuses a grouped number with the grouping
 * in the wrong place rather than reading it through: "12,34,567" is more likely
 * a bad OCR line than twelve million.
 *
 * Dates accept `YYYY-MM-DD` and `DD/MM/YYYY` (or `D.M.YYYY`), the two forms the
 * documents in scope print. A two-digit year and an impossible calendar date
 * are refused rather than rolled over, so a misread date never silently
 * becomes a different day.
 */
export function parseExtractedField(field: string, rawText: string): FieldParseResult {
  if (!isReviewableTrackField(field)) return { ok: false, reason: 'unknown_field' }
  const rule = FIELD_RULES[field]
  const text = rawText.trim()

  if (rule.kind === 'date') {
    const value = parseDateText(text)
    return value === null ? { ok: false, reason: 'not_a_date' } : { ok: true, value }
  }

  if (text === '') return { ok: false, reason: 'empty' }
  if (/^[-−]/.test(text)) return { ok: false, reason: 'negative' }

  if (rule.kind === 'money') {
    const cleaned = text.replace(/[₪\s\u00a0]/g, '')
    if (!/^\d+(?:,\d{3})*(?:\.\d+)?$/.test(cleaned)) {
      return { ok: false, reason: 'not_a_number' }
    }
    const value = Number(cleaned.replace(/,/g, ''))
    if (!Number.isFinite(value)) return { ok: false, reason: 'not_a_number' }
    if (value > MAX_MONEY) return { ok: false, reason: 'too_large' }
    return { ok: true, value }
  }

  const percentText = text.replace(/[%\s\u00a0]/g, '')
  if (!/^\d+(?:\.\d+)?$/.test(percentText)) return { ok: false, reason: 'not_a_number' }
  const value = Number(percentText)
  if (!Number.isFinite(value)) return { ok: false, reason: 'not_a_number' }
  if (!Number.isInteger(value) && rule.kind !== 'percent') {
    return { ok: false, reason: 'not_a_number' }
  }
  if (value > (rule.max ?? Number.POSITIVE_INFINITY)) {
    return { ok: false, reason: 'out_of_range' }
  }
  if (value < (rule.min ?? 0)) return { ok: false, reason: 'out_of_range' }
  return { ok: true, value }
}

function parseDateText(text: string): string | null {
  if (text === '') return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return parseDateOnly(text) === null ? null : text
  }
  const local = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(text)
  if (!local) return null
  const iso = `${local[3]}-${local[2].padStart(2, '0')}-${local[1].padStart(2, '0')}`
  return parseDateOnly(iso) === null ? null : iso
}

/**
 * Applies the candidates the user accepted.
 *
 * Guarantees, each covered by a test:
 * - a value lands only on the track and field the candidate names, so accepting
 *   one document cannot rewrite an unrelated track;
 * - a field left out of `accepted` keeps its value, including `null`;
 * - two candidates for the same field that disagree are both rejected as a
 *   conflict instead of one silently winning;
 * - an unparseable candidate is rejected and its reason reaches the caller;
 * - applying the same accepted list twice changes nothing the second time.
 */
export function applyReviewedFields(
  tracks: readonly ExistingMortgageTrack[],
  accepted: readonly ExtractedCandidate[],
): ApplyReviewedResult {
  const byTrackId = new Map(tracks.map((track) => [track.id, track]))
  const pending = new Map<string, { candidate: ExtractedCandidate; value: number | string }>()
  const conflicted = new Set<string>()
  const rejected: RejectedCandidate[] = []

  for (const candidate of accepted) {
    if (!byTrackId.has(candidate.trackId)) {
      rejected.push({ candidate, reason: 'unknown_track' })
      continue
    }
    if (!isReviewableTrackField(candidate.field)) {
      rejected.push({ candidate, reason: 'unknown_field' })
      continue
    }

    const key = `${candidate.trackId}\u0000${candidate.field}`
    if (conflicted.has(key)) {
      rejected.push({ candidate, reason: 'conflict' })
      continue
    }

    const parsed = parseExtractedField(candidate.field, candidate.rawText)
    if (!parsed.ok) {
      rejected.push({ candidate, reason: parsed.reason })
      continue
    }

    const previous = pending.get(key)
    if (!previous) {
      pending.set(key, { candidate, value: parsed.value })
      continue
    }
    if (previous.value === parsed.value) continue

    // Two different readings of one field: neither is trustworthy, so both are
    // surfaced for review rather than keeping whichever arrived first.
    pending.delete(key)
    conflicted.add(key)
    rejected.push({ candidate: previous.candidate, reason: 'conflict' })
    rejected.push({ candidate, reason: 'conflict' })
  }

  const changes: ApplyChange[] = []
  const updates = new Map<string, Partial<Record<ReviewableTrackField, number | string>>>()

  for (const { candidate, value } of pending.values()) {
    const track = byTrackId.get(candidate.trackId)!
    const field = candidate.field as ReviewableTrackField
    const current = (track[field] ?? null) as number | string | null
    if (current === value) continue

    changes.push({ trackId: track.id, field, from: current, to: value })
    const bucket = updates.get(track.id) ?? {}
    bucket[field] = value
    updates.set(track.id, bucket)
  }

  const nextTracks = tracks.map((track) => {
    const bucket = updates.get(track.id)
    if (!bucket) return track
    let next = track
    for (const field of Object.keys(bucket) as ReviewableTrackField[]) {
      next = withField(next, field, bucket[field] as number | string)
    }
    return next
  })

  return { tracks: nextTracks, rejected, changes }
}

/** Writes one already-parsed value. The cast is safe: the field's rule chose it. */
function withField(
  track: ExistingMortgageTrack,
  field: ReviewableTrackField,
  value: number | string,
): ExistingMortgageTrack {
  switch (field) {
    case 'currentBalance':
      return { ...track, currentBalance: value as number }
    case 'originalPrincipal':
      return { ...track, originalPrincipal: value as number }
    case 'contractedAnnualRate':
      return { ...track, contractedAnnualRate: value as number }
    case 'originalStartDate':
      return { ...track, originalStartDate: value as string }
    case 'maturityDate':
      return { ...track, maturityDate: value as string }
    case 'lastRateResetDate':
      return { ...track, lastRateResetDate: value as string }
    case 'nextRateResetDate':
      return { ...track, nextRateResetDate: value as string }
    case 'originalTermMonths':
      return { ...track, originalTermMonths: value as number }
    case 'remainingMonths':
      return { ...track, remainingMonths: value as number }
    case 'resetMonths':
      return { ...track, resetMonths: value as number }
  }
}

/**
 * Appends document ids to a mortgage's provenance list, newest last, without
 * duplicates. The schema caps the list, so an over-cap id is reported instead
 * of being dropped silently.
 */
export function appendSourceDocumentIds(
  existing: readonly string[],
  added: readonly string[],
): { ids: string[]; dropped: string[] } {
  const seen = new Set(existing)
  const ids = [...existing]
  const dropped: string[] = []

  for (const id of added) {
    if (id.trim() === '') continue
    if (seen.has(id)) continue
    if (ids.length >= MAX_SOURCE_DOCUMENTS) {
      dropped.push(id)
      continue
    }
    seen.add(id)
    ids.push(id)
  }

  return { ids, dropped }
}

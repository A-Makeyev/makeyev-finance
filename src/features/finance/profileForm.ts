import { TRACK_TYPES, type TrackType } from '@/lib/amortization'
import { INSURANCE_POLICY_TYPES } from '@/lib/insurancePolicies'
import { parseDateOnly } from '@/lib/rateValidity'
import {
  PROFILE_SECTION_KEYS,
  type FinancialProfile,
  type FinancialProfilePayload,
  type ProfileSectionKey,
  type Provenance,
  type ProvenanceDates,
  type SectionEntry,
} from './types'

/**
 * Pure form model for the financial profile editor: field definitions per
 * section, validation and conversion between the API shape and the text inputs
 * the form holds. Keeping this outside the component means the rules are
 * unit-testable and the component only renders and calls it.
 *
 * These checks give immediate feedback; the server schema is still the
 * authority and rejects anything invalid on its own.
 */

export type FieldKind = 'text' | 'money' | 'percent' | 'date' | 'select' | 'boolean'

export type EntryFieldKey =
  | 'label'
  | 'lender'
  | 'trackType'
  | 'balance'
  | 'annualRatePercent'
  | 'monthlyPayment'
  | 'resetDate'
  | 'endDate'
  | 'monthlyContribution'
  | 'provider'
  | 'policyType'
  | 'coverageAmount'
  | 'monthlyPremium'
  | 'renewalDate'
  | 'renewalReminder'
  | 'resetReminder'
  | 'estimatedValue'
  | 'monthlyNetAmount'
  | 'asOfDate'
  | 'lastVerifiedAt'

export interface FieldDef {
  key: EntryFieldKey
  kind: FieldKind
  required?: boolean
  options?: readonly string[]
}

export const MAX_PROFILE_AMOUNT = 1_000_000_000
export const MAX_PROFILE_RATE = 100
export const MAX_LABEL_LENGTH = 60

const TEXT_FIELD = (key: EntryFieldKey, required = false): FieldDef => ({
  key,
  kind: 'text',
  required,
})
const MONEY_FIELD = (key: EntryFieldKey, required = false): FieldDef => ({
  key,
  kind: 'money',
  required,
})
const PERCENT_FIELD = (key: EntryFieldKey): FieldDef => ({ key, kind: 'percent' })
const DATE_FIELD = (key: EntryFieldKey): FieldDef => ({ key, kind: 'date' })

export const SECTION_FIELDS: Record<ProfileSectionKey, readonly FieldDef[]> = {
  mortgages: [
    TEXT_FIELD('label', true),
    TEXT_FIELD('lender'),
    { key: 'trackType', kind: 'select', required: true, options: TRACK_TYPES },
    MONEY_FIELD('balance', true),
    PERCENT_FIELD('annualRatePercent'),
    MONEY_FIELD('monthlyPayment'),
    DATE_FIELD('resetDate'),
    { key: 'resetReminder', kind: 'boolean' },
    DATE_FIELD('endDate'),
  ],
  otherLoans: [
    TEXT_FIELD('label', true),
    MONEY_FIELD('balance', true),
    PERCENT_FIELD('annualRatePercent'),
    MONEY_FIELD('monthlyPayment'),
    DATE_FIELD('endDate'),
  ],
  pensions: [
    TEXT_FIELD('label', true),
    MONEY_FIELD('balance', true),
    MONEY_FIELD('monthlyContribution'),
  ],
  insurances: [
    TEXT_FIELD('label', true),
    TEXT_FIELD('provider'),
    { key: 'policyType', kind: 'select', options: INSURANCE_POLICY_TYPES },
    MONEY_FIELD('coverageAmount'),
    MONEY_FIELD('monthlyPremium'),
    DATE_FIELD('renewalDate'),
    { key: 'renewalReminder', kind: 'boolean' },
  ],
  properties: [TEXT_FIELD('label', true), MONEY_FIELD('estimatedValue', true)],
  incomes: [TEXT_FIELD('label', true), MONEY_FIELD('monthlyNetAmount', true)],
}

export interface EntryDraft {
  values: Partial<Record<EntryFieldKey, string>>
  asOfDate: string
  lastVerifiedAt: string
}

export function emptyEntryDraft(section: ProfileSectionKey): EntryDraft {
  const values: Partial<Record<EntryFieldKey, string>> = {}
  for (const field of SECTION_FIELDS[section]) {
    if (field.kind === 'boolean') values[field.key] = 'false'
    else if (field.kind === 'select') values[field.key] = field.required ? (field.options?.[0] ?? '') : ''
    else values[field.key] = ''
  }
  return { values, asOfDate: '', lastVerifiedAt: '' }
}

/** Turns a stored entry into the text values the form edits. */
export function entryToDraft(section: ProfileSectionKey, entry: SectionEntry<ProfileSectionKey>): EntryDraft {
  const source = entry as unknown as Record<string, unknown>
  const values: Partial<Record<EntryFieldKey, string>> = {}
  for (const field of SECTION_FIELDS[section]) {
    const value = source[field.key]
    if (field.kind === 'boolean') values[field.key] = value === true ? 'true' : 'false'
    else values[field.key] = value == null ? '' : String(value)
  }
  return {
    values,
    asOfDate: entry.provenance.asOfDate ?? '',
    lastVerifiedAt: entry.provenance.lastVerifiedAt ?? '',
  }
}

type ParsedValue = { ok: true; value: string | number | boolean | null } | { ok: false }

function parseText(raw: string, required: boolean): ParsedValue {
  const trimmed = raw.trim()
  if (trimmed === '') return required ? { ok: false } : { ok: true, value: null }
  if (trimmed.length > MAX_LABEL_LENGTH) return { ok: false }
  return { ok: true, value: trimmed }
}

function parseNumber(raw: string, kind: 'money' | 'percent'): ParsedValue {
  const cleaned = raw.replace(/[₪,\s]/g, '')
  if (cleaned === '') return { ok: false }
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return { ok: false }
  const value = Number(cleaned)
  const max = kind === 'percent' ? MAX_PROFILE_RATE : MAX_PROFILE_AMOUNT
  if (!Number.isFinite(value) || value < 0 || value > max) return { ok: false }
  return { ok: true, value }
}

function parseOptionalDate(raw: string): ParsedValue {
  const trimmed = raw.trim()
  if (trimmed === '') return { ok: true, value: null }
  if (parseDateOnly(trimmed) === null) return { ok: false }
  return { ok: true, value: trimmed }
}

function parseField(field: FieldDef, raw: string): ParsedValue {
  if (field.kind === 'text') return parseText(raw, Boolean(field.required))
  if (field.kind === 'money' || field.kind === 'percent') {
    // A truly blank field is "not entered" only when it is optional. A field
    // holding just a currency sign or separators is malformed, not blank.
    if (raw.trim() === '') return field.required ? { ok: false } : { ok: true, value: null }
    return parseNumber(raw, field.kind)
  }
  if (field.kind === 'date') return parseOptionalDate(raw)
  if (field.kind === 'boolean') {
    if (raw === 'true') return { ok: true, value: true }
    if (raw === 'false' || raw === '') return { ok: true, value: false }
    return { ok: false }
  }
  if (raw === '' && !field.required) return { ok: true, value: null }
  if (!field.options?.includes(raw)) return { ok: false }
  return { ok: true, value: raw }
}

export type DraftResult<S extends ProfileSectionKey> =
  | { ok: true; entry: SectionEntry<S> }
  | { ok: false; field: string }

/** Validates one form draft and builds the entry payload for its section. */
export function draftToEntry<S extends ProfileSectionKey>(
  section: S,
  draft: EntryDraft,
  id: string,
): DraftResult<S> {
  const entry: Record<string, unknown> = { id }
  for (const field of SECTION_FIELDS[section]) {
    const parsed = parseField(field, draft.values[field.key] ?? '')
    if (!parsed.ok) return { ok: false, field: field.key }
    entry[field.key] = parsed.value
  }
  if (
    (section as ProfileSectionKey) === 'insurances' &&
    entry.renewalReminder === true &&
    typeof entry.renewalDate !== 'string'
  ) {
    return { ok: false, field: 'renewalDate' }
  }
  if (
    (section as ProfileSectionKey) === 'mortgages' &&
    entry.resetReminder === true &&
    typeof entry.resetDate !== 'string'
  ) {
    return { ok: false, field: 'resetDate' }
  }
  const asOf = parseOptionalDate(draft.asOfDate)
  if (!asOf.ok) return { ok: false, field: 'asOfDate' }
  const verified = parseOptionalDate(draft.lastVerifiedAt)
  if (!verified.ok) return { ok: false, field: 'lastVerifiedAt' }
  entry.provenance = {
    asOfDate: typeof asOf.value === 'string' ? asOf.value : null,
    lastVerifiedAt: typeof verified.value === 'string' ? verified.value : null,
  } satisfies ProvenanceDates
  return { ok: true, entry: entry as unknown as SectionEntry<S> }
}

function stripSource<T extends { provenance: Provenance }>(entry: T) {
  const { provenance, ...rest } = entry
  return {
    ...rest,
    provenance: {
      asOfDate: provenance.asOfDate,
      lastVerifiedAt: provenance.lastVerifiedAt,
    } satisfies ProvenanceDates,
  }
}

/** Drops the server's provenance source so the profile can be sent back. */
export function toProfilePayload(profile: FinancialProfile): FinancialProfilePayload {
  return {
    mortgages: profile.mortgages.map(stripSource),
    otherLoans: profile.otherLoans.map(stripSource),
    pensions: profile.pensions.map(stripSource),
    insurances: profile.insurances.map(stripSource),
    properties: profile.properties.map(stripSource),
    incomes: profile.incomes.map(stripSource),
  }
}

/** Total number of entries across all sections. */
export function countProfileEntries(profile: FinancialProfilePayload | FinancialProfile): number {
  return PROFILE_SECTION_KEYS.reduce((total, key) => total + profile[key].length, 0)
}

export type AnySectionEntry = SectionEntry<ProfileSectionKey>

/** Replaces one section's entries and returns a new payload. */
export function withSection(
  profile: FinancialProfilePayload,
  section: ProfileSectionKey,
  entries: AnySectionEntry[],
): FinancialProfilePayload {
  return { ...profile, [section]: entries } as FinancialProfilePayload
}

/** Track type values that can appear in a mortgage record. */
export function isTrackType(value: string): value is TrackType {
  return (TRACK_TYPES as readonly string[]).includes(value)
}

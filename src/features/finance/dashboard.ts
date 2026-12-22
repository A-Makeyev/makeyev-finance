import { parseDateOnly } from '@/lib/rateValidity'
import {
  PROFILE_SECTION_KEYS,
  type FinancialProfile,
  type InsuranceEntry,
  type MortgageEntry,
  type OtherLoanEntry,
  type ProfileEntry,
  type ProfileSectionKey,
  type Provenance,
} from './types'

/**
 * Pure view model for the personal financial dashboard (Step 33).
 *
 * Every figure here is derived ONLY from the records the user entered in the
 * profile: the same values the record cards show. Nothing is fetched, nothing
 * is guessed, and an unknown value is never replaced by zero. A total is null
 * when none of its source records has a value; the UI renders that as "not
 * entered" instead of ₪0.
 *
 * Estimates are labelled as estimates:
 *  - `netEstimate` is shown only when at least one asset record and one
 *    liability record exist on both sides of the balance.
 *  - `equityEstimate` is property value minus mortgage balance, shown only
 *    when both a property and a mortgage score exist.
 *  - `remainingMonths` in the term list is calendar months from today to the
 *    entered end date.
 *
 * Staleness: a record is stale when its most recent evidence date (the later
 * of "as of" and "last checked") is more than STALE_AFTER_DAYS old. That is a
 * UI freshness threshold, not a regulatory figure. A record with neither date
 * is "undated", which is reported separately from stale.
 *
 * Nothing here adds insurance or pension values to a mortgage calculation.
 */

/** UI freshness threshold: a record older than this is shown as stale. */
export const STALE_AFTER_DAYS = 90
/** UI urgency threshold for an upcoming reset/renewal date. */
export const UPCOMING_SOON_DAYS = 30

const MS_PER_DAY = 86_400_000

export interface AmountLine {
  section: ProfileSectionKey
  entryId: string
  label: string
  amount: number | null
}

export interface GroupTotal {
  count: number
  /** Sum of the known amounts, or null when none of the records has a value. */
  total: number | null
  /** Records in this group with no value for the summed field. */
  missing: number
  lines: AmountLine[]
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/** Sums one group; a missing amount is counted, never treated as zero. */
export function sumGroup(lines: AmountLine[]): GroupTotal {
  let sum = 0
  let seen = 0
  let missing = 0
  for (const line of lines) {
    if (line.amount == null) {
      missing += 1
      continue
    }
    sum += line.amount
    seen += 1
  }
  return {
    count: lines.length,
    total: seen === 0 ? null : round2(sum),
    missing,
    lines,
  }
}

function sumKnownTotals(totals: Array<number | null>): number | null {
  let sum = 0
  let seen = 0
  for (const total of totals) {
    if (total == null) continue
    sum += total
    seen += 1
  }
  return seen === 0 ? null : round2(sum)
}

function toLines<T extends ProfileEntry>(
  section: ProfileSectionKey,
  entries: T[],
  amountOf: (entry: T) => number | null,
): AmountLine[] {
  return entries.map((entry) => ({
    section,
    entryId: entry.id,
    label: entry.label,
    amount: amountOf(entry),
  }))
}

/** UTC-midnight epoch of the local calendar day `now` falls on. */
export function localDayStartMs(now: Date): number {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
}

/** The most recent valid date on a record (later of as-of and last checked). */
export function freshnessDate(provenance: Provenance): string | null {
  const valid = [provenance.asOfDate, provenance.lastVerifiedAt].filter(
    (value): value is string =>
      typeof value === 'string' &&
      value !== '' &&
      parseDateOnly(value) !== null,
  )
  if (valid.length === 0) return null
  // Date-only ISO strings sort chronologically.
  return valid.sort().at(-1) ?? null
}

export type FreshnessState = 'fresh' | 'stale' | 'undated'

export interface Freshness {
  state: FreshnessState
  date: string | null
  ageDays: number | null
}

export function freshnessOf(provenance: Provenance, now: Date): Freshness {
  const date = freshnessDate(provenance)
  if (date === null) return { state: 'undated', date: null, ageDays: null }
  const ms = parseDateOnly(date)
  if (ms === null) return { state: 'undated', date: null, ageDays: null }
  const ageDays = Math.round((localDayStartMs(now) - ms) / MS_PER_DAY)
  return {
    state: ageDays > STALE_AFTER_DAYS ? 'stale' : 'fresh',
    date,
    ageDays,
  }
}

/**
 * Whether a record lacks a field its dashboard metric needs. Fields that are
 * only informational on a record do not count as missing.
 */
export function missingFieldsFor(section: ProfileSectionKey, entry: ProfileEntry): boolean {
  if (section === 'mortgages') {
    const mortgage = entry as MortgageEntry
    return (
      mortgage.annualRatePercent == null ||
      mortgage.monthlyPayment == null ||
      mortgage.resetDate == null ||
      mortgage.endDate == null
    )
  }
  if (section === 'otherLoans') {
    const loan = entry as OtherLoanEntry
    return loan.monthlyPayment == null || loan.endDate == null
  }
  if (section === 'insurances') {
    const insurance = entry as InsuranceEntry
    return insurance.monthlyPremium == null || insurance.renewalDate == null
  }
  return false
}

export type UpcomingKind = 'reset' | 'renewal'

export interface UpcomingEvent {
  section: ProfileSectionKey
  entryId: string
  label: string
  kind: UpcomingKind
  date: string
  daysUntil: number
  soon: boolean
}

/** Future mortgage resets and insurance renewals, earliest first. */
export function upcomingEvents(profile: FinancialProfile, now: Date): UpcomingEvent[] {
  const todayMs = localDayStartMs(now)
  const events: UpcomingEvent[] = []
  const push = (
    section: ProfileSectionKey,
    entryId: string,
    label: string,
    kind: UpcomingKind,
    date: string | null,
  ) => {
    if (!date) return
    const ms = parseDateOnly(date)
    if (ms === null || ms < todayMs) return
    const daysUntil = Math.round((ms - todayMs) / MS_PER_DAY)
    events.push({
      section,
      entryId,
      label,
      kind,
      date,
      daysUntil,
      soon: daysUntil <= UPCOMING_SOON_DAYS,
    })
  }
  for (const mortgage of profile.mortgages) {
    push('mortgages', mortgage.id, mortgage.label, 'reset', mortgage.resetDate)
  }
  for (const insurance of profile.insurances) {
    push('insurances', insurance.id, insurance.label, 'renewal', insurance.renewalDate)
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label))
}

export interface RemainingTerm {
  passed: boolean
  months: number
}

/**
 * Calendar months from today to an entered end date. Null when no real date
 * was entered. A past date is `passed` with 0 months; a date this month is
 * 0 months and not passed.
 */
export function remainingTerm(
  endDate: string | null,
  now: Date,
): RemainingTerm | null {
  if (!endDate) return null
  const endMs = parseDateOnly(endDate)
  if (endMs === null) return null
  const todayMs = localDayStartMs(now)
  if (endMs < todayMs) return { passed: true, months: 0 }
  const today = new Date(todayMs)
  const end = new Date(endMs)
  let months =
    (end.getUTCFullYear() - today.getUTCFullYear()) * 12 +
    (end.getUTCMonth() - today.getUTCMonth())
  if (end.getUTCDate() < today.getUTCDate()) months -= 1
  return { passed: false, months: Math.max(0, months) }
}

export interface LiabilityTerm {
  section: 'mortgages' | 'otherLoans'
  entryId: string
  label: string
  endDate: string | null
  passed: boolean
  remainingMonths: number | null
}

/** Estimated remaining term for every mortgage and other loan. */
export function liabilityTerms(profile: FinancialProfile, now: Date): LiabilityTerm[] {
  const terms: LiabilityTerm[] = []
  for (const mortgage of profile.mortgages) {
    const term = remainingTerm(mortgage.endDate, now)
    terms.push({
      section: 'mortgages',
      entryId: mortgage.id,
      label: mortgage.label,
      endDate: mortgage.endDate,
      passed: term?.passed ?? false,
      remainingMonths: term ? term.months : null,
    })
  }
  for (const loan of profile.otherLoans) {
    const term = remainingTerm(loan.endDate, now)
    terms.push({
      section: 'otherLoans',
      entryId: loan.id,
      label: loan.label,
      endDate: loan.endDate,
      passed: term?.passed ?? false,
      remainingMonths: term ? term.months : null,
    })
  }
  return terms
}

export type AttentionReason = 'missingFields' | 'stale' | 'undated'

export interface AttentionItem {
  section: ProfileSectionKey
  entryId: string
  label: string
  reasons: AttentionReason[]
  date: string | null
  ageDays: number | null
}

/** Records with missing fields, an old freshness date, or no date at all. */
export function attentionItems(profile: FinancialProfile, now: Date): AttentionItem[] {
  const items: AttentionItem[] = []
  for (const section of PROFILE_SECTION_KEYS) {
    const entries = profile[section] as ProfileEntry[]
    for (const entry of entries) {
      const freshness = freshnessOf(entry.provenance, now)
      const reasons: AttentionReason[] = []
      if (missingFieldsFor(section, entry)) reasons.push('missingFields')
      if (freshness.state === 'undated') reasons.push('undated')
      if (freshness.state === 'stale') reasons.push('stale')
      if (reasons.length === 0) continue
      items.push({
        section,
        entryId: entry.id,
        label: entry.label,
        reasons,
        date: freshness.date,
        ageDays: freshness.ageDays,
      })
    }
  }
  return items
}

export interface DashboardModel {
  property: GroupTotal
  pensions: GroupTotal
  mortgageBalances: GroupTotal
  otherLoanBalances: GroupTotal
  assetsTotal: number | null
  liabilitiesTotal: number | null
  netEstimate: number | null
  equityEstimate: number | null
  mortgagePayments: GroupTotal
  loanPayments: GroupTotal
  insurancePremiums: GroupTotal
  pensionContributions: GroupTotal
  income: GroupTotal
  outflowsTotal: number | null
  outflowsMissing: number
  terms: LiabilityTerm[]
  upcoming: UpcomingEvent[]
  attention: AttentionItem[]
  updatedAt: string
}

export function buildDashboard(profile: FinancialProfile, now: Date): DashboardModel {
  const property = sumGroup(
    toLines('properties', profile.properties, (entry) => entry.estimatedValue),
  )
  const pensions = sumGroup(
    toLines('pensions', profile.pensions, (entry) => entry.balance),
  )
  const mortgageBalances = sumGroup(
    toLines('mortgages', profile.mortgages, (entry) => entry.balance),
  )
  const otherLoanBalances = sumGroup(
    toLines('otherLoans', profile.otherLoans, (entry) => entry.balance),
  )
  const assetsTotal = sumKnownTotals([property.total, pensions.total])
  const liabilitiesTotal = sumKnownTotals([mortgageBalances.total, otherLoanBalances.total])
  const netEstimate =
    assetsTotal !== null && liabilitiesTotal !== null
      ? round2(assetsTotal - liabilitiesTotal)
      : null
  const equityEstimate =
    property.total !== null && mortgageBalances.total !== null
      ? round2(property.total - mortgageBalances.total)
      : null

  const mortgagePayments = sumGroup(
    toLines('mortgages', profile.mortgages, (entry) => entry.monthlyPayment),
  )
  const loanPayments = sumGroup(
    toLines('otherLoans', profile.otherLoans, (entry) => entry.monthlyPayment),
  )
  const insurancePremiums = sumGroup(
    toLines('insurances', profile.insurances, (entry) => entry.monthlyPremium),
  )
  const pensionContributions = sumGroup(
    toLines('pensions', profile.pensions, (entry) => entry.monthlyContribution),
  )
  const income = sumGroup(
    toLines('incomes', profile.incomes, (entry) => entry.monthlyNetAmount),
  )

  const outflowsTotal = sumKnownTotals([
    mortgagePayments.total,
    loanPayments.total,
    insurancePremiums.total,
  ])
  const outflowsMissing =
    mortgagePayments.missing + loanPayments.missing + insurancePremiums.missing

  return {
    property,
    pensions,
    mortgageBalances,
    otherLoanBalances,
    assetsTotal,
    liabilitiesTotal,
    netEstimate,
    equityEstimate,
    mortgagePayments,
    loanPayments,
    insurancePremiums,
    pensionContributions,
    income,
    outflowsTotal,
    outflowsMissing,
    terms: liabilityTerms(profile, now),
    upcoming: upcomingEvents(profile, now),
    attention: attentionItems(profile, now),
    updatedAt: profile.updatedAt,
  }
}

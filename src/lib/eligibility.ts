/**
 * Ministry of Housing eligibility rules (veteran couples, single parents and
 * single applicants).
 *
 * Source: Ministry of Construction and Housing pages on gov.il, last verified
 * on 2026-12-20. The family page was updated on 2026-03-30. Every figure and
 * table below is transcribed from those official pages; anything the pages do
 * not publish (priority-area supplements, service additions, oleh rules,
 * cohabiting couples, disability additions) is deliberately NOT calculated
 * here and is returned for review instead.
 *
 * The result is an estimate for a reviewed track, never an eligibility
 * certificate. Only the Ministry, through a bank, issues the certificate.
 *
 * Sources:
 * - https://www.gov.il/he/pages/old_and_new_family_mortgage (updated 2026-03-30)
 * - https://www.gov.il/he/Departments/General/mortgage_help_individuals
 * - https://www.gov.il/he/pages/single_parent_old_family_assistance
 */

export const ELIGIBILITY_RULES_VERSION = 'moch-2026-03-30'
export const ELIGIBILITY_LAST_VERIFIED = '2026-12-20'

export const ELIGIBILITY_SOURCES = {
  couple: {
    url: 'https://www.gov.il/he/pages/old_and_new_family_mortgage',
    date: '2026-03-30',
  },
  singleParent: {
    url: 'https://www.gov.il/he/pages/single_parent_old_family_assistance',
    date: '2019-04-01',
  },
  single: {
    url: 'https://www.gov.il/he/Departments/General/mortgage_help_individuals',
    date: '2021-09-29',
  },
} as const

export const ELIGIBILITY_PRIORITY_SOURCE_URL =
  'https://www.gov.il/he/Departments/General/national_priority_areas_mortgage'
export const ELIGIBILITY_SERVICE_SOURCE_URL =
  'https://www.gov.il/he/departments/general/mortgage_security_service'

export const ELIGIBILITY_ACTIVE_ROUTES = ['couple', 'singleParent', 'single'] as const
export type EligibilityActiveRoute = (typeof ELIGIBILITY_ACTIVE_ROUTES)[number]

export const ELIGIBILITY_ROUTES = [...ELIGIBILITY_ACTIVE_ROUTES, 'other'] as const
export type EligibilityRoute = (typeof ELIGIBILITY_ROUTES)[number]

export const PRIORITY_AREAS = ['unknown', 'none', 'A', 'B'] as const
export type PriorityArea = (typeof PRIORITY_AREAS)[number]

/** Highest base-loan point band; also the fixed score of a single-parent family. */
export const ELIGIBILITY_MAX_POINTS = 2200
/** Single applicants are capped at this score by the official page. */
export const ELIGIBILITY_SINGLE_POINTS_CAP = 1690
/** Minimum score for a base loan. */
export const ELIGIBILITY_MIN_POINTS = 599

/** The last age row printed in the official singles table. */
export const ELIGIBILITY_SINGLE_MAX_PUBLISHED_AGE = 48

/** Official basic-loan brackets by points, in shekels. */
export const ELIGIBILITY_LOAN_BRACKETS: readonly {
  min: number
  max: number | null
  amount: number
}[] = [
  { min: 599, max: 999, amount: 54_240 },
  { min: 1000, max: 1399, amount: 62_400 },
  { min: 1400, max: 1499, amount: 74_350 },
  { min: 1500, max: 1599, amount: 85_250 },
  { min: 1600, max: 1699, amount: 96_190 },
  { min: 1700, max: 1799, amount: 107_090 },
  { min: 1800, max: 1899, amount: 117_985 },
  { min: 1900, max: 1999, amount: 128_930 },
  { min: 2000, max: 2099, amount: 139_825 },
  { min: 2100, max: 2199, amount: 150_720 },
  { min: 2200, max: null, amount: 161_665 },
]

/**
 * Clear years of marriage to points:
 * 0 -> 30, 1 -> 250, 2 -> 300, 3 -> 350, 4 -> 400, 5 -> 450, +50 each
 * further year. Registered-to-marry couples use the 0-year row.
 */
export function pointsForYearsMarried(yearsMarried: number): number | null {
  if (!Number.isInteger(yearsMarried) || yearsMarried < 0) return null
  if (yearsMarried <= 1) return yearsMarried === 0 ? 30 : 250
  if (yearsMarried <= 5) return 200 + yearsMarried * 50
  return 450 + (yearsMarried - 5) * 50
}

/**
 * Children (unmarried, under 21, living with the applicants; pregnancy from
 * week 24 counts): 1 -> 350, 2 -> 500, 3 -> 650, 4 -> 800, 5 -> 900,
 * 6 -> 1,000, +100 each further child.
 */
export function pointsForChildren(children: number): number | null {
  if (!Number.isInteger(children) || children < 0) return null
  if (children === 0) return 0
  if (children <= 3) return 200 + children * 150
  if (children <= 5) return 800 + (children - 4) * 100
  if (children === 6) return 1000
  return 1000 + (children - 6) * 100
}

/**
 * Siblings of one spouse (Israeli citizens and residents, counted separately
 * for each spouse): 1 -> 50, 2 -> 100, 3 -> 150, 4 -> 400, 5 -> 600,
 * 6 -> 650, +50 each further sibling.
 */
export function pointsForSiblings(siblings: number): number | null {
  if (!Number.isInteger(siblings) || siblings < 0) return null
  if (siblings === 0) return 0
  if (siblings <= 3) return siblings * 50
  if (siblings === 4) return 400
  if (siblings === 5) return 600
  if (siblings === 6) return 650
  return 650 + (siblings - 6) * 50
}

/**
 * Age points for a single veteran applicant. The official table prints ages
 * 21-48: 21-30 -> 30, 31 -> 250, 32-45 +50 per year (950 at 45), 46 -> 1,200
 * (the one-time +200 from age 45), 47 -> 1,250, 48 -> 1,300. Ages above 48
 * are outside the published table and return null, so the caller sends them
 * for review instead of extrapolating.
 */
export function pointsForSingleAge(age: number): number | null {
  if (!Number.isInteger(age)) return null
  if (age < 21 || age > ELIGIBILITY_SINGLE_MAX_PUBLISHED_AGE) return null
  if (age <= 30) return 30
  if (age === 31) return 250
  if (age <= 45) return 250 + (age - 31) * 50
  return 950 + 50 + 200 + (age - 46) * 50
}

/** Base-loan amount for a points score. Under 599 has no base loan (0). */
export function baseLoanForPoints(points: number): number {
  if (!Number.isFinite(points)) return 0
  const score = Math.floor(points)
  if (score < ELIGIBILITY_MIN_POINTS) return 0
  for (const bracket of ELIGIBILITY_LOAN_BRACKETS) {
    if (score >= bracket.min && (bracket.max === null || score <= bracket.max)) {
      return bracket.amount
    }
  }
  return 0
}

/** Margin below the Bank of Israel average CPI-linked rate, in percent. */
export const ELIGIBILITY_RATE_MARGIN = 0.5
/** Statutory cap on the eligibility loan rate, in percent. */
export const ELIGIBILITY_RATE_CAP = 3

/**
 * Indicative eligibility-loan rate from the Bank of Israel published average
 * CPI-linked mortgage rate: average minus 0.5 points, capped at 3%. Returns
 * null for a missing or invalid average, never a guessed number.
 */
export function eligibilityRateFromAverage(
  indexedAverage: number | null | undefined,
): number | null {
  if (indexedAverage === null || indexedAverage === undefined) return null
  if (!Number.isFinite(indexedAverage) || indexedAverage <= 0) return null
  const rate = Math.min(indexedAverage - ELIGIBILITY_RATE_MARGIN, ELIGIBILITY_RATE_CAP)
  return Math.round(rate * 100) / 100
}

export type EligibilityReason =
  | 'incompleteInputs'
  | 'ownershipNotConfirmed'
  | 'ownershipNotMet'
  | 'serviceNotConfirmed'
  | 'serviceNotMet'
  | 'unsupportedRoute'
  | 'singleUnder21'
  | 'singlePriorityUnknown'
  | 'singlePriorityNotMet'
  | 'ageAbovePublishedTable'
  | 'belowMinimumPoints'
  | 'belowMinimumPointsReview'
  | 'priorityAdditionNotCalculated'

export type EligibilityStatus = 'eligible' | 'review' | 'notEligible' | 'incomplete'

export interface EligibilityInput {
  route: EligibilityRoute
  noHomeInLast10Years: boolean | null
  serviceCompleted: boolean | null
  priorityArea: PriorityArea
  yearsMarried: number | null
  children: number | null
  siblingsApplicant: number | null
  siblingsSpouse: number | null
  age: number | null
}

export interface EligibilityAuditInputs {
  yearsMarried?: number
  children?: number
  siblingsApplicant?: number
  siblingsSpouse?: number
  age?: number
  priorityArea: PriorityArea
}

export interface EligibilityAudit {
  rulesVersion: string
  route: EligibilityActiveRoute
  sourceUrl: string
  sourceDate: string
  checkedAt: string
  inputs: EligibilityAuditInputs
  points: number
  baseLoan: number
  ratePercent: number
  rateSource: 'boiAverage' | 'certificate'
  boiAverageRate: number | null
  boiAverageAsOf: string | null
}

export interface EligibilityResult {
  status: EligibilityStatus
  route: EligibilityRoute
  points: number | null
  baseLoan: number | null
  reasons: EligibilityReason[]
  notes: EligibilityReason[]
  priorityArea: PriorityArea
  source: { url: string; date: string; version: string } | null
  inputs: EligibilityAuditInputs | null
}

const MAX_COUNT = 100
const MIN_AGE = 1
const MAX_AGE = 120

function validInt(value: number | null | undefined, min: number, max: number): number | null {
  if (value === null || value === undefined) return null
  if (!Number.isInteger(value) || value < min || value > max) return null
  return value
}

function isEmpty(value: number | null | undefined): boolean {
  return value === null || value === undefined
}

function baseResult(
  input: EligibilityInput,
  route: EligibilityRoute,
): Pick<EligibilityResult, 'route' | 'priorityArea' | 'source'> {
  return {
    route,
    priorityArea: input.priorityArea,
    source:
      route === 'other'
        ? null
        : {
            ...ELIGIBILITY_SOURCES[route],
            version: ELIGIBILITY_RULES_VERSION,
          },
  }
}

function notIncludedPriorityNote(input: EligibilityInput): EligibilityReason[] {
  return input.priorityArea === 'A' || input.priorityArea === 'B'
    ? ['priorityAdditionNotCalculated']
    : []
}

/**
 * Pure eligibility estimator over the official veteran tables.
 *
 * Nothing is assumed from a blank field: a missing declaration or numeric
 * input returns `incomplete`, and any unsupported household returns `review`.
 * Only a complete, supported input can produce `eligible` or `notEligible`.
 */
export function assessEligibility(input: EligibilityInput): EligibilityResult {
  const base = baseResult(input, input.route)
  const incomplete = (reasons: EligibilityReason[]): EligibilityResult => ({
    ...base,
    status: 'incomplete',
    points: null,
    baseLoan: null,
    reasons,
    notes: notIncludedPriorityNote(input),
    inputs: null,
  })
  const review = (
    reasons: EligibilityReason[],
    points: number | null = null,
    baseLoan: number | null = null,
    inputs: EligibilityAuditInputs | null = null,
  ): EligibilityResult => ({
    ...base,
    status: 'review',
    points,
    baseLoan,
    reasons,
    notes: notIncludedPriorityNote(input),
    inputs,
  })
  const notEligible = (
    reasons: EligibilityReason[],
    points: number | null = null,
    baseLoan: number | null = null,
    inputs: EligibilityAuditInputs | null = null,
  ): EligibilityResult => ({
    ...base,
    status: 'notEligible',
    points,
    baseLoan,
    reasons,
    notes: notIncludedPriorityNote(input),
    inputs,
  })
  const eligible = (
    points: number,
    baseLoan: number,
    inputs: EligibilityAuditInputs,
  ): EligibilityResult => ({
    ...base,
    status: 'eligible',
    points,
    baseLoan,
    reasons: [],
    notes: notIncludedPriorityNote(input),
    inputs,
  })

  if (input.route === 'other') {
    return review(['unsupportedRoute'])
  }

  // Common mandatory declarations: no home in the last 10 years, and full
  // service or a recognised exemption.
  if (input.noHomeInLast10Years === null) return incomplete(['ownershipNotConfirmed'])
  if (input.noHomeInLast10Years === false) return notEligible(['ownershipNotMet'])
  if (input.serviceCompleted === null) return incomplete(['serviceNotConfirmed'])
  if (input.serviceCompleted === false) return notEligible(['serviceNotMet'])

  if (input.route === 'singleParent') {
    return eligible(
      ELIGIBILITY_MAX_POINTS,
      baseLoanForPoints(ELIGIBILITY_MAX_POINTS),
      { priorityArea: input.priorityArea },
    )
  }

  if (input.route === 'couple') {
    if (isEmpty(input.yearsMarried) || isEmpty(input.children)) {
      return incomplete(['incompleteInputs'])
    }
    if (isEmpty(input.siblingsApplicant) || isEmpty(input.siblingsSpouse)) {
      return incomplete(['incompleteInputs'])
    }
    const yearsMarried = validInt(input.yearsMarried, 0, MAX_COUNT)
    const children = validInt(input.children, 0, MAX_COUNT)
    const siblingsApplicant = validInt(input.siblingsApplicant, 0, MAX_COUNT)
    const siblingsSpouse = validInt(input.siblingsSpouse, 0, MAX_COUNT)
    if (
      yearsMarried === null ||
      children === null ||
      siblingsApplicant === null ||
      siblingsSpouse === null
    ) {
      return incomplete(['incompleteInputs'])
    }
    const parts = [
      pointsForYearsMarried(yearsMarried),
      pointsForChildren(children),
      pointsForSiblings(siblingsApplicant),
      pointsForSiblings(siblingsSpouse),
    ]
    if (parts.some((value) => value === null)) return incomplete(['incompleteInputs'])
    const points = parts.reduce<number>((sum, value) => sum + (value ?? 0), 0)
    const inputs: EligibilityAuditInputs = {
      yearsMarried,
      children,
      siblingsApplicant,
      siblingsSpouse,
      priorityArea: input.priorityArea,
    }
    if (points < ELIGIBILITY_MIN_POINTS) {
      if (input.priorityArea === 'none') {
        return notEligible(['belowMinimumPoints'], points, 0, inputs)
      }
      return review(['belowMinimumPointsReview'], points, 0, inputs)
    }
    return eligible(points, baseLoanForPoints(points), inputs)
  }

  // Single veteran applicant.
  if (isEmpty(input.age) || isEmpty(input.siblingsApplicant)) {
    return incomplete(['incompleteInputs'])
  }
  const age = validInt(input.age, MIN_AGE, MAX_AGE)
  const siblings = validInt(input.siblingsApplicant, 0, MAX_COUNT)
  if (age === null || siblings === null) return incomplete(['incompleteInputs'])

  if (age < 21) return notEligible(['singleUnder21'])
  if (age < 30) {
    if (input.priorityArea === 'unknown') return review(['singlePriorityUnknown'])
    if (input.priorityArea === 'none') return notEligible(['singlePriorityNotMet'])
    // Area A or B is required; service and ownership are already confirmed.
  }
  if (age > ELIGIBILITY_SINGLE_MAX_PUBLISHED_AGE) {
    return review(['ageAbovePublishedTable'])
  }
  const agePoints = pointsForSingleAge(age)
  const siblingPoints = pointsForSiblings(siblings)
  if (agePoints === null || siblingPoints === null) return incomplete(['incompleteInputs'])
  const points = Math.min(ELIGIBILITY_SINGLE_POINTS_CAP, agePoints + siblingPoints)
  const inputs: EligibilityAuditInputs = {
    age,
    siblingsApplicant: siblings,
    priorityArea: input.priorityArea,
  }
  if (points < ELIGIBILITY_MIN_POINTS) {
    if (age < 30) {
      // Singles 21-29 in priority areas are eligible for location supplements
      // even under 599 points; the base-loan answer is still no base loan, but
      // the full picture depends on rules not calculated here.
      return review(['belowMinimumPointsReview'], points, 0, inputs)
    }
    if (input.priorityArea === 'none') {
      return notEligible(['belowMinimumPoints'], points, 0, inputs)
    }
    return review(['belowMinimumPointsReview'], points, 0, inputs)
  }
  return eligible(points, baseLoanForPoints(points), inputs)
}

/**
 * Audit record attached to a generated eligibility track. Returns null unless
 * the result is an eligible base loan with a valid rate and audit inputs.
 */
export function createEligibilityAudit(params: {
  result: EligibilityResult
  ratePercent: number
  rateSource: 'boiAverage' | 'certificate'
  boiAverageRate: number | null
  boiAverageAsOf: string | null
  checkedAt: string
}): EligibilityAudit | null {
  const { result, ratePercent, rateSource, boiAverageRate, boiAverageAsOf, checkedAt } = params
  if (result.status !== 'eligible') return null
  if (result.route === 'other' || !result.inputs || !result.source) return null
  if (result.points === null || result.baseLoan === null || result.baseLoan <= 0) return null
  if (!Number.isFinite(ratePercent) || ratePercent <= 0 || ratePercent > ELIGIBILITY_RATE_CAP) {
    return null
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkedAt)) return null
  const roundedRate = Math.round(ratePercent * 100) / 100
  return {
    rulesVersion: result.source.version,
    route: result.route,
    sourceUrl: result.source.url,
    sourceDate: result.source.date,
    checkedAt,
    inputs: result.inputs,
    points: result.points,
    baseLoan: result.baseLoan,
    ratePercent: roundedRate,
    rateSource,
    boiAverageRate:
      boiAverageRate !== null && Number.isFinite(boiAverageRate)
        ? Math.round(boiAverageRate * 100) / 100
        : null,
    boiAverageAsOf:
      boiAverageAsOf && /^\d{4}-\d{2}-\d{2}$/.test(boiAverageAsOf) ? boiAverageAsOf : null,
  }
}

/** The source page for an audit record's route, or the family page fallback. */
export function eligibilitySourceUrlFor(route: string): string {
  if (route === 'single') return ELIGIBILITY_SOURCES.single.url
  if (route === 'singleParent') return ELIGIBILITY_SOURCES.singleParent.url
  return ELIGIBILITY_SOURCES.couple.url
}

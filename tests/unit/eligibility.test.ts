import { describe, expect, it } from 'vitest'
import {
  ELIGIBILITY_MIN_POINTS,
  ELIGIBILITY_RATE_CAP,
  ELIGIBILITY_SINGLE_POINTS_CAP,
  assessEligibility,
  baseLoanForPoints,
  createEligibilityAudit,
  eligibilityRateFromAverage,
  pointsForChildren,
  pointsForSiblings,
  pointsForSingleAge,
  pointsForYearsMarried,
  type EligibilityInput,
} from '@/lib/eligibility'

function coupleInput(overrides: Partial<EligibilityInput> = {}): EligibilityInput {
  return {
    route: 'couple',
    noHomeInLast10Years: true,
    serviceCompleted: true,
    priorityArea: 'none',
    yearsMarried: 1,
    children: 1,
    siblingsApplicant: 2,
    siblingsSpouse: 3,
    age: null,
    ...overrides,
  }
}

function singleInput(overrides: Partial<EligibilityInput> = {}): EligibilityInput {
  return {
    route: 'single',
    noHomeInLast10Years: true,
    serviceCompleted: true,
    priorityArea: 'none',
    yearsMarried: null,
    children: null,
    siblingsApplicant: 2,
    siblingsSpouse: null,
    age: 36,
    ...overrides,
  }
}

describe('Ministry of Housing point tables', () => {
  it('transcribes the years-married table and its boundaries', () => {
    // Official rows: 0 -> 30, 1 -> 250, 2 -> 300, 3 -> 350, 4 -> 400, 5 -> 450,
    // +50 for each further full year.
    expect([0, 1, 2, 3, 4, 5, 6, 10].map(pointsForYearsMarried)).toEqual([
      30, 250, 300, 350, 400, 450, 500, 700,
    ])
    expect(pointsForYearsMarried(-1)).toBeNull()
    expect(pointsForYearsMarried(1.5)).toBeNull()
    expect(pointsForYearsMarried(Number.NaN)).toBeNull()
  })

  it('transcribes the children table and its boundaries', () => {
    // Official rows: 1 -> 350, 2 -> 500, 3 -> 650, 4 -> 800, 5 -> 900,
    // 6 -> 1,000, +100 for each further child; 0 children adds nothing.
    expect([0, 1, 2, 3, 4, 5, 6, 7, 9].map(pointsForChildren)).toEqual([
      0, 350, 500, 650, 800, 900, 1000, 1100, 1300,
    ])
    expect(pointsForChildren(-1)).toBeNull()
  })

  it('transcribes the siblings table and counts each spouse separately', () => {
    // Official rows: 1 -> 50, 2 -> 100, 3 -> 150, 4 -> 400, 5 -> 600,
    // 6 -> 650, +50 for each further sibling; 0 adds nothing.
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map(pointsForSiblings)).toEqual([
      0, 50, 100, 150, 400, 600, 650, 700, 750,
    ])
    expect(pointsForSiblings(2.2)).toBeNull()
  })

  it('transcribes the single age table and refuses to extrapolate past 48', () => {
    // Official table: 21-30 -> 30, 31 -> 250, 32-45 +50 a year (950 at 45),
    // 46 -> 1,200, 47 -> 1,250, 48 -> 1,300. The page prints no row past 48.
    expect([21, 30, 31, 32, 45, 46, 47, 48].map(pointsForSingleAge)).toEqual([
      30, 30, 250, 300, 950, 1200, 1250, 1300,
    ])
    expect(pointsForSingleAge(20)).toBeNull()
    expect(pointsForSingleAge(49)).toBeNull()
  })

  it('applies every base-loan bracket at both ends', () => {
    expect(baseLoanForPoints(0)).toBe(0)
    expect(baseLoanForPoints(598)).toBe(0)
    expect(baseLoanForPoints(599)).toBe(54_240)
    expect(baseLoanForPoints(999)).toBe(54_240)
    expect(baseLoanForPoints(1000)).toBe(62_400)
    expect(baseLoanForPoints(1399)).toBe(62_400)
    expect(baseLoanForPoints(1400)).toBe(74_350)
    expect(baseLoanForPoints(1499)).toBe(74_350)
    expect(baseLoanForPoints(1500)).toBe(85_250)
    expect(baseLoanForPoints(1599)).toBe(85_250)
    expect(baseLoanForPoints(1600)).toBe(96_190)
    expect(baseLoanForPoints(1699)).toBe(96_190)
    expect(baseLoanForPoints(1700)).toBe(107_090)
    expect(baseLoanForPoints(1799)).toBe(107_090)
    expect(baseLoanForPoints(1800)).toBe(117_985)
    expect(baseLoanForPoints(1899)).toBe(117_985)
    expect(baseLoanForPoints(1900)).toBe(128_930)
    expect(baseLoanForPoints(1999)).toBe(128_930)
    expect(baseLoanForPoints(2000)).toBe(139_825)
    expect(baseLoanForPoints(2099)).toBe(139_825)
    expect(baseLoanForPoints(2100)).toBe(150_720)
    expect(baseLoanForPoints(2199)).toBe(150_720)
    expect(baseLoanForPoints(2200)).toBe(161_665)
    expect(baseLoanForPoints(5000)).toBe(161_665)
  })

  it('derives the indicative rate from the BOI average, capped at 3%', () => {
    expect(eligibilityRateFromAverage(3.4932307628664945)).toBe(2.99)
    expect(eligibilityRateFromAverage(3.5)).toBe(3)
    expect(eligibilityRateFromAverage(4.25)).toBe(ELIGIBILITY_RATE_CAP)
    expect(eligibilityRateFromAverage(2.1)).toBe(1.6)
    expect(eligibilityRateFromAverage(null)).toBeNull()
    expect(eligibilityRateFromAverage(undefined)).toBeNull()
    expect(eligibilityRateFromAverage(0)).toBeNull()
    expect(eligibilityRateFromAverage(Number.NaN)).toBeNull()
  })
})

describe('assessEligibility', () => {
  it('computes a hand-checked couple score and its bracket', () => {
    // 1 year married 250 + 1 child 350 + 2 siblings 100 + 3 siblings 150 = 850.
    const result = assessEligibility(coupleInput())
    expect(result.status).toBe('eligible')
    expect(result.points).toBe(850)
    expect(result.baseLoan).toBe(54_240)
    expect(result.reasons).toEqual([])
    expect(result.source?.url).toBe(
      'https://www.gov.il/he/pages/old_and_new_family_mortgage',
    )
    expect(result.source?.version).toBe('moch-2026-03-30')
  })

  it('computes a second hand-checked couple at the 1,700 bracket', () => {
    // 5 years 450 + 2 children 500 + 4 siblings 400 + 4 siblings 400 = 1,750.
    const result = assessEligibility(
      coupleInput({ yearsMarried: 5, children: 2, siblingsApplicant: 4, siblingsSpouse: 4 }),
    )
    expect(result.status).toBe('eligible')
    expect(result.points).toBe(1_750)
    expect(result.baseLoan).toBe(107_090)
  })

  it('gives a single-parent family the fixed 2,200 points', () => {
    const result = assessEligibility(
      coupleInput({ route: 'singleParent', yearsMarried: null, children: null, siblingsApplicant: null, siblingsSpouse: null }),
    )
    expect(result.status).toBe('eligible')
    expect(result.points).toBe(2_200)
    expect(result.baseLoan).toBe(161_665)
  })

  it('computes singles age plus siblings, with the 1,690 cap', () => {
    // Age 36 -> 500, 2 siblings -> 100, total 600 -> 54,240.
    const young = assessEligibility(singleInput())
    expect(young.status).toBe('eligible')
    expect(young.points).toBe(600)
    expect(young.baseLoan).toBe(54_240)

    // Age 48 -> 1,300, 10 siblings -> 850, total 2,150 but capped at 1,690.
    const capped = assessEligibility(singleInput({ age: 48, siblingsApplicant: 10 }))
    expect(capped.status).toBe('eligible')
    expect(capped.points).toBe(ELIGIBILITY_SINGLE_POINTS_CAP)
    expect(capped.baseLoan).toBe(96_190)
  })

  it('requires 599 points for a base loan and handles the boundary', () => {
    // Age 36 (500) + 1 sibling (50) = 550 -> below the minimum.
    const below = assessEligibility(
      singleInput({ age: 36, siblingsApplicant: 1, priorityArea: 'none' }),
    )
    expect(below.status).toBe('notEligible')
    expect(below.reasons).toContain('belowMinimumPoints')
    expect(below.points).toBe(550)
    expect(below.baseLoan).toBe(0)

    // Age 47 (1,250) + 0 siblings = 1,250 -> eligible.
    const above = assessEligibility(singleInput({ age: 47, siblingsApplicant: 0 }))
    expect(above.status).toBe('eligible')
    expect(above.points).toBe(1_250)
    expect(above.baseLoan).toBe(62_400)
    expect(ELIGIBILITY_MIN_POINTS).toBe(599)
  })

  it('handles the single age boundaries 20, 21, 29, 30 and 48', () => {
    expect(assessEligibility(singleInput({ age: 20 })).status).toBe('notEligible')

    const inArea = assessEligibility(
      singleInput({ age: 22, siblingsApplicant: 20, priorityArea: 'A' }),
    )
    // Age 22 -> 30; 20 siblings -> 650 + 14 * 50 = 1,350; total 1,380.
    expect(inArea.points).toBe(1_380)
    expect(inArea.status).toBe('eligible')
    expect(inArea.baseLoan).toBe(62_400)

    // Age 29 in area B with enough siblings is eligible; age 30+ is allowed
    // anywhere, but the points minimum still applies.
    expect(
      assessEligibility(singleInput({ age: 29, siblingsApplicant: 20, priorityArea: 'B' })).status,
    ).toBe('eligible')
    expect(assessEligibility(singleInput({ age: 30, priorityArea: 'none' })).status).toBe(
      'notEligible',
    )

    const outside = assessEligibility(singleInput({ age: 25, priorityArea: 'none' }))
    expect(outside.status).toBe('notEligible')
    expect(outside.reasons).toContain('singlePriorityNotMet')

    const unknownArea = assessEligibility(singleInput({ age: 25, priorityArea: 'unknown' }))
    expect(unknownArea.status).toBe('review')
    expect(unknownArea.reasons).toContain('singlePriorityUnknown')

    const tooOld = assessEligibility(singleInput({ age: 49, siblingsApplicant: 20 }))
    expect(tooOld.status).toBe('review')
    expect(tooOld.reasons).toContain('ageAbovePublishedTable')
    expect(tooOld.points).toBeNull()
  })

  it('never guesses from an unconfirmed declaration and blocks an unmet one', () => {
    expect(assessEligibility(coupleInput({ noHomeInLast10Years: null })).status).toBe(
      'incomplete',
    )
    expect(assessEligibility(coupleInput({ noHomeInLast10Years: false })).status).toBe(
      'notEligible',
    )
    expect(assessEligibility(coupleInput({ serviceCompleted: null })).status).toBe('incomplete')
    expect(assessEligibility(coupleInput({ serviceCompleted: false })).status).toBe('notEligible')
    expect(assessEligibility(coupleInput({ yearsMarried: null })).status).toBe('incomplete')
    expect(assessEligibility(coupleInput({ children: -1 })).status).toBe('incomplete')
    expect(assessEligibility(singleInput({ age: null })).status).toBe('incomplete')
    expect(assessEligibility(singleInput({ age: 36.5 })).status).toBe('incomplete')
  })

  it('sends unsupported routes for review instead of calculating them', () => {
    const result = assessEligibility(coupleInput({ route: 'other' }))
    expect(result.status).toBe('review')
    expect(result.reasons).toEqual(['unsupportedRoute'])
    expect(result.points).toBeNull()
    expect(result.baseLoan).toBeNull()
    expect(result.source).toBeNull()
  })

  it('flags priority-area cases for review without inventing the supplement', () => {
    const areaA = assessEligibility(coupleInput({ priorityArea: 'A' }))
    expect(areaA.notes).toContain('priorityAdditionNotCalculated')
    expect(areaA.status).toBe('eligible')
    expect(areaA.points).toBe(850)
    expect(areaA.baseLoan).toBe(54_240)

    // Under 599 points in a priority area may still get location support, so
    // the result is sent for review rather than rejected.
    const weak = assessEligibility(
      coupleInput({
        yearsMarried: 0,
        children: 0,
        siblingsApplicant: 0,
        siblingsSpouse: 0,
        priorityArea: 'A',
      }),
    )
    expect(weak.status).toBe('review')
    expect(weak.reasons).toContain('belowMinimumPointsReview')
    expect(weak.points).toBe(30)
  })

  it('keeps every numeric output finite', () => {
    const results = [
      assessEligibility(coupleInput()),
      assessEligibility(singleInput()),
      assessEligibility(coupleInput({ route: 'other' })),
      assessEligibility(coupleInput({ yearsMarried: Number.NaN })),
    ]
    for (const result of results) {
      if (result.points !== null) expect(Number.isFinite(result.points)).toBe(true)
      if (result.baseLoan !== null) expect(Number.isFinite(result.baseLoan)).toBe(true)
    }
  })
})

describe('createEligibilityAudit', () => {
  const result = assessEligibility(coupleInput())

  it('builds an auditable record with source, inputs and rate provenance', () => {
    const audit = createEligibilityAudit({
      result,
      ratePercent: 2.993,
      rateSource: 'boiAverage',
      boiAverageRate: 3.4932307628664945,
      boiAverageAsOf: '2026-12-14',
      checkedAt: '2026-12-20',
    })
    expect(audit).toEqual({
      rulesVersion: 'moch-2026-03-30',
      route: 'couple',
      sourceUrl: 'https://www.gov.il/he/pages/old_and_new_family_mortgage',
      sourceDate: '2026-03-30',
      checkedAt: '2026-12-20',
      inputs: {
        yearsMarried: 1,
        children: 1,
        siblingsApplicant: 2,
        siblingsSpouse: 3,
        priorityArea: 'none',
      },
      points: 850,
      baseLoan: 54_240,
      ratePercent: 2.99,
      rateSource: 'boiAverage',
      boiAverageRate: 3.49,
      boiAverageAsOf: '2026-12-14',
    })
  })

  it('accepts a rate typed from the certificate and rejects an invalid one', () => {
    const certificate = createEligibilityAudit({
      result,
      ratePercent: 2.72,
      rateSource: 'certificate',
      boiAverageRate: null,
      boiAverageAsOf: null,
      checkedAt: '2026-12-20',
    })
    expect(certificate?.rateSource).toBe('certificate')
    expect(certificate?.ratePercent).toBe(2.72)

    expect(
      createEligibilityAudit({
        result,
        ratePercent: 3.01,
        rateSource: 'certificate',
        boiAverageRate: null,
        boiAverageAsOf: null,
        checkedAt: '2026-12-20',
      }),
    ).toBeNull()
    expect(
      createEligibilityAudit({
        result: assessEligibility(coupleInput({ noHomeInLast10Years: false })),
        ratePercent: 2.72,
        rateSource: 'certificate',
        boiAverageRate: null,
        boiAverageAsOf: null,
        checkedAt: '2026-12-20',
      }),
    ).toBeNull()
    expect(
      createEligibilityAudit({
        result,
        ratePercent: 2.72,
        rateSource: 'certificate',
        boiAverageRate: null,
        boiAverageAsOf: null,
        checkedAt: '20/12/2026',
      }),
    ).toBeNull()
  })
})

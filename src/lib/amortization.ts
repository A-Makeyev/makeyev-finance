/**
 * Pure mortgage math - extracted from the legacy inline `getTrackResult`
 * (src/calculator.js:479-524) and the Bank of Israel compliance helpers.
 * Every formula, threshold and rounding behaviour is preserved verbatim;
 * see tests/unit/amortization.test.ts for golden values.
 */

/** Cap on tracks in one mix. Real quotes reach four; six leaves headroom
 * without letting a single mix become an unbounded form. */
export const MAX_TRACKS = 6
/** Scenarios on the compare page are capped separately from a mix's tracks:
 * compare up to three mixes at a time. */
export const MAX_MIXES = 3
/** Offers compared inside one saved refinance plan. This is its own limit:
 * four offers fit the offer strip, while compare keeps its separate cap. */
export const MAX_REFINANCE_OFFERS = 4
/** Cap on repeatable other-expense rows (feedback request). */
export const MAX_OTHER_EXPENSES = 3
export const MAX_YEARS = 30
/** Input cap on a track's annual interest percent - the rate field's max.
 * Same number as MAX_YEARS by coincidence; the two concepts are independent
 * (a term change must never move the rate cap or vice versa). */
export const MAX_RATE_PERCENT = 30
/** Default slider term on load and after reset (feedback request). */
export const DEFAULT_TERM_YEARS = 15
export const FALLBACK_INFLATION = 0.02
export const VARIABLE_SHARE_LIMIT = 2 / 3
export const VARIABLE_SHARE_EPSILON = 0.0001
export const PRIME_MARGIN = 1.5
/**
 * Offline fallback for the prime anchor: Bank of Israel key rate 3.25% plus
 * the fixed 1.5pp banking spread, in force since 2026-09-03 and confirmed at
 * the 2026-11-23 monetary decision. The live value is served by
 * GET /api/rates/prime; this is only used before that response arrives or
 * when the official feed is unreachable.
 * Source: https://www.boi.org.il/PublicApi/GetInterest
 */
export const FALLBACK_PRIME_RATE = 4.75
/** Date the fallback prime rate above was last confirmed by the Bank of Israel. */
export const FALLBACK_PRIME_AS_OF = '2026-11-23'
export const DTI_THRESHOLD = 0.5
export const DTI_ROUNDING_STEP = 500
/**
 * Default payment-to-income ceiling (from mortgage-advisor course material):
 * banks typically cap the mortgage payment at ~33% of the borrower's net
 * monthly income. Case-by-case in practice (20-40%), so the UI exposes it as
 * an adjustable setting - this is only the starting value.
 */
export const PTI_DEFAULT_THRESHOLD = 0.33
export const PTI_MIN_THRESHOLD = 0.2
export const PTI_MAX_THRESHOLD = 0.4
/** Rough buyer-side side costs (attorney, registration, surveyor) as a % of the
    effective property value - a common mid estimate in Israel (~1.5%, excluding
    purchase tax and agent commission). */
export const SIDE_COSTS_PERCENT = 1.5
/** Below this effective value no real home exists - capital, LTV and closing-cost
    estimates are meaningless noise (their ₪500 rounding / percent math would
    distort them, e.g. "3333%") and are omitted entirely. */
export const MIN_REAL_HOME_VALUE = 100_000
/** Input cap on the home price (שווי הנכס): no real transaction comes near
    it, and every derived figure (the loan mirror, the purchase tax, the
    equity split) only amplifies a typo past it. */
export const MAX_HOME_VALUE = 100_000_000
/** One purchase-tax (מס רכישה) bracket: value up to `upTo` (inclusive, or
    Infinity for the top bracket) is taxed at `rate` percent. */
export interface PurchaseTaxBracket {
  upTo: number
  rate: number
}

/** Purchase tax (מס רכישה) exemption cap for a first home - no tax up to this
    value (2025–2028 rates). */
export const FIRST_HOME_TAX_EXEMPTION_UP_TO = 1_978_745

/** Purchase-tax brackets for a single dwelling unit (דירה יחידה) - rates for
    purchases between 16.1.2025 and 15.1.2028: 0% up to ₪1,978,745, then
    3.5% / 5% / 8% / 10%. Review guard: PURCHASE_TAX_FIRST_HOME_VALID_THROUGH
    in src/lib/purchaseTaxExpiry.ts. */
export const PURCHASE_TAX_BRACKETS_FIRST_HOME: PurchaseTaxBracket[] = [
  { upTo: FIRST_HOME_TAX_EXEMPTION_UP_TO, rate: 0 },
  { upTo: 2_347_040, rate: 3.5 },
  { upTo: 6_055_070, rate: 5 },
  { upTo: 20_183_565, rate: 8 },
  { upTo: Infinity, rate: 10 },
]

/** Purchase-tax brackets for a second/additional dwelling (דירה נוספת) - paid
    from the first shekel: 8% up to ₪6,055,070, 10% above (2026 rates). These
    are a temporary order valid through 2027-02-10; review guard:
    PURCHASE_TAX_ADDITIONAL_VALID_THROUGH in src/lib/purchaseTaxExpiry.ts. */
export const PURCHASE_TAX_BRACKETS_ADDITIONAL: PurchaseTaxBracket[] = [
  { upTo: 6_055_070, rate: 8 },
  { upTo: Infinity, rate: 10 },
]

export const TRACK_TYPES = [
  'prime',
  'fixed',
  'variable5y',
  'variable',
  'fixedIndexed',
  'variableIndexed5y',
  'variableIndexed',
] as const
export type TrackType = (typeof TRACK_TYPES)[number]

/** Types exposed to the BoI variable-rate cap (legacy variableTrackTypes). */
export const VARIABLE_TRACK_TYPES: readonly TrackType[] = [
  'prime',
  'variable',
  'variable5y',
  'variableIndexed',
  'variableIndexed5y',
]

export type AmortizationMethod = 'spitzer' | 'equalPrincipal'

/**
 * What happens during a track's grace period:
 * - `interestOnly`: the borrower pays interest, principal stays flat;
 * - `fullDeferral`: nothing is paid and interest is capitalized into the
 *   balance (a bridge loan is this mode for its whole term).
 */
export const GRACE_MODES = ['interestOnly', 'fullDeferral'] as const
export type GraceMode = (typeof GRACE_MODES)[number]
export const DEFAULT_GRACE_MODE: GraceMode = 'interestOnly'

/**
 * Cadences exposed by the calculator's per-track reset selector: 1, 1.5, 2,
 * 2.5, 3, 4, 5, 7 and 10 years. 18 months is kept because bank quotes use it
 * even though it is not a standard menu item; 30 is the 2.5-year product.
 */
export const RESET_MONTH_OPTIONS = [12, 18, 24, 30, 36, 48, 60, 84, 120] as const

/**
 * The cadence a track type starts with. Prime follows the Bank of Israel
 * rate and fixed tracks never reset, so both carry 0; the named five-year
 * types carry 60 and the generic variable types update annually.
 */
export function defaultResetMonthsFor(type: TrackType): number {
  switch (type) {
    case 'variable5y':
    case 'variableIndexed5y':
      return 60
    case 'variable':
    case 'variableIndexed':
      return 12
    default:
      return 0
  }
}

/**
 * Clamp a cadence to a supported option. A type that does not reset keeps 0;
 * an unsupported value falls back to the type's own default instead of
 * inventing a calendar the bank does not sell.
 */
export function normalizeResetMonths(type: TrackType, resetMonths: number): number {
  const fallback = defaultResetMonthsFor(type)
  if (fallback === 0) return 0
  if (!Number.isFinite(resetMonths)) return fallback
  const rounded = Math.round(resetMonths)
  return (RESET_MONTH_OPTIONS as readonly number[]).includes(rounded) ? rounded : fallback
}

/** Clamp grace to the track's own term; negative/NaN means no grace. */
export function normalizeGraceMonths(graceMonths: number, termMonths: number): number {
  const max = Number.isFinite(termMonths) ? Math.max(0, Math.round(termMonths)) : 0
  if (!Number.isFinite(graceMonths)) return 0
  return Math.min(max, Math.max(0, Math.round(graceMonths)))
}

/** Only the two documented modes are accepted; anything else is interest-only. */
export function normalizeGraceMode(graceMode: GraceMode | string | undefined): GraceMode {
  return graceMode === 'fullDeferral' ? 'fullDeferral' : DEFAULT_GRACE_MODE
}

export type PropertyPurpose = 'first' | 'upgrade' | 'investment'

export const PURPOSE_LIMITS: Record<PropertyPurpose, { limit: number }> = {
  first: { limit: 75 },
  upgrade: { limit: 70 },
  investment: { limit: 50 },
}

/**
 * Offline fallback for the non-prime track-type defaults, from the Bank of
 * Israel Supervisor of Banks monthly housing-credit workbooks:
 *   n11a.xls (L11.1, CPI-indexed) and n11b.xls (L11.2, unindexed).
 * Reporting month 2026-11 (published 2026-12-13), checked 2026-12-31:
 *   fixed 4.780186..., variable 4.372268... (margin + anchor),
 *   fixedIndexed 3.350658..., variableIndexed 3.264510... (margin + anchor).
 * Rounded to two decimals. The live values are served by
 * GET /api/rates/defaults; this fallback is used before that response arrives
 * or when the official feed is unreachable. The workbooks publish one
 * variable column per segment, so variable and the 5-year variable share the
 * same default. Prime is not listed: it follows the live prime anchor.
 * Sources: https://www.boi.org.il/boi_files/Pikuah/n11a.xls and
 * https://www.boi.org.il/boi_files/Pikuah/n11b.xls, linked from
 * https://www.boi.org.il/roles/statistics/banking/housing_cred/xls_report
 */
export const DEFAULT_RATES_BY_TYPE: Omit<Record<TrackType, number>, 'prime'> = {
  fixed: 4.78,
  variable5y: 4.37,
  variable: 4.37,
  fixedIndexed: 3.35,
  variableIndexed5y: 3.26,
  variableIndexed: 3.26,
}

/** Reporting month of the fallback track-type defaults above, 'YYYY-MM'. */
export const FALLBACK_DEFAULT_RATES_AS_OF = '2026-11'

export type LiveDefaultRates = Partial<Record<Exclude<TrackType, 'prime'>, number>>

/**
 * Rate to seed a track with: the live prime anchor for prime tracks (falling
 * back to the verified fallback only when it is not available), otherwise the
 * live per-type default when supplied or the official fallback table. Shared
 * by the calculator and comparison stores so both pages seed the same number
 * for the same track type.
 */
export function defaultRateForType(
  type: TrackType,
  livePrimeRate: number | null = null,
  liveDefaultRates: LiveDefaultRates | null = null,
): number {
  if (type === 'prime') return livePrimeRate ?? FALLBACK_PRIME_RATE
  const live = liveDefaultRates?.[type]
  if (typeof live === 'number' && Number.isFinite(live) && live > 0 && live < 100) {
    return live
  }
  return DEFAULT_RATES_BY_TYPE[type]
}

export function isVariableType(type: TrackType): boolean {
  return VARIABLE_TRACK_TYPES.includes(type)
}

/**
 * The first track type that appears more than once in `types`, or null when
 * every type is distinct. A mix holds one track of each type - repeating a
 * type (e.g. two prime tracks) is rejected as an app rule, so this drives the
 * duplicate-type validation in both the calculator and the comparison.
 */
export function duplicateTrackType(types: readonly TrackType[]): TrackType | null {
  const seen = new Set<TrackType>()
  for (const type of types) {
    if (seen.has(type)) return type
    seen.add(type)
  }
  return null
}

/**
 * Preference order for a newly added track's type: the classic fixed/prime
 * pair first, then the remaining fixed-rate type (a third track then keeps a
 * variable-heavy mix under the 2/3 cap), then the variable types. Kept out of
 * TRACK_TYPES so the select's display order is untouched.
 */
const ADD_TRACK_TYPE_PREFERENCE: readonly TrackType[] = [
  'fixed',
  'prime',
  'fixedIndexed',
  'variable5y',
  'variable',
  'variableIndexed5y',
  'variableIndexed',
]

/**
 * The first preferred track type not present in `types`, or null when every
 * type is taken. Used to seed a newly added track with a type the mix does not
 * already hold, so adding a track never creates a duplicate.
 */
export function nextFreeTrackType(types: readonly TrackType[]): TrackType | null {
  const used = new Set(types)
  return ADD_TRACK_TYPE_PREFERENCE.find((type) => !used.has(type)) ?? null
}

export function isIndexedType(type: TrackType): boolean {
  return type.includes('Indexed')
}

export interface TrackComputationInput {
  principal: number
  years: number
  /**
   * Exact term in months. Overrides `years * 12` for schedules that start from
   * a remaining term that is not a whole number of years (a payoff statement's
   * "remaining payments"). Must be a positive integer when supplied.
   */
  termMonths?: number
  annualRatePercent: number
  type: TrackType
  method: AmortizationMethod
  annualInflation?: number
  /** Contractual reset cadence in months; 0 means no reset. Carried through
   * to the result so the prepayment projection can use it. */
  resetMonths?: number
  /** Grace months at the start of the term; 0 means no grace. */
  graceMonths?: number
  /** What happens during grace; defaults to interest-only. */
  graceMode?: GraceMode
  /**
   * 1-based month indices at which the annual rate steps by
   * `rateStepPercent` (e.g. [61, 121] for five-year resets). Omitted means
   * the rate never changes, so every existing caller keeps its old result.
   */
  rateResetMonths?: readonly number[]
  /**
   * Signed change in percentage points applied at EACH reset, cumulatively.
   * +1 means the second five-year block runs one point above the first, the
   * third two points above it, and so on. The stepped rate is floored at 0.
   */
  rateStepPercent?: number
  /**
   * Share of the opening principal left for one payment at maturity, in
   * percent. Omitted or 0 means a fully amortizing schedule; 100 is a full
   * balloon (interest only until maturity) and 0 < percent < 100 is a partial
   * balloon. A balloon is never inferred from grace, and grace plus a balloon
   * is unsupported, so that combination is refused instead of guessed.
   */
  balloonPercent?: number | null
  /**
   * Staged draws against `principal`, in 1-based payment months. Omitted means
   * the whole amount is disbursed at month 1, preserving every existing
   * result. An empty array means nothing is ever drawn, so payments are zero.
   * Interest and CPI are computed only on the drawn balance. A partial balloon
   * with staged draws has no defined split yet and is refused, like grace plus
   * balloon. On indexed tracks the real-principal split still uses the
   * plan-wide cumulative factor; it is not yet tracked per draw and must not be
   * presented as a per-draw breakdown.
   */
  disbursements?: readonly { monthIndex: number; amount: number }[]
}

export interface YearlyRow {
  year: number
  opening: number
  principal: number
  /**
   * CPI drift added to the balance during the year (the literal הצמדה).
   * Exactly 0 for non-indexed tracks. Reported on its own, never folded into
   * interest, so the two costs are not double-counted: each row still
   * satisfies `paid === principal + interest`, and over a fully amortizing
   * loan the principal column telescopes to the nominal loan plus the drift,
   * `sum(principal) === nominal principal + sum(indexation)`.
   */
  indexation: number
  /**
   * The part of this year's principal payment that covers the CPI drift, in
   * the same shekels as `principal` (0 for non-indexed tracks). This is the
   * repayment side of indexation, not another charge: `principal` is the full
   * principal payment, and `principal - principalIndexation` is the principal
   * repaid in real, CPI-adjusted terms. The two always sum back to `principal`,
   * and over a fully amortizing loan
   * `sum(principalIndexation) === totalIndexation`.
   */
  principalIndexation: number
  paid: number
  interest: number
  closing: number
}

/** One display row of a monthly schedule (aggregated per payment month). */
export interface MonthlyRow {
  /** Month index within the year, 1-12. */
  month: number
  /** Calendar year of the loan (1-based, same as YearlyRow.year). */
  year: number
  principal: number
  /** CPI drift added to the balance that month (0 for non-indexed tracks). */
  indexation: number
  /** The part of this month's principal payment that covers the CPI drift. */
  principalIndexation: number
  interest: number
  /**
   * Interest accrued but added to the balance instead of paid this month
   * (full-deferral grace only; 0 otherwise). It is already part of `interest`
   * and therefore of `totalInterest`, never a second charge.
   */
  capitalizedInterest: number
  paid: number
  closing: number
}

/**
 * One period's payment split for the composition charts.
 *
 * `indexation` is the CPI drift added to the balance in the same period (the
 * same figure the schedule's הצמדה column shows), not a second charge on top
 * of it. Subtracting it from the full principal payment gives the real
 * principal repaid, so the three components always reconcile:
 * `netPrincipal + indexation + interest === paid`.
 *
 * `netPrincipal` may be negative (a highly indexed, long-term loan can grow
 * faster than its principal payment early on). Callers must not clamp it: the
 * charts have to show the shortfall explicitly instead of hiding it.
 */
export interface PaymentComposition {
  netPrincipal: number
  indexation: number
  interest: number
}

/**
 * Splits one schedule row into the three components the composition charts
 * stack. Pure and shared by the calculator and compare charts so the two can
 * never define "קרן" differently.
 */
export function paymentComposition(
  row: Pick<YearlyRow, 'principal' | 'indexation' | 'interest'>,
): PaymentComposition {
  return {
    netPrincipal: row.principal - row.indexation,
    indexation: row.indexation,
    interest: row.interest,
  }
}

export interface TrackResult {
  firstPayment: number
  highestPayment: number
  totalPaid: number
  totalInterest: number
  /** Total CPI drift added to the debt over the life of the track (0 if not indexed). */
  totalIndexation: number
  yearlyRows: YearlyRow[]
  /** Per-month payment rows (same totals as yearlyRows, finer granularity). */
  monthlyRows: MonthlyRow[]
  type: TrackType
  years: number
  principal: number
  isVariable: boolean
  isIndexed: boolean
  method: AmortizationMethod
  /** Total repaid ÷ nominal principal (e.g. 1.0617 = ₪1.0617 repaid per ₪1 borrowed). */
  paybackRatio: number
  /** Annual rate (percent, e.g. 4.5), carried through for the aggregate rate-helpers. */
  annualRatePercent: number
  /** Contractual reset cadence in months; 0 means no reset. */
  resetMonths: number
  /** Grace months applied at the start of the term (0 means none). */
  graceMonths: number
  graceMode: GraceMode
  /**
   * The first payment that actually repays principal. Equals `firstPayment`
   * without grace; during interest-only grace it is the first post-grace
   * payment, and for a full-term deferral it is the maturity bullet. This is
   * the figure affordability checks should use, not a zero grace payment.
   */
  firstAmortizingPayment: number
  /** Interest capitalized into the balance during full-deferral grace. */
  totalCapitalizedInterest: number
  /** The balloon share applied (0-100; 0 means a fully amortizing schedule). */
  balloonPercent: number
  /** Principal still due as one payment at maturity (0 without a balloon). */
  balloonAmount: number
}

/**
 * Legacy validity gate (calculator.js:491): invalid inputs yield `null` and
 * the track is excluded from aggregation while still counted as "entered".
 */
export function computeTrackResult(input: TrackComputationInput): TrackResult | null {
  const { principal, years, annualRatePercent, type, method } = input
  const months = input.termMonths ?? years * 12
  if (
    !Number.isFinite(principal) ||
    principal <= 0 ||
    !Number.isFinite(months) ||
    !Number.isInteger(months) ||
    months <= 0 ||
    months > MAX_YEARS * 12 ||
    !Number.isFinite(annualRatePercent) ||
    annualRatePercent < 0
  ) {
    return null
  }

  const inflationRate = input.annualInflation ?? FALLBACK_INFLATION
  let monthlyRate = annualRatePercent / 100 / 12
  const monthlyInflation = Math.pow(1 + inflationRate, 1 / 12)
  const graceMonths = normalizeGraceMonths(input.graceMonths ?? 0, months)
  const graceMode = normalizeGraceMode(input.graceMode)
  // A balloon is a repayment structure for an ordinary term. Combining it
  // with grace has no defined interaction yet, and quietly picking one would
  // move real money, so the track is refused as invalid until it is resolved.
  const rawBalloonPercent = input.balloonPercent ?? 0
  if (
    !Number.isFinite(rawBalloonPercent) ||
    rawBalloonPercent < 0 ||
    rawBalloonPercent > 100 ||
    (rawBalloonPercent > 0 && graceMonths > 0)
  ) {
    return null
  }
  const balloonPercent = rawBalloonPercent
  const balloonNominal = (principal * balloonPercent) / 100
  const stagedDraws = input.disbursements
  let drawsByMonth: Map<number, number> | null = null
  let totalDrawn = principal
  if (stagedDraws) {
    const valid = stagedDraws.every(
      (draw) =>
        Number.isInteger(draw.monthIndex) &&
        draw.monthIndex >= 1 &&
        draw.monthIndex <= months &&
        Number.isFinite(draw.amount) &&
        draw.amount > 0,
    )
    const drawn = stagedDraws.reduce((sum, draw) => sum + draw.amount, 0)
    if (!valid || drawn > principal + 0.005) return null
    // A partial balloon would have to split each later draw between amortizing
    // and balloon principal. That rule is not defined yet, so refuse it
    // instead of inventing one. A full balloon is unambiguous: all drawn
    // principal is due at maturity.
    if (balloonPercent > 0 && balloonPercent < 100) return null
    drawsByMonth = new Map<number, number>()
    for (const draw of stagedDraws) {
      drawsByMonth.set(
        draw.monthIndex,
        (drawsByMonth.get(draw.monthIndex) ?? 0) + draw.amount,
      )
    }
    totalDrawn = drawn
  }
  const resetCadence = normalizeResetMonths(type, input.resetMonths ?? defaultResetMonthsFor(type))
  // Reset steps: `nextResetIndex` walks the sorted reset months once, so the
  // monthly loop stays O(months) even on a 30-year schedule.
  const rateResets = input.rateResetMonths ?? []
  const rateStepPercent = input.rateStepPercent ?? 0
  let nextResetIndex = 0

  let balance = stagedDraws ? 0 : principal
  let totalPaid = 0
  let totalInterest = 0
  let totalIndexation = 0
  let totalCapitalizedInterest = 0
  let firstPayment = 0
  let firstAmortizingPayment = 0
  let highestPayment = 0
  let indexFactor = 1
  const yearlyRows: YearlyRow[] = []
  const monthlyRows: MonthlyRow[] = []
  let yearOpening = balance
  let yearPrincipal = 0
  let yearPrincipalIndexation = 0
  let yearPaid = 0
  let yearInterest = 0
  let yearIndexation = 0

  for (let month = 1; month <= months; month++) {
    // Draws land at the start of their month, before indexation, interest and
    // any scheduled principal, so only money already disbursed accrues cost.
    const drawThisMonth = drawsByMonth?.get(month) ?? 0
    if (drawThisMonth > 0) balance += drawThisMonth
    // The first year's opening is the balance after month 1's draw, so a
    // fully drawn staged loan reports the same opening as an ordinary one.
    if (month === 1) yearOpening = balance

    // A reset changes the rate from its month onward (month 61 starts the
    // second five-year block). The stepped rate is cumulative and floored at
    // zero, so a -1pp scenario can never produce a negative rate.
    if (rateStepPercent !== 0) {
      while (nextResetIndex < rateResets.length && month >= rateResets[nextResetIndex]) {
        nextResetIndex++
      }
      if (nextResetIndex > 0) {
        const steppedPercent = annualRatePercent + nextResetIndex * rateStepPercent
        monthlyRate = Math.max(0, steppedPercent) / 100 / 12
      }
    }

    // CPI-indexed balances inflate month-over-month starting month 2. The
    // amount the index adds to the debt is the month's הצמדה - captured here
    // and reported on its own, never folded into interest or principal.
    let indexation = 0
    if (isIndexedType(type) && month > 1) {
      indexFactor *= monthlyInflation
      const beforeInflation = balance
      balance *= monthlyInflation
      indexation = balance - beforeInflation
    }

    const inGrace = month <= graceMonths
    const interest = balance * monthlyRate
    let principalPart = 0
    let payment = 0
    let capitalizedInterest = 0

    if (inGrace) {
      if (graceMode === 'interestOnly') {
        // Interest is paid, principal stays flat.
        payment = interest
      } else {
        // Nothing is paid; interest joins the balance and is repaid later.
        capitalizedInterest = interest
        balance += capitalizedInterest
      }
      // A grace that runs to maturity ends in one bullet. The final month is
      // the amortizing month even though it is still inside the grace window.
      if (month === months) {
        principalPart = balance
        payment = graceMode === 'interestOnly' ? principalPart + interest : principalPart
      }
    } else if (balloonPercent > 0) {
      // The balloon share is carried, not amortized: the rest of the balance
      // is repaid over the term by the chosen method, while the balloon share
      // keeps paying interest and (on an indexed track) drifts with the CPI.
      // Computing the scheduled principal from the amortizing share alone
      // makes that share land on zero at maturity by construction, and the
      // final period settles whatever is left, with the balloon reported on
      // its own instead of as amortized principal.
      const amortizingBalance = Math.max(0, balance - balloonNominal * indexFactor)
      const remaining = months - month + 1
      if (month === months) {
        // The last period pays the balloon remainder and absorbs rounding.
        principalPart = balance
        payment = principalPart + interest
      } else if (method === 'equalPrincipal') {
        principalPart = amortizingBalance / remaining
        payment = principalPart + interest
      } else if (monthlyRate === 0) {
        principalPart = amortizingBalance / remaining
        payment = principalPart + interest
      } else {
        const amortizingInterest = amortizingBalance * monthlyRate
        const amortizingPayment =
          (amortizingBalance * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -remaining))
        principalPart = amortizingPayment - amortizingInterest
        payment = principalPart + interest
      }
    } else {
      const remaining = months - month + 1
      if (method === 'equalPrincipal') {
        // Spread the remaining real principal over the months that actually
        // amortize, so a grace period does not leave a balloon behind.
        principalPart = balance / remaining
        payment = principalPart + interest
      } else {
        payment =
          monthlyRate === 0
            ? balance / remaining
            : (balance * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -remaining))
        principalPart = payment - interest
      }
    }
    if (month === 1) firstPayment = payment
    if (principalPart > 0 && firstAmortizingPayment === 0) firstAmortizingPayment = payment
    highestPayment = Math.max(highestPayment, payment)

    // Split the principal payment into the real principal and the part that
    // covers CPI. With F the cumulative inflation factor, the real balance
    // falls by principalPart / F, so the two components always sum back to
    // principalPart. Summed over the life, the indexation component equals the
    // CPI drift that `indexation` reports: the principal column telescopes to
    // nominal principal + drift, and the real component telescopes to nominal
    // principal. Non-indexed loans have F = 1 and therefore 0 here.
    const realPrincipalPart = principalPart / indexFactor
    const principalIndexation = principalPart - realPrincipalPart

    balance = Math.max(0, balance - principalPart)
    totalPaid += payment
    totalInterest += interest
    totalCapitalizedInterest += capitalizedInterest
    totalIndexation += indexation
    yearPrincipal += principalPart
    yearPrincipalIndexation += principalIndexation
    yearPaid += payment
    yearInterest += interest
    yearIndexation += indexation

    // Record the per-month row (monthly schedule view). During a full
    // deferral the month's interest is capitalized rather than paid, so the
    // paid-interest field stays 0 and the capitalized figure carries it.
    monthlyRows.push({
      month: ((month - 1) % 12) + 1,
      year: Math.ceil(month / 12),
      principal: principalPart,
      indexation,
      principalIndexation,
      interest: graceMode === 'fullDeferral' && inGrace ? 0 : interest,
      capitalizedInterest,
      paid: payment,
      closing: balance,
    })

    if (month % 12 === 0 || month === months) {
      yearlyRows.push({
        year: Math.ceil(month / 12),
        opening: yearOpening,
        principal: yearPrincipal,
        indexation: yearIndexation,
        principalIndexation: yearPrincipalIndexation,
        paid: yearPaid,
        interest: yearInterest,
        closing: balance,
      })
      yearOpening = balance
      yearPrincipal = 0
      yearPrincipalIndexation = 0
      yearPaid = 0
      yearInterest = 0
      yearIndexation = 0
    }
  }

  return {
    firstPayment,
    highestPayment,
    totalPaid,
    totalInterest,
    totalIndexation,
    yearlyRows,
    monthlyRows,
    type,
    years: months / 12,
    principal,
    isVariable: isVariableType(type),
    isIndexed: isIndexedType(type),
    method,
    paybackRatio: totalPaid / principal,
    annualRatePercent,
    resetMonths: resetCadence,
    graceMonths,
    graceMode,
    firstAmortizingPayment,
    totalCapitalizedInterest,
    balloonPercent,
    balloonAmount:
      balloonPercent > 0
        ? stagedDraws
          ? (balloonNominal * totalDrawn * indexFactor) / principal
          : balloonNominal * indexFactor
        : 0,
  }
}

export interface TotalsSummary {
  firstPayment: number
  highestPayment: number
  totalPaid: number
  totalInterest: number
  /** Total CPI drift across the entered tracks (0 when none is indexed). */
  totalIndexation: number
}

export const EMPTY_TOTALS: TotalsSummary = {
  firstPayment: 0,
  highestPayment: 0,
  totalPaid: 0,
  totalInterest: 0,
  totalIndexation: 0,
}

export function sumTotals(results: TrackResult[]): TotalsSummary {
  return results.reduce<TotalsSummary>(
    (sum, result) => ({
      firstPayment: sum.firstPayment + result.firstPayment,
      highestPayment: sum.highestPayment + result.highestPayment,
      totalPaid: sum.totalPaid + result.totalPaid,
      totalInterest: sum.totalInterest + result.totalInterest,
      totalIndexation: sum.totalIndexation + result.totalIndexation,
    }),
    EMPTY_TOTALS,
  )
}

/**
 * Unweighted average of the entered tracks' annual interest rates (percent).
 * Each track counts equally regardless of its loan amount (parity with the
 * reference sheet's average; see the weighted alternative below).
 */
export function averageInterestRate(results: TrackResult[]): number {
  if (!results.length) return 0
  const total = results.reduce((sum, result) => sum + result.annualRatePercent, 0)
  return total / results.length
}

/**
 * Loan-amount-weighted average annual interest rate (percent) - the blended
 * cost of the portfolio. A ₪10,000 track at 1% and a ₪300,000 track at 3%
 * average to 2% unweighted, but ≈2.94% when weighted by amount.
 */
export function calculateWeightedAvgInterestRate(results: TrackResult[]): number {
  const totalLoan = results.reduce((sum, result) => sum + result.principal, 0)
  if (totalLoan <= 0) return 0
  const weightedSum = results.reduce(
    (sum, result) => sum + result.principal * result.annualRatePercent,
    0,
  )
  return weightedSum / totalLoan
}

/**
 * Stress test: the combined first payment if every variable-rate track's
 * annual rate rose by `bumpPercent` percentage points (prime included);
 * fixed-rate tracks keep their payment. Exposes the monthly-payment
 * sensitivity to prime/variable moves in one number.
 */
export function firstPaymentWithRateBump(
  results: TrackResult[],
  bumpPercent: number,
  annualInflation: number = FALLBACK_INFLATION,
): number {
  return results.reduce((sum, result) => {
    if (!result.isVariable) return sum + result.firstPayment
    const stressed = computeTrackResult({
      principal: result.principal,
      years: result.years,
      annualRatePercent: result.annualRatePercent + bumpPercent,
      type: result.type,
      method: result.method,
      annualInflation,
      resetMonths: result.resetMonths,
      graceMonths: result.graceMonths,
      graceMode: result.graceMode,
      balloonPercent: result.balloonPercent,
    })
    return sum + (stressed?.firstPayment ?? 0)
  }, 0)
}

/**
 * Interest share (%) of everything repaid during the first five years -
 * annuity mechanics in aggregate: early payments are mostly interest, so
 * this stays high even years into the loan.
 */
export function first5yInterestShare(results: TrackResult[]): number {
  let interest = 0
  let paid = 0
  for (const result of results) {
    for (const row of result.yearlyRows) {
      if (row.year > 5) break
      interest += row.interest
      paid += row.paid
    }
  }
  return paid > 0 ? (interest / paid) * 100 : 0
}

/**
 * Normalized first payment per ₪100,000 borrowed - a scale-free number for
 * comparing offers and mixes regardless of total loan size.
 */
export function paymentPer100k(results: TrackResult[]): number {
  const totalPrincipal = results.reduce((sum, result) => sum + result.principal, 0)
  if (totalPrincipal <= 0) return 0
  const firstPayment = results.reduce((sum, result) => sum + result.firstPayment, 0)
  return firstPayment / (totalPrincipal / 100_000)
}

/** Average payback ratio (total repaid ÷ principal) across the entered tracks. */
export function averagePaybackRatio(results: TrackResult[]): number {
  if (!results.length) return 0
  const total = results.reduce((sum, result) => sum + result.paybackRatio, 0)
  return total / results.length
}

/**
 * Effective annual rate (EAR) implied by a monthly compounding of a nominal
 * annual rate (%) - `(1 + nominal/12)^12 − 1`, returned in percent. Always ≥
 * the nominal rate; used to compare offers apples-to-apples across banks.
 */
export function effectiveAnnualRatePercent(nominalRatePercent: number): number {
  if (!Number.isFinite(nominalRatePercent) || nominalRatePercent < 0) return 0
  const monthly = nominalRatePercent / 100 / 12
  return (Math.pow(1 + monthly, 12) - 1) * 100
}

export type CombinedScheduleRow = YearlyRow

/** Combines per-track yearly rows into a single schedule (missing years filtered). */
export function combineSchedules(results: TrackResult[]): CombinedScheduleRow[] {
  const scheduleYears = Math.max(...results.map((result) => result.yearlyRows.length))
  const combined: CombinedScheduleRow[] = []
  for (let index = 0; index < scheduleYears; index++) {
    const rows = results.map((result) => result.yearlyRows[index]).filter(Boolean)
    combined.push({
      year: index + 1,
      opening: rows.reduce((sum, row) => sum + row.opening, 0),
      principal: rows.reduce((sum, row) => sum + row.principal, 0),
      indexation: rows.reduce((sum, row) => sum + row.indexation, 0),
      principalIndexation: rows.reduce((sum, row) => sum + row.principalIndexation, 0),
      paid: rows.reduce((sum, row) => sum + row.paid, 0),
      interest: rows.reduce((sum, row) => sum + row.interest, 0),
      closing: rows.reduce((sum, row) => sum + row.closing, 0),
    })
  }
  return combined
}

/** One display row of the combined monthly schedule (all tracks together). */
export interface CombinedMonthlyRow {
  year: number
  /** Month within that year, 1-12. */
  month: number
  principal: number
  /** CPI drift added to the combined balance that month (0 if none indexed). */
  indexation: number
  /** The part of the combined principal payment that covers CPI. */
  principalIndexation: number
  interest: number
  /** Interest capitalized into the combined balance that month. */
  capitalizedInterest: number
  paid: number
  closing: number
}

/**
 * Combines per-track monthly rows into a single monthly schedule (missing
 * months filtered). Mirrors combineSchedules but at month granularity, so
 * the schedule table can render a month-by-month view.
 */
export function combineMonthlySchedules(results: TrackResult[]): CombinedMonthlyRow[] {
  if (!results.length) return []
  const scheduleMonths = Math.max(...results.map((result) => result.monthlyRows.length))
  const combined: CombinedMonthlyRow[] = []
  for (let index = 0; index < scheduleMonths; index++) {
    const rows = results.map((result) => result.monthlyRows[index]).filter(Boolean)
    if (!rows.length) continue
    combined.push({
      year: rows[0].year,
      month: rows[0].month,
      principal: rows.reduce((sum, row) => sum + row.principal, 0),
      indexation: rows.reduce((sum, row) => sum + row.indexation, 0),
      principalIndexation: rows.reduce((sum, row) => sum + row.principalIndexation, 0),
      paid: rows.reduce((sum, row) => sum + row.paid, 0),
      interest: rows.reduce((sum, row) => sum + row.interest, 0),
      capitalizedInterest: rows.reduce((sum, row) => sum + row.capitalizedInterest, 0),
      closing: rows.reduce((sum, row) => sum + row.closing, 0),
    })
  }
  return combined
}

/**
 * The 1-based year in which the combined monthly payment peaks, read from the
 * same series the schedule renders. Ties keep the earliest year, and a step
 * must clear a relative tolerance to count: a constant payment drifts by float
 * noise over a long schedule, and a flat loan must not be reported as peaking
 * in its final year. An empty series yields 0; a mix whose payment never rises
 * (all-fixed, or an equal-principal schedule) peaks in year 1.
 */
export function peakPaymentYear(rows: CombinedMonthlyRow[]): number {
  let peakYear = 0
  let peakPayment = -Infinity
  for (const row of rows) {
    if (row.paid > peakPayment * (1 + 1e-9)) {
      peakPayment = row.paid
      peakYear = row.year
    }
  }
  return peakYear
}

/** One display row of a single track's yearly schedule. */
export interface TrackScheduleRow {
  year: number
  /** Sum of the 12 monthly payments in that year (the "annual payment"). */
  paid: number
  principal: number
  /** CPI drift added to the balance during the year (0 for non-indexed tracks). */
  indexation: number
  /** The part of this year's principal payment that covers the CPI drift. */
  principalIndexation: number
  interest: number
  balance: number
  /** The track's flat lifetime payback ratio (total repaid ÷ principal). */
  paybackRatio: number
}

/**
 * Derives a single track's per-track yearly schedule, stamping the track's
 * lifetime payback ratio (total repaid ÷ principal) onto every row.
 */
export function buildTrackScheduleRows(result: TrackResult): TrackScheduleRow[] {
  return result.yearlyRows.map((row) => ({
    year: row.year,
    paid: row.paid,
    principal: row.principal,
    indexation: row.indexation,
    principalIndexation: row.principalIndexation,
    interest: row.interest,
    balance: row.closing,
    paybackRatio: result.paybackRatio,
  }))
}

// ---------------------------------------------------------------------------
// Bank of Israel regulatory limits
// ---------------------------------------------------------------------------

export interface CapitalAssessment {
  percent: number
  requiredPercent: number
  state: 'bad' | 'good' | 'neutral'
}

/** Legacy "equity note" logic, now user-facing "capital" (capital > 0 only). */
export function assessCapital(
  capital: number,
  propertyValue: number,
  loanAmount: number,
  purpose: PropertyPurpose,
): CapitalAssessment | null {
  if (capital <= 0) return null
  const effectiveValue = propertyValue > 0 ? propertyValue : loanAmount + capital
  if (effectiveValue < MIN_REAL_HOME_VALUE) return null
  const percent = Math.round((capital / effectiveValue) * 100)
  const requiredPercent = 100 - PURPOSE_LIMITS[purpose].limit
  const state: CapitalAssessment['state'] =
    percent < requiredPercent ? 'bad' : percent >= requiredPercent + 15 ? 'good' : 'neutral'
  return { percent, requiredPercent, state }
}

export interface LtvWarning {
  percentRounded: number
  /** Precise (unrounded) financing ratio, for non-contradictory warnings. */
  percent: number
  limit: number
  effectiveValue: number
  maxLoan: number
  purpose: PropertyPurpose
}

/** LTV check triggers above limit + 0.01 tolerance (legacy calculator.js:364). */
export function assessLtv(
  loanAmount: number,
  propertyValue: number,
  capital: number,
  purpose: PropertyPurpose,
): LtvWarning | null {
  if (propertyValue <= 0 && capital <= 0) return null
  const effectiveValue = propertyValue > 0 ? propertyValue : loanAmount + capital
  if (effectiveValue < MIN_REAL_HOME_VALUE) return null
  const ltv = (loanAmount / effectiveValue) * 100
  const limit = PURPOSE_LIMITS[purpose].limit
  if (!(ltv > limit + 0.01)) return null
  return {
    percentRounded: Math.round(ltv),
    percent: ltv,
    limit,
    effectiveValue,
    // Legacy behavior: floor the maximum loan to whole shekels (not thousands)
    // ~ 1,000,500 at 50% gives 500,250. The old /1000 * 1000 before the floor
    // was a no-op; simplified without changing the result.
    maxLoan: Math.max(0, Math.floor((effectiveValue * limit) / 100)),
    purpose,
  }
}

export interface DtiWarning {
  payment: number
  minIncome: number
  shortfallPercent: number
}

/** Suggested minimum income: ceil(payment·2 / 500)·500 (legacy). */
export function suggestedMinimumIncome(firstMonthPayment: number): number {
  return Math.ceil((firstMonthPayment * 2) / DTI_ROUNDING_STEP) * DTI_ROUNDING_STEP
}

/**
 * Minimum monthly income so the ceiling allowance (the PTI share of income,
 * minus the listed liabilities) covers the mortgage's first payment: payment
 * plus the liabilities, divided by the ceiling, rounded up to ₪500. Mirrors
 * allowedMonthlyPayment, so the income field's hint and the allowance summary
 * line can never disagree: typing the hinted income makes the allowance cover
 * the payment.
 */
export function suggestedIncomeForAllowance(
  firstMonthPayment: number,
  monthlyLiabilities: number = 0,
  thresholdPercent: number = PTI_DEFAULT_THRESHOLD * 100,
): number | null {
  if (!Number.isFinite(firstMonthPayment) || firstMonthPayment <= 0) return null
  const liabilities = Number.isFinite(monthlyLiabilities) ? Math.max(0, monthlyLiabilities) : 0
  const percent =
    Number.isFinite(thresholdPercent) && thresholdPercent > 0
      ? thresholdPercent
      : PTI_DEFAULT_THRESHOLD * 100
  return (
    Math.ceil((firstMonthPayment + liabilities) / (percent / 100) / DTI_ROUNDING_STEP) *
    DTI_ROUNDING_STEP
  )
}

/**
 * Required initial capital (הון עצמי) for a purchase: the gap between the
 * maximum financed share (100 − purpose limit) and the effective property
 * value. Mirrors assessCapital's effectiveValue (property else loan+capital).
 */
/**
 * Which purchase-tax brackets apply: a first home, or a home improver
 * (משפר דיור) who commits to selling the old home, is taxed like a single
 * dwelling; an investment/second home pays the additional-dwelling brackets.
 */
export function purchaseTaxBrackets(purpose: PropertyPurpose): PurchaseTaxBracket[] {
  return purpose === 'investment'
    ? PURCHASE_TAX_BRACKETS_ADDITIONAL
    : PURCHASE_TAX_BRACKETS_FIRST_HOME
}

/** Progressive purchase tax (מס רכישה) for the value, per the bracket set. */
export function computePurchaseTax(value: number, purpose: PropertyPurpose): number {
  let tax = 0
  let previous = 0
  for (const bracket of purchaseTaxBrackets(purpose)) {
    const upper = Math.min(bracket.upTo, value)
    if (upper > previous) {
      tax += ((upper - previous) * bracket.rate) / 100
      previous = upper
    }
    if (value <= bracket.upTo) break
  }
  return tax
}

/** The closing-cost estimate rounds every figure up to the nearest ₪500. */
function roundUpTo500(value: number): number {
  return Math.ceil(value / 500) * 500
}

/** One row of the purchase-tax ladder: a bracket and the amounts it carries. */
export interface PurchaseTaxBreakdownRow {
  /** Marginal rate percent for this bracket (0 for the exempt band). */
  rate: number
  /** Value at which this bracket starts (0 for the first bracket). */
  from: number
  /** Bracket cap - the value it applies up to (Infinity for the top one). */
  to: number
  /**
   * The part of THIS value that lands in the bracket (the whole band is
   * from..to; only the part the value fills shows here).
   */
  taxable: number
  /** Exact tax that amount carries, unrounded. */
  tax: number
  /** `tax` rounded to the nearest ₪ - the figure the ladder displays. */
  taxDisplay: number
  /** True for the single band the value falls into (the last one it reaches). */
  isCurrent: boolean
  /**
   * True once the value reaches the band (it starts below the value): the
   * display fills the band's amounts; an unreached band displays dashes.
   */
  reached: boolean
}

export interface PurchaseTaxBreakdown {
  rows: PurchaseTaxBreakdownRow[]
  /** The value's exact tax - the figure the 💡 line and total row show. */
  estimate: number
}

/**
 * The purchase-tax ladder for a value: every bracket of the purpose's set
 * (0% up to ₪1,978,745, then 3.5% / 5% / 8% / 10% for a single dwelling;
 * 8% / 10% for an additional one), each row quoting the part of THIS value
 * that lands in the band and the tax it carries - so the reached rows sum to
 * the exact tax, the same figure `estimate` carries and the summary's 💡 line
 * shows. The band the value falls into is flagged `isCurrent`; a row is
 * flagged `reached` once the value enters its band (the display fills its
 * amounts only then, dashes above).
 * Returns null without a positive value.
 */
export function purchaseTaxBreakdown(
  value: number,
  purpose: PropertyPurpose,
): PurchaseTaxBreakdown | null {
  if (!(value > 0)) return null
  const brackets = purchaseTaxBrackets(purpose)
  const rows = brackets.map((bracket, index) => {
    const from = index === 0 ? 0 : brackets[index - 1].upTo
    const to = bracket.upTo
    // The slice of the value this bracket actually taxes: from the bracket's
    // start up to whichever ends first, the bracket cap or the value itself.
    const taxable = Math.max(0, Math.min(value, to) - from)
    const tax = (taxable * bracket.rate) / 100
    return {
      rate: bracket.rate,
      from,
      to,
      taxable,
      tax,
      taxDisplay: Math.round(tax),
      isCurrent: false,
      reached: value > from,
    }
  })
  // The value's band is the last bracket that starts below the value.
  let currentIndex = -1
  rows.forEach((row, index) => {
    if (value > row.from) currentIndex = index
  })
  if (currentIndex >= 0) rows[currentIndex].isCurrent = true
  return {
    rows,
    estimate: computePurchaseTax(value, purpose),
  }
}

export interface ClosingCostsEstimate {
  /** Side costs excluding purchase tax (attorney, registration, surveyor). */
  sideCosts: number
  /** Purchase tax - progressive brackets: 0/3.5/5/8/10% first home, 8/10% second home. */
  purchaseTax: number
  /** sideCosts + purchaseTax. */
  total: number
  sideCostsPercent: number
  /** Effective (average) tax rate on the total value, for display. */
  purchaseTaxPercent: number
}

/**
 * Buyer-side closing-cost estimate for the effective property value. Side
 * costs (attorney, registration, surveyor) round up to the nearest ₪500 as a
 * rough buffer; the purchase tax is quoted exact - a legal figure computed
 * from the brackets, not a guess - so the ladder and the summary line agree
 * with it to the shekel. A first home pays 0% up to ₪1,978,745 and 3.5%+
 * above; a second home and beyond pays 8% from the first shekel. Returns
 * null when no effective value is known.
 */
export function estimateClosingCosts(
  propertyValue: number,
  loanAmount: number,
  capital: number,
  purpose: PropertyPurpose,
): ClosingCostsEstimate | null {
  const effectiveValue = propertyValue > 0 ? propertyValue : loanAmount + capital
  // No value basis, no estimate. Any positive value gets one - the user asked
  // for the estimates to behave the same below the ~₪100k "real home" line
  // (safe: the tax brackets cap at 10%, so percents cannot distort there).
  if (effectiveValue <= 0) return null
  const sideCostsPercent = SIDE_COSTS_PERCENT
  // The tax is a bracket computation, not an estimate: no ₪500 ceiling.
  const purchaseTax = computePurchaseTax(effectiveValue, purpose)
  const purchaseTaxPercent = (purchaseTax / effectiveValue) * 100
  const sideCosts = roundUpTo500((sideCostsPercent / 100) * effectiveValue)
  return {
    sideCosts,
    purchaseTax,
    total: sideCosts + purchaseTax,
    sideCostsPercent,
    purchaseTaxPercent,
  }
}

// ---------------------------------------------------------------------------
// Transaction costs (realtor, lawyer, appraiser) - market norms, not law
// ---------------------------------------------------------------------------

/**
 * VAT (מע"מ) on professional services. Legislative rate, effective 1.1.2025
 * (raised from 17%), still 18% in 2026 - update when the law changes, never
 * fetched live. Market-norm fees below are quoted before VAT.
 */
export const VAT_RATE = 0.18

/**
 * Market-norm defaults for the transaction-cost estimate. Unlike the
 * purchase-tax brackets and financing limits these are NOT regulated - they
 * are editable starting values labeled "typical" in the UI, not exact
 * figures.
 */
export const DEFAULT_REALTOR_PERCENT = 2
export const DEFAULT_LAWYER_PERCENT = 0.5
/** Common floor regardless of the percent (before VAT). */
export const LAWYER_MINIMUM_FEE = 6000
/** Flat fee - appraisers price per property, not per shekel borrowed.
 *  Historical market default; the estimate now counts שמאי only when typed,
 *  so a blank field means "no appraiser" rather than this value. */
export const DEFAULT_APPRAISER_FEE = 3000

/** Adds VAT to a pre-tax amount. */
function withVat(amount: number): number {
  return amount * (1 + VAT_RATE)
}

/**
 * Lawyer fee (before VAT): the higher of percent-based and the common
 * minimum. A cleared percent (0) falls back to the minimum so an empty
 * lawyer field still shows a realistic floor estimate.
 */
export function lawyerFee(propertyValue: number, percent: number): number {
  if (propertyValue <= 0) return 0
  return Math.max((percent / 100) * propertyValue, LAWYER_MINIMUM_FEE)
}

/**
 * Per-property transaction-cost line items (realtor / lawyer / appraiser).
 * The `realtor` / `lawyer` / `appraiser` fields carry VAT; the `*PreVat`
 * fields are the raw quoted amounts before VAT.
 */
export interface TransactionCostsEstimate {
  realtor: number
  lawyer: number
  appraiser: number
  /** Planned renovation budget (שיפוצים) - entered VAT-inclusive, unlike the
      pre-VAT percent fees, so the number the user types is the cash needed. */
  renovations: number
  realtorPreVat: number
  lawyerPreVat: number
  appraiserPreVat: number
  total: number
}

/**
 * Per-property transaction-cost estimate (before VAT, except VAT itself is
 * included on each line): realtor % of value, lawyer max(percent, minimum),
 * appraiser flat, plus an optional renovation budget entered as the actual
 * (VAT-inclusive) price. All are one-time costs based on the PROPERTY value -
 * never the loan amount - and never belong in a monthly-payment check. The
 * renovation also eats into the initial capital upstream (see the store), so
 * it lands in the loan, the totals and the fees line together.
 */
export function estimateTransactionCosts(
  propertyValue: number,
  realtorPercent: number,
  lawyerPercent: number,
  appraiserFee: number,
  renovations: number = 0,
): TransactionCostsEstimate | null {
  if (propertyValue <= 0) return null
  const realtor = (realtorPercent / 100) * propertyValue
  const lawyer = lawyerFee(propertyValue, lawyerPercent)
  const appraiser = appraiserFee
  const realtorWithVat = withVat(realtor)
  const lawyerWithVat = withVat(lawyer)
  const appraiserWithVat = withVat(appraiser)
  const renovationAmount = Number.isFinite(renovations) ? Math.max(0, renovations) : 0
  return {
    realtor: realtorWithVat,
    lawyer: lawyerWithVat,
    appraiser: appraiserWithVat,
    renovations: renovationAmount,
    realtorPreVat: realtor,
    lawyerPreVat: lawyer,
    appraiserPreVat: appraiser,
    total: realtorWithVat + lawyerWithVat + appraiserWithVat + renovationAmount,
  }
}

/**
 * Required initial capital (הון עצמי) for a purchase: the gap between the
 * maximum financed share (100 − purpose limit) and the effective property
 * value. Mirrors assessCapital's effectiveValue (property else loan+capital).
 */
export function suggestedCapital(
  propertyValue: number,
  loanAmount: number,
  capital: number,
  purpose: PropertyPurpose,
): number | null {
  const effectiveValue = propertyValue > 0 ? propertyValue : loanAmount + capital
  // Null only when there is no value basis at all - the capital hint shows even
  // for modest values (unlike LTV/capital-share warnings, which still guard on
  // a real home value to avoid absurd percentages).
  if (effectiveValue <= 0) return null
  const requiredPercent = 100 - PURPOSE_LIMITS[purpose].limit
  const raw = (requiredPercent / 100) * effectiveValue
  return Math.ceil(raw / 500) * 500
}

/**
 * Mandatory minimum equity (הון עצמי) a bank requires alongside any mortgage:
 * value ≥ loan + ₪100,000 no matter the financing limit.
 */
export const MINIMUM_EQUITY = 100_000

/**
 * Total upfront cash (הון עצמי + all one-time costs): the required capital,
 * the purchase tax and the itemized transaction-cost fees (each already
 * VAT-inclusive) draw from the same pool of savings, so the affordability
 * picture must add them. Only the closing-cost estimate's PURCHASE TAX
 * enters - the estimate's 1.5% side-cost item is deliberately excluded
 * because it prices the lawyer and surveyor that the itemized fee fields
 * already cost individually; adding both charged them twice. The opening fee
 * is the statutory bank charge (360 shekels by default) and joins the same
 * cash pool. The sum is exact - every shekel in the total traces to a shown
 * line item, no hidden rounding buffer. Null when there is no basis.
 */
export function totalUpfrontCash(
  requiredCapital: number | null,
  closingCosts: ClosingCostsEstimate | null,
  transactionCosts: TransactionCostsEstimate | null,
  oneTimeExpenses: number = 0,
): number | null {
  // A null capital (no equity basis) contributes zero - fees alone still
  // draw from savings, so the total must still show.
  const capital = requiredCapital ?? 0
  if (
    capital <= 0 &&
    closingCosts === null &&
    transactionCosts === null &&
    oneTimeExpenses <= 0
  ) {
    return null
  }
  const oneTime = Number.isFinite(oneTimeExpenses) ? Math.max(0, oneTimeExpenses) : 0
  return capital + (closingCosts?.purchaseTax ?? 0) + (transactionCosts?.total ?? 0) + oneTime
}

/**
 * Property value (שווי הנכס) hint when the field is blank: the smallest value
 * that satisfies both regulatory constraints for the mortgage -
 * - the purpose's maximum financing (e.g. a ₪1M loan at the 75% first-home
 *   limit needs a value of ₪1,333,500), and
 * - the mandatory ₪100,000 minimum equity (value ≥ loan + 100,000, which
 *   dominates for loans under ₪400k - a ₪100k loan means at least a ₪200k
 *   home).
 * Rounded up to ₪500; null when no meaningful mortgage is entered, so a
 * placeholder never shows for tiny/placeholder loan amounts.
 */
export function suggestedPropertyValue(
  loanAmount: number,
  purpose: PropertyPurpose,
): number | null {
  if (loanAmount < MIN_REAL_HOME_VALUE) return null
  const financingFloor = (loanAmount * 100) / PURPOSE_LIMITS[purpose].limit
  const raw = Math.max(financingFloor, loanAmount + MINIMUM_EQUITY)
  return Math.ceil(raw / 500) * 500
}

export function assessDti(firstMonthPayment: number, income: number): DtiWarning | null {
  if (income <= 0 || firstMonthPayment / income <= DTI_THRESHOLD) return null
  const minIncome = suggestedMinimumIncome(firstMonthPayment)
  const shortfallPercent = Math.min(99, Math.round((1 - income / minIncome) * 100))
  return { payment: firstMonthPayment, minIncome, shortfallPercent }
}

/**
 * The monthly payment the adjustable ceiling allows for THIS buyer: the PTI
 * share (default 33%, the same תקרת החזר control as the PTI check) of the
 * income, minus the listed recurring liabilities - the classic rule that the
 * mortgage plus existing monthly payments together stay within the ceiling.
 * Ceiled to the whole shekel, never negative; null without income. At 100%
 * this degrades to the old pure income-minus-debts rule, so tests can pin
 * either framing.
 */
export function allowedMonthlyPayment(
  income: number,
  monthlyLiabilities: number,
  thresholdPercent: number = PTI_DEFAULT_THRESHOLD * 100,
): number | null {
  if (!Number.isFinite(income) || income <= 0) return null
  const liabilities = Number.isFinite(monthlyLiabilities) ? Math.max(0, monthlyLiabilities) : 0
  const percent =
    Number.isFinite(thresholdPercent) && thresholdPercent > 0
      ? thresholdPercent
      : PTI_DEFAULT_THRESHOLD * 100
  return Math.max(0, Math.ceil((income * percent) / 100 - liabilities))
}

/**
 * Whether the mortgage's first payment exceeds the buyer's allowed monthly
 * payment (net income minus liabilities).
 */
export function paymentExceedsAllowed(firstMonthPayment: number, allowed: number | null): boolean {
  return allowed !== null && firstMonthPayment > allowed
}

export interface PTIAssessment {
  /** Monthly outflow tested: mortgage first payment + other recurring expenses. */
  payment: number
  /** The user-adjusted ceiling as a percent (e.g. 33). */
  thresholdPercent: number
  /** Income at which the outflow exactly meets the ceiling, rounded up to ₪500. */
  minIncome: number
}

/**
 * Soft payment-to-income check against the adjustable ceiling (default 33%,
 * range 20-40%). Unlike the 50% DTI regulatory check this is guidance, not a
 * bank rule. `monthlyObligation` is the mortgage's first payment plus any
 * recurring expenses the user listed (car loan etc.); one-time transaction
 * costs never enter this check.
 */
export function suggestedMortgagePayment(
  monthlyIncome: number,
  otherMonthlyExpenses: number,
  thresholdPercent: number,
): number {
  if (!Number.isFinite(monthlyIncome) || monthlyIncome <= 0) return 0
  const expenses = Number.isFinite(otherMonthlyExpenses) ? Math.max(0, otherMonthlyExpenses) : 0
  const threshold = Number.isFinite(thresholdPercent)
    ? thresholdPercent / 100
    : PTI_DEFAULT_THRESHOLD
  return Math.max(0, monthlyIncome * threshold - expenses)
}

export function assessPti(
  monthlyObligation: number,
  income: number,
  thresholdPercent: number,
): PTIAssessment | null {
  if (income <= 0 || monthlyObligation <= 0) return null
  const threshold = thresholdPercent / 100
  if (monthlyObligation / income <= threshold) return null
  return {
    payment: monthlyObligation,
    thresholdPercent,
    minIncome: Math.ceil(monthlyObligation / threshold / DTI_ROUNDING_STEP) * DTI_ROUNDING_STEP,
  }
}

/**
 * Minimum income for a given outflow at the given ceiling, rounded up to
 * ₪500 - the PTI counterpart of suggestedMinimumIncome (which is hardwired
 * to the 50% DTI rule).
 */
export function suggestedMinimumIncomeForPayment(
  monthlyObligation: number,
  thresholdPercent: number,
): number {
  return (
    Math.ceil(monthlyObligation / (thresholdPercent / 100) / DTI_ROUNDING_STEP) * DTI_ROUNDING_STEP
  )
}

/** Variable-principal share must not exceed 2/3 (+epsilon tolerance). */
export function variableShareExceeded(totalPrincipal: number, variablePrincipal: number): boolean {
  return variablePrincipal / totalPrincipal > VARIABLE_SHARE_LIMIT + VARIABLE_SHARE_EPSILON
}

// ---------------------------------------------------------------------------
// Loan / track amount distribution
// ---------------------------------------------------------------------------

/**
 * Loan amount derivation quirk preserved from legacy getLoanAmount:
 * base is the property value when present, otherwise the starting amount
 * (never both); capital is always subtracted; floored at zero.
 */
export function deriveLoanAmount(
  propertyValue: number,
  startingAmount: number,
  capital: number,
): number {
  const base = propertyValue > 0 ? propertyValue : startingAmount
  return Math.max(0, base - capital)
}

export interface ScaleTracksResult {
  amounts: number[]
  /** Per-track remembered shares (null = no memory for that track). */
  shareMemory: Array<number | null>
}

/**
 * Pure port of legacy scaleTrackAmounts (calculator.js:138-167):
 * - loan=0 → stash every positive amount into memory, display zeros;
 * - current amounts exist → scale them proportionally;
 * - else fall back to remembered shares; none → leave unchanged (null).
 * The last track always absorbs the rounding remainder so the sum equals the
 * loan amount exactly.
 */
export function scaleTrackAmounts(
  currentAmounts: number[],
  previousMemory: Array<number | null>,
  loanAmount: number,
): ScaleTracksResult | null {
  const count = currentAmounts.length
  if (!count) return null

  if (!loanAmount) {
    return {
      amounts: currentAmounts.map(() => 0),
      // Keep the remembered share for tracks whose current amount is 0 -
      // otherwise typing a property value keystroke-by-keystroke (where the
      // loan briefly hits 0) would wipe the memory and the tracks could never
      // be restored once the loan becomes positive again.
      shareMemory: currentAmounts.map((amount, index) =>
        amount > 0 ? amount : previousMemory[index],
      ),
    }
  }

  const currentTotal = currentAmounts.reduce((sum, amount) => sum + amount, 0)
  let proportions: number[]
  if (currentTotal) {
    proportions = [...currentAmounts]
  } else {
    proportions = previousMemory.map((share) => share ?? 0)
    if (!proportions.some((share) => share > 0)) return null
  }
  const total = proportions.reduce((sum, share) => sum + share, 0)
  let allocated = 0
  const amounts = proportions.map((_, index) => {
    const amount =
      index === count - 1
        ? loanAmount - allocated
        : Math.round((loanAmount * proportions[index]) / total)
    allocated += amount
    return amount
  })
  return { amounts, shareMemory: previousMemory }
}

/**
 * Even floor-split with last-track remainder (legacy snapTracksToLoan fallback).
 */
export function distributeEqually(loanAmount: number, count: number): number[] {
  if (!count || !loanAmount) return []
  const share = Math.floor(loanAmount / count)
  let allocated = 0
  return Array.from({ length: count }, (_, index) => {
    const amount = index === count - 1 ? loanAmount - allocated : share
    allocated += amount
    return amount
  })
}

/**
 * Live re-balance while typing: given the edited track's new amount, return
 * the amounts the OTHER tracks must take so the tracks sum to the loan
 * exactly. Others keep their current proportions (equal split when they are
 * all 0); the last track absorbs rounding. Clearing a track (amount 0)
 * splits the whole loan evenly between the survivors, so the freed share is
 * never dumped onto whichever track was largest. Returns null when there is
 * nothing to redistribute. A typed amount above the loan leaves the others
 * at 0 - the blur snap reconciles the overshoot.
 */
export function redistributeTrackAmounts(
  editedAmount: number,
  otherAmounts: number[],
  loanAmount: number,
): number[] | null {
  const count = otherAmounts.length
  if (!count || loanAmount <= 0) return null
  if (editedAmount === 0) return distributeEqually(loanAmount, count)
  const remaining = Math.max(0, loanAmount - editedAmount)
  const othersTotal = otherAmounts.reduce((sum, amount) => sum + amount, 0)
  let allocated = 0
  return otherAmounts.map((amount, index) => {
    if (index === count - 1) return remaining - allocated
    const share =
      othersTotal > 0
        ? Math.round((remaining * amount) / othersTotal)
        : Math.floor(remaining / count)
    allocated += share
    return share
  })
}

/**
 * Fill a newly added track (result's last index) by moving half of the
 * largest existing track amount to it, keeping the total constant.
 * Returns null when there is nothing to split (every existing amount is 0),
 * in which case the caller leaves the new track empty.
 */
export function splitLargestForNewTrack(existingAmounts: number[]): number[] | null {
  if (!existingAmounts.length) return null
  let maxIndex = -1
  let max = 0
  existingAmounts.forEach((amount, index) => {
    if (amount > max) {
      max = amount
      maxIndex = index
    }
  })
  if (maxIndex < 0) return null
  const half = Math.round(max / 2)
  const result = [...existingAmounts]
  result[maxIndex] = max - half
  result.push(half)
  return result
}

/**
 * Auto-fix rebalancer for the ⅔ variable-rate ceiling. Fixed (non-variable)
 * tracks keep the exact amounts the user entered; only the variable tracks
 * are trimmed - proportionally to each other, last one absorbing rounding -
 * until their total is at most twice the fixed total (share ≤ 2/3). This
 * helper only answers which variable amounts survive the cap; the store hands
 * the trimmed excess back to the fixed tracks, so the mortgage total the user
 * typed is preserved rather than shrunk. When every track is variable one of
 * them (the last one holding money) is converted to fixed to anchor the
 * ceiling.
 * Input tracks carry a display amount and whether they are variable-type.
 * Returns new amounts plus (optionally) the index converted to fixed.
 */
export interface AutoFixTrackInput {
  amount: number
  isVariable: boolean
}

export interface AutoFixResult {
  amounts: number[]
  convertedToFixedIndex: number | null
  changed: boolean
}

export function autoFixVariableMix(tracks: AutoFixTrackInput[]): AutoFixResult {
  const isVar = tracks.map((track) => track.isVariable)
  let convertedToFixedIndex: number | null = null

  if (isVar.every((v) => v)) {
    // All tracks are variable - one must carry the fixed share. Prefer the
    // last track that actually holds money: converting an empty trailing
    // track would leave a zero fixed anchor and force the whole loan away.
    let convertIndex = -1
    for (let index = tracks.length - 1; index >= 0; index--) {
      if (isVar[index] && tracks[index].amount > 0) {
        convertIndex = index
        break
      }
    }
    convertedToFixedIndex = convertIndex < 0 ? isVar.lastIndexOf(true) : convertIndex
    isVar[convertedToFixedIndex] = false
  }

  const amounts = tracks.map((track) => track.amount)
  const total = amounts.reduce((sum, amount) => sum + amount, 0)
  if (!total) {
    return { amounts, convertedToFixedIndex, changed: convertedToFixedIndex !== null }
  }

  const varTotal = amounts.reduce((sum, amount, index) => sum + (isVar[index] ? amount : 0), 0)
  const fixedTotal = total - varTotal
  // Variable may hold at most twice the fixed total: v/(v+f) ≤ 2/3 ⇔ v ≤ 2f.
  const varCap = fixedTotal * 2
  if (varTotal <= varCap) {
    return { amounts, convertedToFixedIndex, changed: convertedToFixedIndex !== null }
  }

  let varLeft = varCap
  const varIndexes = tracks.map((_, index) => index).filter((index) => isVar[index])
  varIndexes.forEach((index, order) => {
    const isLast = order === varIndexes.length - 1
    const amount = isLast ? varLeft : Math.round((amounts[index] * varCap) / varTotal)
    amounts[index] = Math.max(0, amount)
    varLeft -= amount
  })

  return { amounts, convertedToFixedIndex, changed: true }
}

// ---------------------------------------------------------------------------
// Presets ("baskets")
// ---------------------------------------------------------------------------

export type PresetId = 'basket1' | 'basket2' | 'basket3' | 'basket4'

export interface PresetDefinition {
  type: TrackType
  share: number
  rate: number
}

/**
 * Preset data from legacy calculator.js:37-42 - the basket-2 and basket-3
 * mixes were swapped so the mix number matches its track count: תמהיל 2
 * holds two tracks (fixed/prime halves), תמהיל 3 holds three equal tracks
 * (fixed/prime/5-year variable).
 */
export const PRESETS: Record<PresetId, PresetDefinition[]> = {
  basket1: [{ type: 'fixed', share: 1, rate: DEFAULT_RATES_BY_TYPE.fixed }],
  basket2: [
    { type: 'fixed', share: 1 / 2, rate: DEFAULT_RATES_BY_TYPE.fixed },
    { type: 'prime', share: 1 / 2, rate: FALLBACK_PRIME_RATE },
  ],
  basket3: [
    { type: 'fixed', share: 1 / 3, rate: DEFAULT_RATES_BY_TYPE.fixed },
    { type: 'prime', share: 1 / 3, rate: FALLBACK_PRIME_RATE },
    { type: 'variableIndexed5y', share: 1 / 3, rate: DEFAULT_RATES_BY_TYPE.variableIndexed5y },
  ],
  basket4: [
    { type: 'prime', share: 0.4, rate: FALLBACK_PRIME_RATE },
    { type: 'fixed', share: 0.34, rate: DEFAULT_RATES_BY_TYPE.fixed },
    { type: 'variableIndexed5y', share: 0.26, rate: DEFAULT_RATES_BY_TYPE.variableIndexed5y },
  ],
}

export const PRESET_IDS = Object.keys(PRESETS) as PresetId[]

export interface AllocatedPresetTrack {
  type: TrackType
  amount: number
  rate: number
}

/**
 * Legacy loadPreset allocation (calculator.js:459-477): all tracks except the
 * last get round(startingAmount · share); the last absorbs the remainder so
 * the allocation sums exactly to the starting amount.
 */
export function allocatePreset(
  presetId: PresetId,
  startingAmount: number,
  livePrimeRate: number | null,
  liveDefaultRates: LiveDefaultRates | null = null,
): AllocatedPresetTrack[] {
  const preset = PRESETS[presetId]
  if (!preset) return []
  let allocatedAmount = 0
  return preset.map((definition, index) => {
    const amount =
      index === preset.length - 1
        ? startingAmount - allocatedAmount
        : Math.round(startingAmount * definition.share)
    allocatedAmount += amount
    const rate = defaultRateForType(definition.type, livePrimeRate, liveDefaultRates)
    return { type: definition.type, amount, rate }
  })
}

// ---------------------------------------------------------------------------
// Dynamic results-card label resolution (legacy calculator.js:603-620)
// ---------------------------------------------------------------------------

export type PaymentLabelKind = 'indexed' | 'equalPrincipal' | 'variable' | 'fixed'

export interface PaymentLabelResolution {
  kind: PaymentLabelKind
  hasFiveYearVariable: boolean
}

export function resolvePaymentLabel(results: TrackResult[]): PaymentLabelResolution {
  const hasIndexed = results.some((result) => result.isIndexed)
  const allSpitzer = results.every((result) => result.method !== 'equalPrincipal')
  const hasVariable = results.some((result) => result.isVariable)

  if (hasIndexed) return { kind: 'indexed', hasFiveYearVariable: false }
  if (!allSpitzer) return { kind: 'equalPrincipal', hasFiveYearVariable: false }
  if (hasVariable) {
    return {
      kind: 'variable',
      hasFiveYearVariable: results.some(
        (result) => result.type === 'variable5y' || result.type === 'variableIndexed5y',
      ),
    }
  }
  return { kind: 'fixed', hasFiveYearVariable: false }
}

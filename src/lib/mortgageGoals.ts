import { MAX_YEARS } from '@/lib/amortization'

/**
 * Goal profile for a mortgage scenario (Step 34): the purpose of the property
 * (owner-occupied or investment/rental) and the planning constraints the user
 * enters on top of the monthly mix.
 *
 * This module is pure and shared by the calculator, the saved-mix schema and
 * the unit tests. It never decides a recommendation: it only checks entered
 * limits and sums declared rental figures, and it reports what is missing or
 * omitted instead of filling blanks with invented assumptions.
 *
 * Fields keep the calculator's TEXT shape (like saved scenario inputs), so the
 * stored payload round-trips without reformatting and a blank field always
 * means "not entered", never zero.
 */

export const GOAL_OCCUPANCIES = ['ownerOccupied', 'investment'] as const
export type GoalOccupancy = (typeof GOAL_OCCUPANCIES)[number]

export const GOAL_TYPES = ['lowerPayment', 'shortestTerm', 'lowestTotalCost', 'keepReserve'] as const
export type GoalType = (typeof GOAL_TYPES)[number]

export const GOAL_RISK_PREFERENCES = ['low', 'medium', 'high'] as const
export type GoalRiskPreference = (typeof GOAL_RISK_PREFERENCES)[number]

/** Ceiling for any entered goal amount, so a garbage figure is rejected. */
export const MAX_GOAL_AMOUNT = 100_000_000

/**
 * Rental cost categories that are NOT modelled by the rental summary. The UI
 * lists them next to the summary so a user never reads the net figure as a
 * complete tax or cash-flow statement. A user who knows their figure can add
 * it to the recurring expenses or the other monthly costs field.
 */
export const OMITTED_RENTAL_COST_KEYS = [
  'arnona',
  'incomeTax',
  'management',
  'maintenance',
] as const
export type OmittedRentalCostKey = (typeof OMITTED_RENTAL_COST_KEYS)[number]

export interface GoalRentalInputs {
  /** Expected monthly rent, blank when not entered. */
  monthlyRentText: string
  /** Vacancy allowance in percent (0-100), blank when not entered. */
  vacancyPercentText: string
  /** Recurring monthly property expenses (excluding the mortgage). */
  monthlyExpensesText: string
  /** Monthly rental-property insurance. */
  monthlyInsuranceText: string
  /** Optional user-entered tax or other costs. */
  otherMonthlyCostsText: string
}

export interface GoalProfile {
  occupancy: GoalOccupancy
  /** Primary planning objective, or '' when not chosen. */
  goal: GoalType | ''
  /** Highest monthly payment the household accepts, blank when not entered. */
  monthlyPaymentLimitText: string
  /** Desired number of years to be mortgage-free, blank when not entered. */
  payoffHorizonYearsText: string
  /** Cash the household wants to keep aside, blank when not entered. */
  cashReserveText: string
  riskPreference: GoalRiskPreference | ''
  rental: GoalRentalInputs
}

export function emptyGoalProfile(): GoalProfile {
  return {
    occupancy: 'ownerOccupied',
    goal: '',
    monthlyPaymentLimitText: '',
    payoffHorizonYearsText: '',
    cashReserveText: '',
    riskPreference: '',
    rental: {
      monthlyRentText: '',
      vacancyPercentText: '',
      monthlyExpensesText: '',
      monthlyInsuranceText: '',
      otherMonthlyCostsText: '',
    },
  }
}

/** Independent copy so a loaded or restored profile cannot alias the stored draft. */
export function cloneGoalProfile(goal: GoalProfile): GoalProfile {
  return { ...goal, rental: { ...goal.rental } }
}

/** Deep value comparison against the untouched default. */
export function isGoalProfileUntouched(goal: GoalProfile): boolean {
  const blank = emptyGoalProfile()
  return (
    goal.occupancy === blank.occupancy &&
    goal.goal === blank.goal &&
    goal.monthlyPaymentLimitText === blank.monthlyPaymentLimitText &&
    goal.payoffHorizonYearsText === blank.payoffHorizonYearsText &&
    goal.cashReserveText === blank.cashReserveText &&
    goal.riskPreference === blank.riskPreference &&
    goal.rental.monthlyRentText === blank.rental.monthlyRentText &&
    goal.rental.vacancyPercentText === blank.rental.vacancyPercentText &&
    goal.rental.monthlyExpensesText === blank.rental.monthlyExpensesText &&
    goal.rental.monthlyInsuranceText === blank.rental.monthlyInsuranceText &&
    goal.rental.otherMonthlyCostsText === blank.rental.otherMonthlyCostsText
  )
}

/** Default occupancy for a calculator purchase purpose. */
export function occupancyForPurpose(purpose: 'first' | 'upgrade' | 'investment'): GoalOccupancy {
  return purpose === 'investment' ? 'investment' : 'ownerOccupied'
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/** Blank or malformed -> null. Non-negative amount, else null. */
export function parseGoalAmountText(text: string): number | null {
  const cleaned = text.replace(/[₪,\s]/g, '')
  if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return null
  const value = Number(cleaned)
  if (!Number.isFinite(value) || value < 0) return null
  return value
}

/** Blank or malformed -> null. Percent 0-100, else null. */
export function parseGoalPercentText(text: string): number | null {
  const cleaned = text.replace(/\s/g, '').replace(',', '.')
  if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return null
  const value = Number(cleaned)
  if (!Number.isFinite(value) || value < 0 || value > 100) return null
  return value
}

/** Blank or malformed -> null. Whole years 1..MAX_YEARS, else null. */
export function parseGoalYearsText(text: string): number | null {
  const cleaned = text.replace(/\s/g, '')
  if (cleaned === '') return null
  if (!/^\d+$/.test(cleaned)) return null
  const value = Number(cleaned)
  if (!Number.isInteger(value) || value < 1 || value > MAX_YEARS) return null
  return value
}

export interface RentalSummary {
  grossRent: number | null
  vacancyPercent: number | null
  vacancyAllowance: number | null
  effectiveRent: number | null
  declaredMonthlyCosts: number
  netBeforeMortgage: number | null
  monthlyPayment: number | null
  netAfterMortgage: number | null
  /** Effective rent divided by the mortgage payment, or null without a payment. */
  rentCoverageRatio: number | null
  /** Gross rent covers the payment. Never a profitability claim. */
  grossRentCoversPayment: boolean | null
  missing: string[]
}

export interface RentalFiguresInput {
  grossRent: number | null
  vacancyPercent: number | null
  declaredMonthlyCosts: number
  monthlyPayment: number | null
}

/** The rental arithmetic alone, shared by the goal check and the stress cases. */
export interface RentalFigures {
  vacancyAllowance: number | null
  effectiveRent: number | null
  netBeforeMortgage: number | null
  netAfterMortgage: number | null
  rentCoverageRatio: number | null
  grossRentCoversPayment: boolean | null
}

export function rentalFigures(input: RentalFiguresInput): RentalFigures {
  const payment =
    input.monthlyPayment !== null && Number.isFinite(input.monthlyPayment) && input.monthlyPayment > 0
      ? round2(input.monthlyPayment)
      : null
  if (input.grossRent === null || !Number.isFinite(input.grossRent) || input.grossRent < 0) {
    return {
      vacancyAllowance: null,
      effectiveRent: null,
      netBeforeMortgage: null,
      netAfterMortgage: null,
      rentCoverageRatio: null,
      grossRentCoversPayment: null,
    }
  }
  const rent = round2(input.grossRent)
  const vacancyAllowance = round2((rent * (input.vacancyPercent ?? 0)) / 100)
  const effectiveRent = round2(rent - vacancyAllowance)
  const netBeforeMortgage = round2(effectiveRent - input.declaredMonthlyCosts)
  const netAfterMortgage = payment !== null ? round2(netBeforeMortgage - payment) : null
  const rentCoverageRatio =
    payment !== null ? Math.round((effectiveRent / payment) * 10_000) / 10_000 : null
  return {
    vacancyAllowance,
    effectiveRent,
    netBeforeMortgage,
    netAfterMortgage,
    rentCoverageRatio,
    grossRentCoversPayment: payment !== null ? rent >= payment : null,
  }
}

/**
 * Sums the declared rental figures against the first monthly mortgage payment.
 *
 * Rules:
 * - a missing rent yields no rental figures (nulls), never 0;
 * - a missing vacancy allowance counts as 0 but is reported as missing;
 * - missing expense or insurance lines count as 0 and are reported as missing;
 * - coverage uses effective rent (after the vacancy allowance), while
 *   `grossRentCoversPayment` keeps the gross comparison so the UI can explain
 *   that gross rent above the payment does not prove profitability.
 */
export function summarizeRental(
  rental: GoalRentalInputs,
  monthlyPayment: number | null,
): RentalSummary {
  const rent = parseGoalAmountText(rental.monthlyRentText)
  const vacancyPercent = parseGoalPercentText(rental.vacancyPercentText)
  const expenses = parseGoalAmountText(rental.monthlyExpensesText)
  const insurance = parseGoalAmountText(rental.monthlyInsuranceText)
  const other = parseGoalAmountText(rental.otherMonthlyCostsText)

  const missing: string[] = []
  if (rent === null) missing.push('rent')
  if (vacancyPercent === null) missing.push('vacancy')
  if (expenses === null) missing.push('expenses')
  if (insurance === null) missing.push('insurance')

  const declaredMonthlyCosts = round2((expenses ?? 0) + (insurance ?? 0) + (other ?? 0))
  const payment = monthlyPayment !== null && Number.isFinite(monthlyPayment) && monthlyPayment > 0
    ? round2(monthlyPayment)
    : null

  const figures = rentalFigures({
    grossRent: rent,
    vacancyPercent,
    declaredMonthlyCosts,
    monthlyPayment: payment,
  })

  return {
    grossRent: rent === null ? null : round2(rent),
    vacancyPercent,
    vacancyAllowance: figures.vacancyAllowance,
    effectiveRent: figures.effectiveRent,
    declaredMonthlyCosts,
    netBeforeMortgage: figures.netBeforeMortgage,
    monthlyPayment: payment,
    netAfterMortgage: figures.netAfterMortgage,
    rentCoverageRatio: figures.rentCoverageRatio,
    grossRentCoversPayment: figures.grossRentCoversPayment,
    missing,
  }
}

export type PaymentLimitStatus = 'notEntered' | 'noPayment' | 'within' | 'over'
export type HorizonStatus = 'notEntered' | 'noTerm' | 'within' | 'over'

export interface GoalEvaluationContext {
  /** First monthly payment of the current mix, or null when nothing is entered. */
  monthlyPayment: number | null
  /** Term of the current mix in years, or null when unknown. */
  termYears: number | null
}

export interface GoalEvaluation {
  occupancy: GoalOccupancy
  goal: GoalType | null
  riskPreference: GoalRiskPreference | null
  paymentLimit: number | null
  paymentLimitStatus: PaymentLimitStatus
  payoffHorizonYears: number | null
  horizonStatus: HorizonStatus
  cashReserve: number | null
  /** Null for an owner-occupied property: rental fields do not apply. */
  rental: RentalSummary | null
  /** Field ids the user has not entered yet (never filled with defaults). */
  missing: string[]
}

/**
 * Checks the entered constraints against the current scenario. It reports
 * within/over for explicit limits only and never picks a track, a term or a
 * recommendation: the caller displays the result and the stated assumptions.
 */
export function evaluateGoalProfile(
  goal: GoalProfile,
  context: GoalEvaluationContext,
): GoalEvaluation {
  const paymentLimit = parseGoalAmountText(goal.monthlyPaymentLimitText)
  const payoffHorizonYears = parseGoalYearsText(goal.payoffHorizonYearsText)
  const cashReserve = parseGoalAmountText(goal.cashReserveText)
  const payment =
    context.monthlyPayment !== null &&
    Number.isFinite(context.monthlyPayment) &&
    context.monthlyPayment > 0
      ? context.monthlyPayment
      : null
  const term =
    context.termYears !== null && Number.isFinite(context.termYears) && context.termYears > 0
      ? context.termYears
      : null

  const paymentLimitStatus: PaymentLimitStatus =
    paymentLimit === null
      ? 'notEntered'
      : payment === null
        ? 'noPayment'
        : payment <= paymentLimit
          ? 'within'
          : 'over'

  const horizonStatus: HorizonStatus =
    payoffHorizonYears === null
      ? 'notEntered'
      : term === null
        ? 'noTerm'
        : term <= payoffHorizonYears
          ? 'within'
          : 'over'

  const missing: string[] = []
  if (goal.goal === '') missing.push('goal')
  if (paymentLimit === null) missing.push('paymentLimit')
  if (payoffHorizonYears === null) missing.push('payoffHorizon')
  if (cashReserve === null) missing.push('cashReserve')
  if (goal.riskPreference === '') missing.push('riskPreference')

  const rental =
    goal.occupancy === 'investment' ? summarizeRental(goal.rental, payment) : null
  if (rental) {
    for (const field of rental.missing) missing.push(`rental.${field}`)
  }

  return {
    occupancy: goal.occupancy,
    goal: goal.goal === '' ? null : goal.goal,
    riskPreference: goal.riskPreference === '' ? null : goal.riskPreference,
    paymentLimit,
    paymentLimitStatus,
    payoffHorizonYears,
    horizonStatus,
    cashReserve,
    rental,
    missing,
  }
}

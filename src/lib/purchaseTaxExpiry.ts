/**
 * Expiry guards for the statutory purchase-tax (מס רכישה) bracket schedules.
 *
 * These constants do not change any calculation: they only force a review
 * when a temporary arrangement approaches or passes its date. The schedules
 * themselves live in src/lib/amortization.ts.
 *
 * Sources (checked 2026-12-31):
 * - Second/additional dwelling (8% / 10% brackets): a temporary order that
 *   applies to purchases through 2027-02-10. From 2027-02-11 the permanent
 *   brackets return unless the Knesset extends or replaces the order.
 *   https://www.gov.il/he/departments/policies/mas_rechisha
 * - Single dwelling (first home: 0% up to ₪1,978,745, then 3.5% / 5% / 8% /
 *   10%): frozen for purchases between 16.1.2025 and 15.1.2028.
 *   https://www.gov.il/he/departments/policies/mas_rechisha_tax_rates
 */
export const PURCHASE_TAX_ADDITIONAL_VALID_THROUGH = '2027-02-10'
/** From this day a failing test asks for a review before the change takes effect. */
export const PURCHASE_TAX_ADDITIONAL_REVIEW_FROM = '2027-01-15'

export const PURCHASE_TAX_FIRST_HOME_VALID_THROUGH = '2028-01-15'
/** From this day a failing test asks for a review before the change takes effect. */
export const PURCHASE_TAX_FIRST_HOME_REVIEW_FROM = '2027-12-15'

export type PurchaseTaxSchedule = 'additional' | 'firstHome'
export type PurchaseTaxScheduleStatus = 'current' | 'review' | 'expired'

const SCHEDULES: Record<
  PurchaseTaxSchedule,
  { validThrough: string; reviewFrom: string }
> = {
  additional: {
    validThrough: PURCHASE_TAX_ADDITIONAL_VALID_THROUGH,
    reviewFrom: PURCHASE_TAX_ADDITIONAL_REVIEW_FROM,
  },
  firstHome: {
    validThrough: PURCHASE_TAX_FIRST_HOME_VALID_THROUGH,
    reviewFrom: PURCHASE_TAX_FIRST_HOME_REVIEW_FROM,
  },
}

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** A date-only 'YYYY-MM-DD' string to a UTC-midnight epoch, or null. */
function dateOnlyToUtc(value: string): number | null {
  const match = DATE_ONLY_RE.exec(value)
  if (!match) return null
  const ms = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  const date = new Date(ms)
  if (
    date.getUTCFullYear() !== Number(match[1]) ||
    date.getUTCMonth() !== Number(match[2]) - 1 ||
    date.getUTCDate() !== Number(match[3])
  ) {
    return null
  }
  return ms
}

/** The local calendar day of `now`, at UTC midnight. */
function localDayStart(now: Date): number {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
}

/**
 * Status of one purchase-tax schedule at `now`:
 * - current: before the review date,
 * - review: the review window is open but the schedule is still valid,
 * - expired: the last valid day has passed.
 */
export function purchaseTaxScheduleStatus(
  schedule: PurchaseTaxSchedule,
  now: Date,
): PurchaseTaxScheduleStatus {
  const config = SCHEDULES[schedule]
  const validThrough = dateOnlyToUtc(config.validThrough)
  const reviewFrom = dateOnlyToUtc(config.reviewFrom)
  if (validThrough === null || reviewFrom === null) return 'expired'
  const today = localDayStart(now)
  if (today > validThrough) return 'expired'
  if (today >= reviewFrom) return 'review'
  return 'current'
}

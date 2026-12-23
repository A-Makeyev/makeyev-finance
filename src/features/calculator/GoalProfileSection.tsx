import { useTranslation } from 'react-i18next'
import { MAX_YEARS } from '@/lib/amortization'
import {
  evaluateGoalProfile,
  isGoalProfileUntouched,
  occupancyForPurpose,
  OMITTED_RENTAL_COST_KEYS,
  type GoalOccupancy,
  type GoalRiskPreference,
  type GoalType,
  type OmittedRentalCostKey,
} from '@/lib/mortgageGoals'
import { formatAmountWithCaret, formatCurrency, formatRatePercent, formatRatio } from '@/lib/format'
import { MoneyInput } from '@/components/ui/MoneyInput'
import { useCalculatorStore } from '@/stores/calculatorStore'
import { useCalculatorViewModel } from './useCalculatorViewModel'

const GOAL_OPTION_KEYS: Record<GoalType, string> = {
  lowerPayment: 'calculator.goals.goalLowerPayment',
  shortestTerm: 'calculator.goals.goalShortestTerm',
  lowestTotalCost: 'calculator.goals.goalLowestTotalCost',
  keepReserve: 'calculator.goals.goalKeepReserve',
}

const RISK_OPTION_KEYS: Record<GoalRiskPreference, string> = {
  low: 'calculator.goals.riskLow',
  medium: 'calculator.goals.riskMedium',
  high: 'calculator.goals.riskHigh',
}

const MISSING_KEYS: Record<string, string> = {
  goal: 'calculator.goals.missingGoal',
  paymentLimit: 'calculator.goals.missingPaymentLimit',
  payoffHorizon: 'calculator.goals.missingPayoffHorizon',
  cashReserve: 'calculator.goals.missingCashReserve',
  riskPreference: 'calculator.goals.missingRiskPreference',
  'rental.rent': 'calculator.goals.missingRent',
  'rental.vacancy': 'calculator.goals.missingVacancy',
  'rental.expenses': 'calculator.goals.missingExpenses',
  'rental.insurance': 'calculator.goals.missingInsurance',
}

const OMITTED_KEYS: Record<OmittedRentalCostKey, string> = {
  arnona: 'calculator.goals.omittedAarnona',
  incomeTax: 'calculator.goals.omittedIncomeTax',
  management: 'calculator.goals.omittedManagement',
  maintenance: 'calculator.goals.omittedMaintenance',
}

const FIELD_CLASS =
  'mt-1 w-full rounded-md border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink'
const LABEL_CLASS = 'text-xs font-medium text-ink-muted'

/** Percent input: digits and one decimal separator, max 2 decimals. */
function sanitizePercent(raw: string): string {
  const cleaned = raw
    .replace(/[^0-9.,]/g, '')
    .replace(',', '.')
    .replace(/(\.\d\d)\d+/, '$1')
  const firstDot = cleaned.indexOf('.')
  if (firstDot === -1) return cleaned
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '')
}

/** Whole years input: digits only, capped at the calculator's maximum term. */
function sanitizeYears(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '').slice(0, 4)
  if (digits === '') return ''
  return String(Math.min(MAX_YEARS, Number(digits)))
}

/**
 * Step 34 goal profile: property occupancy and planning constraints saved with
 * the scenario. Collapsed by default so the calculator keeps its previous look
 * and behavior when no goal profile is entered. It checks entered limits and
 * sums declared rental figures; it never changes the mix or recommends one.
 */
export function GoalProfileSection() {
  const { t } = useTranslation()
  const vm = useCalculatorViewModel()
  const goal = useCalculatorStore((s) => s.goalProfile)
  const purpose = useCalculatorStore((s) => s.purpose)
  const termYears = useCalculatorStore((s) => s.termYears)
  const updateGoalProfile = useCalculatorStore((s) => s.updateGoalProfile)
  const updateGoalRental = useCalculatorStore((s) => s.updateGoalRental)

  const untouched = isGoalProfileUntouched(goal)
  const evaluation = evaluateGoalProfile(goal, {
    monthlyPayment: vm.snapshot.totals.firstPayment,
    termYears,
  })
  const isInvestment = goal.occupancy === 'investment'
  const occupancyMismatch = goal.occupancy !== occupancyForPurpose(purpose)
  const rental = evaluation.rental

  return (
    <details className="my-4 rounded-xl border border-line-strong bg-surface-card p-4" data-testid="goal-profile">
      <summary className="cursor-pointer text-sm font-semibold text-ink">
        <span>{t('calculator.goals.heading')}</span>
        <span className="ms-2 text-xs font-normal text-ink-muted">
          {untouched ? t('calculator.goals.summaryEmpty') : t('calculator.goals.summaryFilled')}
        </span>
      </summary>

      <p className="mt-2 text-xs leading-relaxed text-ink-muted">{t('calculator.goals.intro')}</p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={LABEL_CLASS}>{t('calculator.goals.occupancyLabel')}</span>
          <select
            className={FIELD_CLASS}
            data-testid="goal-occupancy"
            value={goal.occupancy}
            onChange={(event) =>
              updateGoalProfile({ occupancy: event.target.value as GoalOccupancy })
            }
          >
            <option value="ownerOccupied">{t('calculator.goals.occupancyOwner')}</option>
            <option value="investment">{t('calculator.goals.occupancyInvestment')}</option>
          </select>
        </label>

        <label className="block">
          <span className={LABEL_CLASS}>{t('calculator.goals.goalLabel')}</span>
          <select
            className={FIELD_CLASS}
            data-testid="goal-type"
            value={goal.goal}
            onChange={(event) =>
              updateGoalProfile({ goal: event.target.value as GoalType | '' })
            }
          >
            <option value="">{t('calculator.goals.goalNone')}</option>
            {(Object.keys(GOAL_OPTION_KEYS) as GoalType[]).map((key) => (
              <option key={key} value={key}>
                {t(GOAL_OPTION_KEYS[key])}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className={LABEL_CLASS}>{t('calculator.goals.paymentLimitLabel')}</span>
          <MoneyInput
            value={goal.monthlyPaymentLimitText}
            suffix="₪"
            ariaLabel={t('calculator.goals.paymentLimitLabel')}
            testId="goal-payment-limit"
            onChange={(raw, caret) => {
              const formatted = formatAmountWithCaret(raw, caret)
              updateGoalProfile({ monthlyPaymentLimitText: formatted.text })
              return formatted
            }}
          />
        </label>

        <label className="block">
          <span className={LABEL_CLASS}>{t('calculator.goals.payoffHorizonLabel')}</span>
          <input
            type="text"
            inputMode="numeric"
            className={FIELD_CLASS}
            data-testid="goal-payoff-horizon"
            aria-label={t('calculator.goals.payoffHorizonLabel')}
            value={goal.payoffHorizonYearsText}
            onChange={(event) =>
              updateGoalProfile({ payoffHorizonYearsText: sanitizeYears(event.target.value) })
            }
          />
        </label>

        <label className="block">
          <span className={LABEL_CLASS}>{t('calculator.goals.cashReserveLabel')}</span>
          <MoneyInput
            value={goal.cashReserveText}
            suffix="₪"
            ariaLabel={t('calculator.goals.cashReserveLabel')}
            testId="goal-cash-reserve"
            onChange={(raw, caret) => {
              const formatted = formatAmountWithCaret(raw, caret)
              updateGoalProfile({ cashReserveText: formatted.text })
              return formatted
            }}
          />
        </label>

        <label className="block">
          <span className={LABEL_CLASS}>{t('calculator.goals.riskPreferenceLabel')}</span>
          <select
            className={FIELD_CLASS}
            data-testid="goal-risk"
            value={goal.riskPreference}
            onChange={(event) =>
              updateGoalProfile({ riskPreference: event.target.value as GoalRiskPreference | '' })
            }
          >
            <option value="">{t('calculator.goals.riskNone')}</option>
            {(Object.keys(RISK_OPTION_KEYS) as GoalRiskPreference[]).map((key) => (
              <option key={key} value={key}>
                {t(RISK_OPTION_KEYS[key])}
              </option>
            ))}
          </select>
        </label>
      </div>

      {occupancyMismatch && (
        <p className="mt-2 text-xs text-ink-muted" data-testid="goal-occupancy-mismatch">
          {t('calculator.goals.occupancyMismatch')}
        </p>
      )}

      {isInvestment && (
        <div className="mt-4 border-t border-line-soft pt-3">
          <h3 className="text-sm font-semibold text-ink">{t('calculator.goals.rentalHeading')}</h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            {t('calculator.goals.rentalIntro')}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={LABEL_CLASS}>{t('calculator.goals.rentLabel')}</span>
              <MoneyInput
                value={goal.rental.monthlyRentText}
                suffix="₪"
                ariaLabel={t('calculator.goals.rentLabel')}
                testId="rental-rent"
                onChange={(raw, caret) => {
                  const formatted = formatAmountWithCaret(raw, caret)
                  updateGoalRental({ monthlyRentText: formatted.text })
                  return formatted
                }}
              />
            </label>
            <label className="block">
              <span className={LABEL_CLASS}>{t('calculator.goals.vacancyLabel')}</span>
              <input
                type="text"
                inputMode="decimal"
                className={FIELD_CLASS}
                data-testid="rental-vacancy"
                aria-label={t('calculator.goals.vacancyLabel')}
                value={goal.rental.vacancyPercentText}
                onChange={(event) =>
                  updateGoalRental({ vacancyPercentText: sanitizePercent(event.target.value) })
                }
              />
            </label>
            <label className="block">
              <span className={LABEL_CLASS}>{t('calculator.goals.expensesLabel')}</span>
              <MoneyInput
                value={goal.rental.monthlyExpensesText}
                suffix="₪"
                ariaLabel={t('calculator.goals.expensesLabel')}
                testId="rental-expenses"
                onChange={(raw, caret) => {
                  const formatted = formatAmountWithCaret(raw, caret)
                  updateGoalRental({ monthlyExpensesText: formatted.text })
                  return formatted
                }}
              />
            </label>
            <label className="block">
              <span className={LABEL_CLASS}>{t('calculator.goals.insuranceLabel')}</span>
              <MoneyInput
                value={goal.rental.monthlyInsuranceText}
                suffix="₪"
                ariaLabel={t('calculator.goals.insuranceLabel')}
                testId="rental-insurance"
                onChange={(raw, caret) => {
                  const formatted = formatAmountWithCaret(raw, caret)
                  updateGoalRental({ monthlyInsuranceText: formatted.text })
                  return formatted
                }}
              />
            </label>
            <label className="block">
              <span className={LABEL_CLASS}>{t('calculator.goals.otherCostsLabel')}</span>
              <MoneyInput
                value={goal.rental.otherMonthlyCostsText}
                suffix="₪"
                ariaLabel={t('calculator.goals.otherCostsLabel')}
                testId="rental-other-costs"
                onChange={(raw, caret) => {
                  const formatted = formatAmountWithCaret(raw, caret)
                  updateGoalRental({ otherMonthlyCostsText: formatted.text })
                  return formatted
                }}
              />
            </label>
          </div>
        </div>
      )}

      {!untouched && (
        <div className="mt-4 border-t border-line-soft pt-3" data-testid="goal-results">
          <h3 className="text-sm font-semibold text-ink">
            {t('calculator.goals.resultsHeading')}
          </h3>
          <ul className="mt-2 space-y-1 text-sm text-ink">
            {evaluation.paymentLimitStatus === 'within' && (
              <li data-testid="goal-payment-status">
                {t('calculator.goals.paymentWithin', {
                  payment: formatCurrency(vm.snapshot.totals.firstPayment),
                  limit: formatCurrency(evaluation.paymentLimit ?? 0),
                })}
              </li>
            )}
            {evaluation.paymentLimitStatus === 'over' && (
              <li data-testid="goal-payment-status">
                {t('calculator.goals.paymentOver', {
                  payment: formatCurrency(vm.snapshot.totals.firstPayment),
                  limit: formatCurrency(evaluation.paymentLimit ?? 0),
                })}
              </li>
            )}
            {evaluation.paymentLimitStatus === 'noPayment' && (
              <li data-testid="goal-payment-status">{t('calculator.goals.paymentNoPayment')}</li>
            )}
            {evaluation.payoffHorizonYears !== null &&
              (evaluation.horizonStatus === 'within' ? (
                <li data-testid="goal-horizon-status">
                  {t('calculator.goals.horizonWithin', {
                    term: termYears,
                    horizon: evaluation.payoffHorizonYears,
                  })}
                </li>
              ) : evaluation.horizonStatus === 'over' ? (
                <li data-testid="goal-horizon-status">
                  {t('calculator.goals.horizonOver', {
                    term: termYears,
                    horizon: evaluation.payoffHorizonYears,
                  })}
                </li>
              ) : null)}
            {evaluation.cashReserve !== null && (
              <li data-testid="goal-cash-reserve-status">
                {t('calculator.goals.cashReserveEntered', {
                  amount: formatCurrency(evaluation.cashReserve),
                })}
              </li>
            )}
            {evaluation.riskPreference !== null && (
              <li data-testid="goal-risk-status">
                {t('calculator.goals.riskEntered', {
                  risk: t(RISK_OPTION_KEYS[evaluation.riskPreference]),
                })}
              </li>
            )}
          </ul>

          {rental && (
            <div className="mt-3 rounded-lg border border-line-soft p-3" data-testid="rental-summary">
              <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">{t('calculator.goals.rentalGross')}</dt>
                  <dd className="text-ink">
                    {rental.grossRent === null
                      ? t('calculator.goals.notEntered')
                      : formatCurrency(rental.grossRent)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">
                    {rental.vacancyPercent === null
                      ? t('calculator.goals.vacancyLabel')
                      : t('calculator.goals.rentalVacancy', {
                          percent: formatRatePercent(rental.vacancyPercent),
                        })}
                  </dt>
                  <dd className="text-ink">
                    {rental.vacancyAllowance === null
                      ? t('calculator.goals.notEntered')
                      : formatCurrency(rental.vacancyAllowance)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">{t('calculator.goals.rentalEffective')}</dt>
                  <dd className="text-ink">
                    {rental.effectiveRent === null
                      ? t('calculator.goals.notEntered')
                      : formatCurrency(rental.effectiveRent)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">{t('calculator.goals.rentalCosts')}</dt>
                  <dd className="text-ink">{formatCurrency(rental.declaredMonthlyCosts)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">{t('calculator.goals.rentalNetBefore')}</dt>
                  <dd className="text-ink">
                    {rental.netBeforeMortgage === null
                      ? t('calculator.goals.notEntered')
                      : formatCurrency(rental.netBeforeMortgage)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">{t('calculator.goals.rentalPayment')}</dt>
                  <dd className="text-ink">
                    {rental.monthlyPayment === null
                      ? t('calculator.goals.notEntered')
                      : formatCurrency(rental.monthlyPayment)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">{t('calculator.goals.rentalNetAfter')}</dt>
                  <dd className="text-ink">
                    {rental.netAfterMortgage === null
                      ? t('calculator.goals.notEntered')
                      : formatCurrency(rental.netAfterMortgage)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">{t('calculator.goals.rentalCoverage')}</dt>
                  <dd className="text-ink">
                    {rental.rentCoverageRatio === null
                      ? t('calculator.goals.notEntered')
                      : t('calculator.goals.rentalCoverageValue', {
                          ratio: formatRatio(rental.rentCoverageRatio),
                        })}
                  </dd>
                </div>
              </dl>
              {rental.grossRentCoversPayment !== null && (
                <p className="mt-2 text-xs text-ink-muted">{t('calculator.goals.grossCoversNote')}</p>
              )}
            </div>
          )}

          {isInvestment && (
            <div className="mt-3 text-xs text-ink-muted" data-testid="rental-omitted">
              <p className="font-medium text-ink">{t('calculator.goals.omittedHeading')}</p>
              <ul className="mt-1 list-disc space-y-0.5 ps-5">
                {OMITTED_RENTAL_COST_KEYS.map((key) => (
                  <li key={key}>{t(OMITTED_KEYS[key])}</li>
                ))}
              </ul>
              <p className="mt-1">{t('calculator.goals.omittedNote')}</p>
            </div>
          )}

          {evaluation.missing.length > 0 && (
            <div className="mt-3 text-xs text-ink-muted" data-testid="goal-missing">
              <p className="font-medium text-ink">{t('calculator.goals.missingHeading')}</p>
              <ul className="mt-1 list-disc space-y-0.5 ps-5">
                {evaluation.missing.map((key) => (
                  <li key={key}>{MISSING_KEYS[key] ? t(MISSING_KEYS[key]) : key}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-3 text-xs leading-relaxed text-ink-muted">
            {t('calculator.goals.disclaimer')}
          </p>
        </div>
      )}
    </details>
  )
}

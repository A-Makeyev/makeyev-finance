import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useCalculatorStore } from '@/stores/calculatorStore'
import {
  buildRentalAnalysis,
  buildTermAlternatives,
  compareRepaymentMethods,
  explainTrack,
  type AnalysisTrack,
  type MethodComparison,
  type PaymentTrajectory,
  type RentalScenarioId,
  type TrackExplanation,
  type TrackFactor,
} from '@/lib/mixAnalysis'
import { FALLBACK_INFLATION, type TrackType } from '@/lib/amortization'
import {
  isGoalProfileUntouched,
  occupancyForPurpose,
  parseGoalAmountText,
} from '@/lib/mortgageGoals'
import { formatCurrency, formatRatePercent, formatRatio } from '@/lib/format'
import { useCalculatorViewModel } from './useCalculatorViewModel'

const TRAJECTORY_KEYS: Record<PaymentTrajectory, string> = {
  level: 'calculator.analysis.trajectoryLevel',
  decreasing: 'calculator.analysis.trajectoryDecreasing',
  increasing: 'calculator.analysis.trajectoryIncreasing',
}

const SCENARIO_KEYS: Record<RentalScenarioId, string> = {
  base: 'calculator.analysis.base',
  rentDown: 'calculator.analysis.rentDown',
  vacancyUp: 'calculator.analysis.vacancyUp',
  paymentUp: 'calculator.analysis.paymentUp',
  combined: 'calculator.analysis.combined',
}

const RENTAL_MISSING_KEYS: Record<string, string> = {
  rent: 'calculator.goals.missingRent',
  vacancy: 'calculator.goals.missingVacancy',
  expenses: 'calculator.goals.missingExpenses',
  insurance: 'calculator.goals.missingInsurance',
  payment: 'calculator.analysis.missingPayment',
}

const CARD = 'rounded-lg border border-line-strong bg-surface-card p-3'
const HEADING = 'text-sm font-semibold text-ink'
const MUTED = 'text-xs text-ink-muted'

/**
 * Step 35 scenario analysis: calculation-backed explanations for every track,
 * a Spitzer versus equal-principal comparison from the shared engine, and the
 * goal-based alternatives from the Step 34 goal profile (owner-occupied term
 * comparison or rental cash flow, downside cases and debt trajectory).
 *
 * It shows figures and assumptions only. It never picks a mix or track, and
 * missing inputs stay "not entered" instead of being filled with defaults.
 */
export function ScenarioAnalysisSection() {
  const { t } = useTranslation()
  const vm = useCalculatorViewModel()
  const goal = useCalculatorStore((s) => s.goalProfile)
  const purpose = useCalculatorStore((s) => s.purpose)
  const termYears = useCalculatorStore((s) => s.termYears)

  const analysis = useMemo(() => {
    const tracks: AnalysisTrack[] = vm.snapshot.scheduleTracks.map((track) => ({
      amount: track.amount,
      type: track.type,
      years: track.years,
      annualRatePercent: track.annualRatePercent,
      method: track.method,
      resetMonths: track.resetMonths,
      graceMonths: track.graceMonths,
      graceMode: track.graceMode,
    }))

    if (vm.snapshot.isEmpty || tracks.length === 0) return null

    const annualInflation = vm.snapshot.annualInflation || FALLBACK_INFLATION
    const explanations: TrackExplanation[] = []
    const methodComparisons: Array<{
      index: number
      type: TrackType
      comparison: MethodComparison
    }> = []
    tracks.forEach((track, index) => {
      const explanation = explainTrack(track, annualInflation)
      if (explanation) explanations.push(explanation)
      const comparison = compareRepaymentMethods(track, annualInflation)
      if (comparison) methodComparisons.push({ index, type: track.type, comparison })
    })

    const paymentLimit = parseGoalAmountText(goal.monthlyPaymentLimitText)
    // While the goal profile is untouched, occupancy follows the purchase-purpose
    // select (the same default the goal panel uses), so an older investment mix
    // still gets the rental analysis.
    const occupancy = isGoalProfileUntouched(goal)
      ? occupancyForPurpose(purpose)
      : goal.occupancy
    const isInvestment = occupancy === 'investment'
    const termAlternatives = isInvestment
      ? null
      : buildTermAlternatives(tracks, termYears, paymentLimit, annualInflation)
    const rentalAnalysis = isInvestment
      ? buildRentalAnalysis({ tracks, rental: goal.rental, annualInflation })
      : null

    return { annualInflation, explanations, methodComparisons, termAlternatives, rentalAnalysis }
  }, [vm.snapshot, goal, purpose, termYears])

  if (!analysis) return null
  const { annualInflation, explanations, methodComparisons, termAlternatives, rentalAnalysis } =
    analysis

  const factorLabel = (factor: TrackFactor, resetMonths: number): string => {
    switch (factor) {
      case 'variableRate':
        return t('calculator.analysis.factorVariable')
      case 'rateReset':
        return t('calculator.analysis.factorReset', { months: resetMonths })
      case 'cpiIndexed':
        return t('calculator.analysis.factorCpi')
      case 'graceInterestOnly':
        return t('calculator.analysis.factorGraceInterest')
      case 'graceFullDeferral':
        return t('calculator.analysis.factorGraceFull')
      case 'equalPrincipal':
        return t('calculator.analysis.factorEqualPrincipal')
    }
  }

  return (
    <section
      className="schedule-section analysis-section"
      data-testid="scenario-analysis"
    >
      <div className="section-heading">
        <div>
          <h2>{t('calculator.analysis.heading')}</h2>
        </div>
      </div>

      <p className="mb-3 text-sm text-ink-muted">{t('calculator.analysis.lead')}</p>

      <div className="mb-4 rounded-lg border border-line-soft bg-surface-soft p-3">
        <h3 className={HEADING}>{t('calculator.analysis.assumptionsHeading')}</h3>
        <ul className="mt-1 list-disc space-y-0.5 ps-5 text-xs text-ink-muted">
          <li>{t('calculator.analysis.assumptionRate')}</li>
          <li>
            {t('calculator.analysis.assumptionCpi', {
              cpi: formatRatePercent(annualInflation * 100),
            })}
          </li>
          <li>{t('calculator.analysis.assumptionResets')}</li>
          <li>{t('calculator.analysis.assumptionFees')}</li>
          <li>{t('calculator.analysis.assumptionNoRecommendation')}</li>
        </ul>
      </div>

      <div className="mb-4" data-testid="track-explanations">
        <h3 className={`${HEADING} mb-2`}>{t('calculator.analysis.trackHeading')}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {explanations.map((entry, index) => (
            <article key={`${entry.type}-${index}`} className={CARD}>
              <h4 className="text-sm font-semibold text-ink">
                {t(`calculator.trackTypes.${entry.type}`)} ·{' '}
                {formatRatePercent(entry.annualRatePercent)}%
              </h4>
              <p className={`mt-0.5 ${MUTED}`}>
                {t(`calculator.track.method${entry.method === 'equalPrincipal' ? 'EqualPrincipal' : 'Spitzer'}`)}{' '}
                · {t('calculator.analysis.termColumn')}: {entry.years}
              </p>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                <dt className="text-ink-muted">{t('calculator.analysis.firstPayment')}</dt>
                <dd className="text-end text-ink">{formatCurrency(entry.firstPayment)}</dd>
                <dt className="text-ink-muted">{t('calculator.analysis.highestPayment')}</dt>
                <dd className="text-end text-ink">{formatCurrency(entry.highestPayment)}</dd>
                <dt className="text-ink-muted">{t('calculator.analysis.totalPaid')}</dt>
                <dd className="text-end text-ink">{formatCurrency(entry.totalPaid)}</dd>
                <dt className="text-ink-muted">{t('calculator.analysis.interest')}</dt>
                <dd className="text-end text-ink">{formatCurrency(entry.totalInterest)}</dd>
                <dt className="text-ink-muted">{t('calculator.analysis.indexation')}</dt>
                <dd className="text-end text-ink">{formatCurrency(entry.totalIndexation)}</dd>
                <dt className="text-ink-muted">{t('calculator.analysis.paybackRatio')}</dt>
                <dd className="text-end text-ink">{formatRatio(entry.paybackRatio)}</dd>
              </dl>
              <p className={`mt-2 ${MUTED}`}>
                {t('calculator.analysis.trajectoryLabel')}:{' '}
                {t(TRAJECTORY_KEYS[entry.paymentTrajectory])}
              </p>
              {entry.factors.length > 0 && (
                <ul className="mt-1 list-disc space-y-0.5 ps-5 text-xs text-ink-muted">
                  {entry.factors.map((factor) => (
                    <li key={factor}>{factorLabel(factor, entry.resetMonths)}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      </div>

      {methodComparisons.length > 0 && (
        <div className="mb-4" data-testid="method-comparison">
          <h3 className={HEADING}>{t('calculator.analysis.methodComparisonHeading')}</h3>
          <p className={`mt-1 ${MUTED}`}>{t('calculator.analysis.methodComparisonLead')}</p>
          <div
            className="mt-2 overflow-x-auto"
            role="region"
            aria-label={t('calculator.analysis.methodComparisonHeading')}
            tabIndex={0}
          >
            <table
              className="w-full min-w-[560px] text-sm"
              aria-label={t('calculator.analysis.methodComparisonHeading')}
            >
              <thead>
                <tr className="border-b border-line-soft text-start text-xs text-ink-muted">
                  <th className="py-1 pe-3 text-start font-medium">
                    {t('calculator.analysis.methodTrackColumn')}
                  </th>
                  <th className="py-1 pe-3 text-start font-medium">
                    {t('calculator.analysis.methodOptionColumn')}
                  </th>
                  <th className="py-1 pe-3 text-start font-medium">
                    {t('calculator.analysis.firstPayment')}
                  </th>
                  <th className="py-1 pe-3 text-start font-medium">
                    {t('calculator.analysis.totalPaid')}
                  </th>
                  <th className="py-1 pe-3 text-start font-medium">
                    {t('calculator.analysis.interest')}
                  </th>
                  <th className="py-1 text-start font-medium">
                    {t('calculator.analysis.indexation')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {methodComparisons.map(({ index, type, comparison }) => {
                  const options = [
                    {
                      key: 'spitzer',
                      label: t('calculator.track.methodSpitzer'),
                      snapshot: comparison.spitzer,
                    },
                    {
                      key: 'equalPrincipal',
                      label: t('calculator.track.methodEqualPrincipal'),
                      snapshot: comparison.equalPrincipal,
                    },
                  ]
                  return options.map(({ key, label, snapshot }, optionIndex) => (
                    <tr key={`${index}-${key}`} className="border-b border-line-soft">
                      {optionIndex === 0 && (
                        <td rowSpan={2} className="py-1 pe-3 align-top text-ink">
                          {t(`calculator.trackTypes.${type}`)}
                        </td>
                      )}
                      <td className="py-1 pe-3 text-ink-muted">{label}</td>
                      <td className="py-1 pe-3 text-ink">
                        {formatCurrency(snapshot.firstPayment)}
                      </td>
                      <td className="py-1 pe-3 text-ink">{formatCurrency(snapshot.totalPaid)}</td>
                      <td className="py-1 pe-3 text-ink">
                        {formatCurrency(snapshot.totalInterest)}
                      </td>
                      <td className="py-1 text-ink">{formatCurrency(snapshot.totalIndexation)}</td>
                    </tr>
                  ))
                })}
              </tbody>
            </table>
          </div>
          <p className={`mt-2 ${MUTED}`}>{t('calculator.analysis.methodTradeoff')}</p>
        </div>
      )}

      {termAlternatives && (
        <div className="mb-4" data-testid="term-alternatives">
          <h3 className={HEADING}>{t('calculator.analysis.termHeading')}</h3>
          <p className={`mt-1 ${MUTED}`}>{t('calculator.analysis.termLead')}</p>
          {termAlternatives.reason === 'noTracks' ? (
            <p className={`mt-2 ${MUTED}`}>{t('calculator.analysis.noTracks')}</p>
          ) : (
            <>
              <div
                className="mt-2 overflow-x-auto"
                role="region"
                aria-label={t('calculator.analysis.termHeading')}
                tabIndex={0}
              >
                <table
                  className="w-full min-w-[480px] text-sm"
                  aria-label={t('calculator.analysis.termHeading')}
                >
                  <thead>
                    <tr className="border-b border-line-soft text-xs text-ink-muted">
                      <th className="py-1 pe-3 text-start font-medium">
                        {t('calculator.analysis.methodOptionColumn')}
                      </th>
                      <th className="py-1 pe-3 text-start font-medium">
                        {t('calculator.analysis.termColumn')}
                      </th>
                      <th className="py-1 pe-3 text-start font-medium">
                        {t('calculator.analysis.firstPayment')}
                      </th>
                      <th className="py-1 pe-3 text-start font-medium">
                        {t('calculator.analysis.totalPaid')}
                      </th>
                      <th className="py-1 text-start font-medium">
                        {t('calculator.analysis.interest')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {termAlternatives.lowerPayment && (
                      <tr className="border-b border-line-soft">
                        <td className="py-1 pe-3 text-ink">
                          {t('calculator.analysis.lowerPaymentOption')}
                        </td>
                        <td className="py-1 pe-3 text-ink">
                          {termAlternatives.lowerPayment.termYears}
                        </td>
                        <td className="py-1 pe-3 text-ink">
                          {formatCurrency(termAlternatives.lowerPayment.firstPayment)}
                        </td>
                        <td className="py-1 pe-3 text-ink">
                          {formatCurrency(termAlternatives.lowerPayment.totalPaid)}
                        </td>
                        <td className="py-1 text-ink">
                          {formatCurrency(
                            termAlternatives.lowerPayment.totalInterest +
                              termAlternatives.lowerPayment.totalIndexation,
                          )}
                        </td>
                      </tr>
                    )}
                    {termAlternatives.shorterAffordable && (
                      <tr className="border-b border-line-soft">
                        <td className="py-1 pe-3 text-ink">
                          {t('calculator.analysis.shorterAffordable')}
                        </td>
                        <td className="py-1 pe-3 text-ink">
                          {termAlternatives.shorterAffordable.termYears}
                        </td>
                        <td className="py-1 pe-3 text-ink">
                          {formatCurrency(termAlternatives.shorterAffordable.firstPayment)}
                        </td>
                        <td className="py-1 pe-3 text-ink">
                          {formatCurrency(termAlternatives.shorterAffordable.totalPaid)}
                        </td>
                        <td className="py-1 text-ink">
                          {formatCurrency(
                            termAlternatives.shorterAffordable.totalInterest +
                              termAlternatives.shorterAffordable.totalIndexation,
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {termAlternatives.reason === 'noPaymentLimit' && (
                <p className={`mt-2 ${MUTED}`} data-testid="term-no-limit">
                  {t('calculator.analysis.noPaymentLimit')}
                </p>
              )}
              {termAlternatives.reason === 'noAffordableTerm' && (
                <p className={`mt-2 ${MUTED}`} data-testid="term-no-affordable">
                  {t('calculator.analysis.noAffordableTerm')}
                </p>
              )}
            </>
          )}
          <p className={`mt-2 ${MUTED}`}>{t('calculator.analysis.termDisclaimer')}</p>
        </div>
      )}

      {rentalAnalysis && (
        <div className="mb-4" data-testid="rental-analysis">
          <h3 className={HEADING}>{t('calculator.analysis.rentalHeading')}</h3>
          <p className={`mt-1 ${MUTED}`}>{t('calculator.analysis.rentalLead')}</p>
          {rentalAnalysis.missing.includes('rent') && (
            <p className={`mt-2 ${MUTED}`} data-testid="rental-rent-missing">
              {t('calculator.analysis.rentMissing')}
            </p>
          )}
          <div
            className="mt-2 overflow-x-auto"
            role="region"
            aria-label={t('calculator.analysis.rentalHeading')}
            tabIndex={0}
          >
            <table
              className="w-full min-w-[560px] text-sm"
              aria-label={t('calculator.analysis.rentalHeading')}
            >
              <thead>
                <tr className="border-b border-line-soft text-xs text-ink-muted">
                  <th className="py-1 pe-3 text-start font-medium">
                    {t('calculator.analysis.scenarioColumn')}
                  </th>
                  <th className="py-1 pe-3 text-start font-medium">
                    {t('calculator.analysis.grossRent')}
                  </th>
                  <th className="py-1 pe-3 text-start font-medium">
                    {t('calculator.analysis.vacancyPercent')}
                  </th>
                  <th className="py-1 pe-3 text-start font-medium">
                    {t('calculator.analysis.netAfterMortgage')}
                  </th>
                  <th className="py-1 text-start font-medium">
                    {t('calculator.analysis.rentCoverage')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rentalAnalysis.scenarios.map((scenario) => (
                  <tr
                    key={scenario.id}
                    className="border-b border-line-soft"
                    data-testid={`rental-scenario-${scenario.id}`}
                  >
                    <td className="py-1 pe-3 text-ink">
                      {t(SCENARIO_KEYS[scenario.id], {
                        percent: rentalAnalysis.rentDropPercent,
                        points: rentalAnalysis.vacancyIncreasePoints,
                        bump: rentalAnalysis.rateBumpPercent,
                      })}
                    </td>
                    <td className="py-1 pe-3 text-ink">
                      {scenario.grossRent === null
                        ? t('calculator.analysis.notEntered')
                        : formatCurrency(scenario.grossRent)}
                    </td>
                    <td className="py-1 pe-3 text-ink">
                      {scenario.vacancyPercent === null
                        ? t('calculator.analysis.notEntered')
                        : `${formatRatePercent(scenario.vacancyPercent)}%`}
                    </td>
                    <td className="py-1 pe-3 text-ink">
                      {scenario.netAfterMortgage === null
                        ? t('calculator.analysis.notEntered')
                        : formatCurrency(scenario.netAfterMortgage)}
                    </td>
                    <td className="py-1 text-ink">
                      {scenario.rentCoverageRatio === null
                        ? t('calculator.analysis.notEntered')
                        : formatRatio(scenario.rentCoverageRatio)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rentalAnalysis.missing.length > 0 && (
            <div className={`mt-2 ${MUTED}`} data-testid="rental-missing">
              <p className="font-medium text-ink">{t('calculator.analysis.missingHeading')}</p>
              <ul className="mt-1 list-disc space-y-0.5 ps-5">
                {rentalAnalysis.missing.map((key) => (
                  <li key={key}>{t(RENTAL_MISSING_KEYS[key] ?? key)}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-3">
            <h4 className={HEADING}>{t('calculator.analysis.debtHeading')}</h4>
            <div
              className="mt-1 max-h-64 overflow-auto rounded border border-line-soft"
              role="region"
              aria-label={t('calculator.analysis.debtHeading')}
              tabIndex={0}
            >
              <table
                className="w-full text-xs"
                aria-label={t('calculator.analysis.debtHeading')}
              >
                <thead className="sticky top-0 bg-surface-soft">
                  <tr className="text-ink-muted">
                    <th className="py-1 pe-3 text-start font-medium">
                      {t('calculator.analysis.debtYear')}
                    </th>
                    <th className="py-1 text-start font-medium">
                      {t('calculator.analysis.debtBalance')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rentalAnalysis.debtTrajectory.map((point) => (
                    <tr key={point.year} className="border-t border-line-soft">
                      <td className="py-1 pe-3 text-ink">{point.year}</td>
                      <td className="py-1 text-ink">{formatCurrency(point.closingBalance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className={`mt-2 ${MUTED}`}>{t('calculator.analysis.rentalDisclaimer')}</p>
        </div>
      )}
    </section>
  )
}

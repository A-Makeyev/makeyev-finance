'use client'

import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from '@/router'
import { useAverageRates } from '@/services/rates'
import { averageRateForTerm } from '@/lib/averageRates'
import { useCalculatorStore } from '@/stores/calculatorStore'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { formatCurrency, formatRatePercent } from '@/lib/format'
import {
  ELIGIBILITY_RATE_CAP,
  ELIGIBILITY_RULES_VERSION,
  ELIGIBILITY_SOURCES,
  PRIORITY_AREAS,
  assessEligibility,
  createEligibilityAudit,
  type EligibilityAudit,
  type EligibilityInput,
  type EligibilityResult,
  type EligibilityRoute,
  type PriorityArea,
} from '@/lib/eligibility'

export function EligibilityPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { data: rates, isPending: ratesPending } = useAverageRates()

  const [route, setRoute] = useState<EligibilityRoute>('couple')
  const [noHome, setNoHome] = useState<boolean | null>(null)
  const [service, setService] = useState<boolean | null>(null)
  const [children, setChildren] = useState(0)
  const [yearsMarried, setYearsMarried] = useState(0)
  const [siblingsApplicant, setSiblingsApplicant] = useState(0)
  const [siblingsSpouse, setSiblingsSpouse] = useState(0)
  const [age, setAge] = useState(30)
  const [priorityArea, setPriorityArea] = useState<PriorityArea>('none')
  const [years, setYears] = useState(25)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    document.title = t('eligibility.metaTitle')
  }, [t])

  const input: EligibilityInput = useMemo(
    () => ({
      route,
      noHomeInLast10Years: noHome,
      serviceCompleted: service,
      priorityArea,
      yearsMarried: route === 'couple' ? yearsMarried : null,
      children: route === 'couple' ? children : null,
      siblingsApplicant: route === 'couple' || route === 'single' ? siblingsApplicant : null,
      siblingsSpouse: route === 'couple' ? siblingsSpouse : null,
      age: route === 'single' ? age : null,
    }),
    [route, noHome, service, priorityArea, yearsMarried, children, siblingsApplicant, siblingsSpouse, age],
  )

  const result: EligibilityResult = useMemo(() => assessEligibility(input), [input])

  const indexedTable = rates?.tables.find((table) => table.kind === 'indexed')
  const boiAverage = rates ? averageRateForTerm(rates.tables, 'indexed', years, ELIGIBILITY_RATE_CAP) : null
  const hasBoiAverage = Boolean(indexedTable?.rows[0]?.buckets && Object.keys(indexedTable.rows[0].buckets).length > 0)
  const ratePercent = boiAverage !== null ? Math.min(boiAverage, ELIGIBILITY_RATE_CAP) : ELIGIBILITY_RATE_CAP
  const rateSource: 'boiAverage' | 'certificate' = hasBoiAverage ? 'boiAverage' : 'certificate'

  const audit: EligibilityAudit | null = createEligibilityAudit({
    result,
    ratePercent,
    rateSource,
    boiAverageRate: hasBoiAverage ? boiAverage : null,
    boiAverageAsOf: indexedTable?.asOf ?? null,
    checkedAt: new Date().toISOString().slice(0, 10),
  })

  const canAdd = audit !== null

  function addTrack() {
    if (!audit) return
    const addedOk = useCalculatorStore.getState().addEligibilityTrack({
      amount: audit.baseLoan,
      rate: audit.ratePercent,
      years,
      audit,
    })
    if (addedOk) {
      setAdded(true)
      navigate('/calculators')
    }
  }

  const couple = route === 'couple'

  return (
    <div
      className="below-chrome min-h-screen bg-surface-page px-4 pb-20"
      dir={i18n.dir()}
      data-testid="eligibility-page"
    >
      <div className="mx-auto w-full max-w-4xl">
        <header className="max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {t('eligibility.heading')}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">
            {t('eligibility.subtitle')}
          </p>
        </header>

        <section className="mt-8 rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-ink">
              {t('eligibility.familyStatus')}
              <FlipSelect
                value={route}
                onChange={(value) => setRoute(value as EligibilityRoute)}
                className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink"
                testId="eligibility-family-status"
              >
                <option value="couple">{t('eligibility.familyStatusCouple')}</option>
                <option value="single">{t('eligibility.familyStatusSingle')}</option>
                <option value="singleParent">{t('eligibility.familyStatusSingleParent')}</option>
                <option value="other">{t('eligibility.familyStatusOleh')}</option>
              </FlipSelect>
            </label>

            <label className="text-sm font-medium text-ink">
              {t('eligibility.noHomeLabel')}
              <FlipSelect
                value={noHome === null ? '' : noHome ? 'yes' : 'no'}
                onChange={(value) => setNoHome(value === '' ? null : value === 'yes')}
                className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink"
                testId="eligibility-no-home"
              >
                <option value="">{t('eligibility.chooseOption')}</option>
                <option value="yes">{t('eligibility.yes')}</option>
                <option value="no">{t('eligibility.no')}</option>
              </FlipSelect>
            </label>

            <label className="text-sm font-medium text-ink">
              {t('eligibility.serviceLabel')}
              <FlipSelect
                value={service === null ? '' : service ? 'yes' : 'no'}
                onChange={(value) => setService(value === '' ? null : value === 'yes')}
                className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink"
                testId="eligibility-service"
              >
                <option value="">{t('eligibility.chooseOption')}</option>
                <option value="yes">{t('eligibility.yes')}</option>
                <option value="no">{t('eligibility.no')}</option>
              </FlipSelect>
            </label>

            <label className="text-sm font-medium text-ink">
              {t('eligibility.priorityAreaLabel')}
              <FlipSelect
                value={priorityArea}
                onChange={(value) => setPriorityArea(value as PriorityArea)}
                className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink"
                testId="eligibility-priority-area"
              >
                {PRIORITY_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area === 'unknown'
                      ? t('eligibility.priorityAreaUnknown')
                      : area === 'none'
                        ? t('eligibility.priorityAreaNone')
                        : area === 'A'
                          ? t('eligibility.priorityAreaA')
                          : t('eligibility.priorityAreaB')}
                  </option>
                ))}
              </FlipSelect>
            </label>

            {couple && (
              <>
                <label className="text-sm font-medium text-ink">
                  {t('eligibility.childrenLabel')}
                  <input
                    type="number"
                    min={0}
                    value={children}
                    onChange={(event) => setChildren(Math.max(0, Number(event.target.value) || 0))}
                    className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink"
                    data-testid="eligibility-children"
                  />
                </label>
                <label className="text-sm font-medium text-ink">
                  {t('eligibility.yearsMarriedLabel')}
                  <input
                    type="number"
                    min={0}
                    value={yearsMarried}
                    onChange={(event) => setYearsMarried(Math.max(0, Number(event.target.value) || 0))}
                    className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink"
                    data-testid="eligibility-years-married"
                  />
                </label>
                <label className="text-sm font-medium text-ink">
                  {t('eligibility.siblingsApplicantLabel')}
                  <input
                    type="number"
                    min={0}
                    value={siblingsApplicant}
                    onChange={(event) => setSiblingsApplicant(Math.max(0, Number(event.target.value) || 0))}
                    className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink"
                    data-testid="eligibility-siblings-applicant"
                  />
                </label>
                <label className="text-sm font-medium text-ink">
                  {t('eligibility.siblingsSpouseLabel')}
                  <input
                    type="number"
                    min={0}
                    value={siblingsSpouse}
                    onChange={(event) => setSiblingsSpouse(Math.max(0, Number(event.target.value) || 0))}
                    className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink"
                    data-testid="eligibility-siblings-spouse"
                  />
                </label>
              </>
            )}

            {route === 'single' && (
              <>
                <label className="text-sm font-medium text-ink">
                  {t('eligibility.ageLabel')}
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={age}
                    onChange={(event) => setAge(Math.max(1, Number(event.target.value) || 1))}
                    className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink"
                    data-testid="eligibility-age"
                  />
                </label>
                <label className="text-sm font-medium text-ink">
                  {t('eligibility.siblingsApplicantLabel')}
                  <input
                    type="number"
                    min={0}
                    value={siblingsApplicant}
                    onChange={(event) => setSiblingsApplicant(Math.max(0, Number(event.target.value) || 0))}
                    className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink"
                    data-testid="eligibility-siblings-applicant"
                  />
                </label>
              </>
            )}

            <label className="text-sm font-medium text-ink">
              {t('eligibility.yearsLabel')}
              <input
                type="number"
                min={5}
                max={30}
                value={years}
                onChange={(event) => setYears(Math.min(30, Math.max(5, Number(event.target.value) || 5)))}
                className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink"
                data-testid="eligibility-years"
              />
            </label>
          </div>
        </section>

        <section
          className="mt-6 rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
          data-testid="eligibility-result"
        >
          <h2 className="text-xl font-semibold text-ink">{t('eligibility.resultHeading')}</h2>

          {result.status === 'incomplete' && (
            <p role="status" className="mt-3 text-sm text-ink-muted" data-testid="eligibility-incomplete">
              {t('eligibility.incompleteNote')}
            </p>
          )}

          {result.status === 'review' && (
            <p role="status" className="mt-3 text-sm text-ink" data-testid="eligibility-review">
              {t('eligibility.reviewStatus')}
            </p>
          )}

          {result.status === 'notEligible' && (
            <p className="mt-3 text-sm text-danger" data-testid="eligibility-not-eligible">
              {t('eligibility.statusNotEligible')}
            </p>
          )}

          {result.status === 'eligible' && (
            <p className="mt-3 text-sm text-ink" data-testid="eligibility-eligible">
              {t('eligibility.statusEligible')}
            </p>
          )}

          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-ink-muted">{t('eligibility.pointsLabel')}</dt>
              <dd className="mt-1 text-lg font-bold text-ink tabular-nums" data-testid="eligibility-points">
                {result.points ?? '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">{t('eligibility.baseLoanLabel')}</dt>
              <dd className="mt-1 text-lg font-bold text-ink tabular-nums" data-testid="eligibility-base-loan">
                {result.baseLoan !== null ? formatCurrency(result.baseLoan) : '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">{t('eligibility.rateLabel')}</dt>
              <dd className="mt-1 text-lg font-bold text-ink tabular-nums" data-testid="eligibility-rate">
                {formatRatePercent(ratePercent)}
              </dd>
            </div>
          </dl>

          {result.reasons.length > 0 && (
            <ul className="mt-3 list-disc ps-5 text-sm text-danger" data-testid="eligibility-reasons">
              {result.reasons.map((reason) => (
                <li key={reason}>{t(`eligibility.reason.${reason}`, { defaultValue: reason })}</li>
              ))}
            </ul>
          )}

          {result.notes.length > 0 && (
            <ul className="mt-3 list-disc ps-5 text-xs text-ink-muted" data-testid="eligibility-notes">
              {result.notes.map((note) => (
                <li key={note}>{t(`eligibility.note.${note}`, { defaultValue: note })}</li>
              ))}
            </ul>
          )}

          <p className="mt-3 text-xs text-ink-muted">
            {rateSource === 'boiAverage'
              ? `${t('eligibility.rateSourceBoi')}: ${formatRatePercent(boiAverage ?? 0)}`
              : t('eligibility.boiAverageUnavailable')}
          </p>
          {ratesPending && <LoadingIndicator label={t('eligibility.loadingRates')} className="mt-3 w-full" />}
          <p className="mt-2 text-xs text-ink-muted">{t('eligibility.rateCapNote', { cap: ELIGIBILITY_RATE_CAP })}</p>
          <p className="mt-2 text-xs text-ink-muted">{t('eligibility.reviewNote')}</p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={addTrack}
              disabled={!canAdd}
              className="min-h-11 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-page disabled:cursor-not-allowed disabled:opacity-60"
              data-testid="eligibility-add-track"
            >
              {t('eligibility.addTrackButton')}
            </button>
            {added && (
              <span className="text-sm text-ink" data-testid="eligibility-added">
                {t('eligibility.addedNote')}
              </span>
            )}
            <Link
              to="/calculators"
              className="text-sm font-medium text-soft-dark-blue underline underline-offset-4 hover:opacity-80"
            >
              {t('combined.goToCalculator')}
            </Link>
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-ink">{t('eligibility.auditHeading')}</h2>
          <dl className="mt-3 grid gap-2 text-xs text-ink-muted sm:grid-cols-2">
            <div>
              <dt className="font-medium">{t('eligibility.sourceLabel')}</dt>
              <dd>
                <a
                  href={ELIGIBILITY_SOURCES.couple.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-soft-dark-blue underline underline-offset-4"
                  data-testid="eligibility-source-link"
                >
                  {t('eligibility.sourceLabel')}
                </a>
              </dd>
            </div>
            <div>
              <dt className="font-medium">{t('eligibility.sourceDateLabel')}</dt>
              <dd data-testid="eligibility-source-date">{ELIGIBILITY_SOURCES.couple.date}</dd>
            </div>
            <div>
              <dt className="font-medium">{t('eligibility.rulesVersionLabel')}</dt>
              <dd data-testid="eligibility-rules-version">{ELIGIBILITY_RULES_VERSION}</dd>
            </div>
            <div>
              <dt className="font-medium">{t('eligibility.boiAsOfLabel')}</dt>
              <dd data-testid="eligibility-boi-as-of">{indexedTable?.asOf ?? '-'}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  )
}
'use client'

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@/router'
import { authClient } from '@/lib/auth-client'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { useSavedMixes, type SavedMix } from '@/features/mixes/api'
import { summarizeSavedMix } from '@/features/mixes/summary'
import { formatCurrency, formatRatePercent } from '@/lib/format'
import {
  COMBINED_LOAN_CPI_ASSUMPTION,
  computeCombinedLoans,
  type CombinedLoanSchedule,
} from './combinedLoans'

/**
 * Combined household view of saved mixes.
 *
 * Saved mixes are independent loan records: this page only reads them. Selecting
 * two or more computes each schedule independently and shows their summed
 * monthly/yearly totals, keeping source labels, terms and links intact.
 */
export function CombinedPage() {
  const { t, i18n } = useTranslation()
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const signedIn = Boolean(session)
  const { data, isPending, isError } = useSavedMixes(signedIn)
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  useEffect(() => {
    document.title = t('combined.metaTitle')
  }, [t])

  const mixes = data?.mixes ?? []
  const selectedMixes = mixes.filter((mix) => selectedIds.includes(mix.id))
  const result = computeCombinedLoans(
    selectedMixes.map((mix) => ({
      id: mix.id,
      label: mix.label,
      tracks: mix.tracks,
      updatedAt: mix.updatedAt,
    })),
  )

  function toggle(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    )
  }

  return (
    <main
      className="below-chrome min-h-screen bg-surface-page px-4 pb-20"
      dir={i18n.dir()}
      data-testid="combined-page"
    >
      <div className="mx-auto w-full max-w-6xl">
        <header className="max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {t('combined.heading')}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">
            {t('combined.subtitle')}
          </p>
        </header>

        <div className="mt-8 space-y-6">
          {sessionPending && (
            <LoadingIndicator
              testId="combined-session-loading"
              label={t('combined.loading')}
              className="w-full"
            />
          )}

          {!sessionPending && !signedIn && (
            <section className="rounded-2xl border border-line-soft bg-surface-card p-6">
              <h2 className="text-xl font-semibold text-ink">
                {t('combined.signInTitle')}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
                {t('combined.signInBody')}
              </p>
              <Link
                to="/login?next=/combined"
                className="mt-4 inline-flex items-center rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-page"
                data-testid="combined-sign-in"
              >
                {t('combined.signInAction')}
              </Link>
            </section>
          )}

          {signedIn && isPending && (
            <LoadingIndicator
              testId="combined-loading"
              label={t('combined.loading')}
              className="w-full"
            />
          )}

          {signedIn && isError && (
            <p
              role="alert"
              className="rounded-xl border border-line-soft bg-surface-card p-4 text-sm text-danger"
              data-testid="combined-error"
            >
              {t('combined.loadError')}
            </p>
          )}

          {signedIn && !isPending && !isError && mixes.length === 0 && (
            <section className="rounded-2xl border border-line-soft bg-surface-card p-6">
              <h2 className="text-xl font-semibold text-ink">
                {t('combined.emptyTitle')}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
                {t('combined.emptyBody')}
              </p>
              <Link
                to="/calculators"
                className="mt-4 inline-flex items-center rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-page"
                data-testid="combined-go-calculator"
              >
                {t('combined.goToCalculator')}
              </Link>
            </section>
          )}

          {signedIn && !isPending && !isError && mixes.length > 0 && (
            <>
              <section
                className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
                aria-labelledby="combined-picker-heading"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="combined-picker-heading" className="text-xl font-semibold text-ink">
                    {t('combined.pickerHeading')}
                  </h2>
                  <p className="text-xs text-ink-muted" data-testid="combined-selected-count">
                    {t('combined.selectedCount', {
                      count: selectedMixes.length,
                      total: mixes.length,
                    })}
                  </p>
                </div>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-muted">
                  {t('combined.pickerHint')}
                </p>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {mixes.map((mix) => (
                    <PickerCard
                      key={mix.id}
                      mix={mix}
                      selected={selectedIds.includes(mix.id)}
                      onToggle={() => toggle(mix.id)}
                    />
                  ))}
                </div>

                {selectedMixes.length > 0 && selectedMixes.length < 2 && (
                  <p
                    className="mt-4 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-sm text-ink"
                    data-testid="combined-need-two"
                  >
                    {t('combined.needTwo')}
                  </p>
                )}
              </section>

              {selectedMixes.length >= 2 && (
                <>
                  {result.valid ? (
                    <section
                      className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
                      aria-labelledby="combined-summary-heading"
                      data-testid="combined-summary"
                    >
                      <h2 id="combined-summary-heading" className="text-xl font-semibold text-ink">
                        {t('combined.summaryHeading')}
                      </h2>
                      <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <SummaryCard
                          label={t('combined.firstPayment')}
                          value={formatCurrency(result.totals.firstPayment)}
                          testId="combined-first-payment"
                        />
                        <SummaryCard
                          label={t('combined.totalPrincipal')}
                          value={formatCurrency(result.principal)}
                          testId="combined-total-principal"
                        />
                        <SummaryCard
                          label={t('combined.totalPaid')}
                          value={formatCurrency(result.totals.totalPaid)}
                          testId="combined-total-paid"
                        />
                        <SummaryCard
                          label={t('combined.totalInterest')}
                          value={formatCurrency(result.totals.totalInterest)}
                          testId="combined-total-interest"
                        />
                        <SummaryCard
                          label={t('combined.totalIndexation')}
                          value={formatCurrency(result.totals.totalIndexation)}
                          testId="combined-total-indexation"
                        />
                        <SummaryCard
                          label={t('combined.maxTermYears')}
                          value={String(result.maxTermYears)}
                          testId="combined-max-term"
                        />
                      </dl>

                      <h3 className="mt-8 text-base font-semibold text-ink">
                        {t('combined.tableCaption')}
                      </h3>
                      <div
                        className="mt-3 overflow-x-auto rounded-xl border border-line-soft"
                        data-testid="combined-table-wrap"
                      >
                        <table className="w-full min-w-[620px] border-collapse text-sm">
                          <thead className="bg-surface-soft text-start text-xs text-ink-muted">
                            <tr>
                              {(
                                [
                                  ['year', 'combined.columns.year'],
                                  ['paid', 'combined.columns.paid'],
                                  ['principal', 'combined.columns.principal'],
                                  ['interest', 'combined.columns.interest'],
                                  ['indexation', 'combined.columns.indexation'],
                                  ['closing', 'combined.columns.closing'],
                                ] as const
                              ).map(([key, labelKey]) => (
                                <th key={key} scope="col" className="px-3 py-2 text-start font-semibold">
                                  {t(labelKey)}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {result.yearlyRows.map((row) => (
                              <tr
                                key={row.year}
                                className="border-t border-line-soft text-ink"
                                data-testid={`combined-year-${row.year}`}
                              >
                                <th scope="row" className="px-3 py-2 text-start font-medium">
                                  {row.year}
                                </th>
                                <td className="px-3 py-2 tabular-nums">{formatCurrency(row.paid)}</td>
                                <td className="px-3 py-2 tabular-nums">{formatCurrency(row.principal)}</td>
                                <td className="px-3 py-2 tabular-nums">{formatCurrency(row.interest)}</td>
                                <td className="px-3 py-2 tabular-nums">{formatCurrency(row.indexation)}</td>
                                <td className="px-3 py-2 tabular-nums">{formatCurrency(row.closing)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="mt-4 text-xs leading-relaxed text-ink-muted">
                        {t('combined.timelineNote')}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                        {t('combined.feesNote')}
                      </p>
                    </section>
                  ) : (
                    <p
                      role="alert"
                      className="rounded-xl border border-line-soft bg-surface-card p-4 text-sm text-danger"
                      data-testid="combined-invalid"
                    >
                      {t('combined.invalidSource')}
                    </p>
                  )}

                  <section
                    className="space-y-4"
                    aria-labelledby="combined-loans-heading"
                    data-testid="combined-loans"
                  >
                    <h2 id="combined-loans-heading" className="text-xl font-semibold text-ink">
                      {t('combined.loanHeading')}
                    </h2>
                    {result.loans.map((loan) => (
                      <CombinedLoanCard key={loan.id} loan={loan} />
                    ))}
                  </section>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  )
}

function PickerCard({
  mix,
  selected,
  onToggle,
}: {
  mix: SavedMix
  selected: boolean
  onToggle: () => void
}) {
  const { t, i18n } = useTranslation()
  const summary = summarizeSavedMix(mix.tracks)
  const updated = formatSavedDate(mix.updatedAt, i18n.language)

  return (
    <label
      className={
        selected
          ? 'flex cursor-pointer items-start gap-3 rounded-xl border border-soft-blue bg-surface-soft p-4'
          : 'flex cursor-pointer items-start gap-3 rounded-xl border border-line-soft bg-surface-page p-4 transition-colors hover:bg-surface-soft'
      }
      data-testid={`combined-source-${mix.id}`}
    >
      <input
        type="checkbox"
        checked={selected}
        onChange={onToggle}
        aria-label={`${t('combined.selectLabel')} ${mix.label}`}
        className="mt-1 h-4 w-4 shrink-0 accent-[var(--soft-blue)]"
        data-testid={`combined-source-checkbox-${mix.id}`}
      />
      <span className="min-w-0">
        <span className="block font-semibold text-ink">{mix.label}</span>
        <span className="mt-1 block text-xs leading-relaxed text-ink-muted">
          {t('combined.loanMeta', { tracks: mix.tracks.length })}
          {updated ? ` · ${t('combined.sourceUpdated', { date: updated })}` : ''}
        </span>
        <span className="mt-1 block text-xs text-ink">
          {formatCurrency(summary.monthlyPayment)} · {formatCurrency(summary.totalAmount)}
        </span>
      </span>
    </label>
  )
}

function SummaryCard({
  label,
  value,
  testId,
}: {
  label: string
  value: string
  testId: string
}) {
  return (
    <div className="rounded-xl border border-line-soft bg-surface-soft p-4">
      <dt className="text-xs font-medium text-ink-muted">{label}</dt>
      <dd className="mt-1 text-lg font-bold text-ink tabular-nums" data-testid={testId}>
        {value}
      </dd>
    </div>
  )
}

function CombinedLoanCard({ loan }: { loan: CombinedLoanSchedule }) {
  const { t, i18n } = useTranslation()
  const updated = formatSavedDate(loan.updatedAt, i18n.language)
  const cpiPercent = formatRatePercent(COMBINED_LOAN_CPI_ASSUMPTION * 100)

  return (
    <article
      className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
      data-testid={`combined-loan-${loan.id}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-ink">{loan.label}</h3>
          <p className="mt-1 text-xs text-ink-muted">
            {updated ? `${t('combined.sourceUpdated', { date: updated })} · ` : ''}
            {t('combined.loanMeta', { tracks: loan.tracks.length })}
          </p>
        </div>
        <Link
          to={`/calculators?mix=${encodeURIComponent(loan.id)}`}
          className="text-sm font-medium text-soft-dark-blue underline underline-offset-4 hover:opacity-80"
          data-testid={`combined-open-source-${loan.id}`}
        >
          {t('combined.openSource')}
        </Link>
      </div>

      {loan.error ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          {t(`combined.${loan.error === 'too_many_tracks' ? 'tooManyTracks' : loan.error === 'empty' ? 'emptySource' : 'invalidTrack'}`)}
        </p>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <LoanMetric label={t('combined.firstPaymentShort')} value={formatCurrency(loan.totals.firstPayment)} />
            <LoanMetric label={t('combined.totalPaidShort')} value={formatCurrency(loan.totals.totalPaid)} />
            <LoanMetric label={t('combined.totalInterestShort')} value={formatCurrency(loan.totals.totalInterest)} />
            <LoanMetric label={t('combined.totalIndexationShort')} value={formatCurrency(loan.totals.totalIndexation)} />
            <LoanMetric label={t('combined.maxTermShort')} value={String(loan.maxTermYears)} />
          </dl>
          <p className="mt-3 text-xs text-ink-muted">
            {t('combined.cpiAssumption', { rate: cpiPercent })}
          </p>
          <ul className="mt-4 space-y-2 border-t border-line-soft pt-4">
            {loan.tracks.map((track, index) => (
              <li key={index} className="text-sm leading-relaxed text-ink">
                {t('combined.trackLine', {
                  type: t(`calculator.trackTypes.${track.type}`),
                  amount: formatCurrency(track.principal),
                  rate: formatRatePercent(track.annualRatePercent),
                  years: track.years,
                })}
                <span className="block text-xs text-ink-muted">
                  {track.resetMonths > 0
                    ? t('combined.resetEveryMonths', { months: track.resetMonths })
                    : t('combined.noReset')}
                  {track.graceMonths > 0
                    ? ` · ${t('combined.grace', { months: track.graceMonths })}`
                    : ''}
                  {` · ${t(track.method === 'equalPrincipal' ? 'calculator.track.methodEqualPrincipal' : 'calculator.track.methodSpitzer')}`}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </article>
  )
}

function LoanMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-ink tabular-nums">{value}</dd>
    </div>
  )
}

function formatSavedDate(value: string | null, locale: string): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date)
}

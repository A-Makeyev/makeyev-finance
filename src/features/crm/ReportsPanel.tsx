'use client'

import { useTranslation } from 'react-i18next'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { ADVISOR_REPORT_EXPORT_URL, useAdvisorReport } from './reportsApi'
import { stageLabel } from './stageLabels'

/**
 * Scoped advisor report on /advisor: cases by stage, open and overdue tasks,
 * workflow durations and survey outcomes. Every figure comes from stored
 * records in the caller's scope. The CSV export uses the same server-side
 * scope and report builder, and small samples are flagged, never hidden.
 */

const SECTION_CLASS = 'rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

export function ReportsPanel() {
  const { t, i18n } = useTranslation()
  const reportQuery = useAdvisorReport(true)
  const view = reportQuery.data

  return (
    <section className={SECTION_CLASS} data-testid="advisor-reports">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-ink">{t('advisorReports.heading')}</h2>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-muted">
            {t('advisorReports.subtitle')}
          </p>
        </div>
        {view && (
          <a
            href={ADVISOR_REPORT_EXPORT_URL}
            download
            className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING}`}
            data-testid="advisor-report-export"
          >
            {t('advisorReports.exportCsv')}
          </a>
        )}
      </div>

      {reportQuery.isPending && (
        <LoadingIndicator
          testId="reports-loading"
          label={t('advisorReports.loading')}
          className="mt-4 w-full"
        />
      )}
      {reportQuery.isError && (
        <p role="alert" className="mt-4 text-sm text-danger" data-testid="reports-error">
          {t('advisorReports.loadError')}
        </p>
      )}

      {view && (
        <div className="mt-4 flex flex-col gap-5">
          <p className="text-xs text-ink-muted" data-testid="reports-meta">
            {t(
              view.scope === 'admin'
                ? 'advisorReports.scopeAdmin'
                : 'advisorReports.scopeShared',
            )}
            {' ~ '}
            {t('advisorReports.generatedAt', {
              date: new Intl.DateTimeFormat(i18n.language === 'he' ? 'he-IL' : 'en-GB', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(new Date(view.generatedAt)),
            })}
          </p>
          <p className="text-xs leading-relaxed text-ink-muted">{t('advisorReports.sourceNote')}</p>

          <div className="rounded-xl border border-line-soft bg-surface-page p-4">
            <h3 className="text-base font-semibold text-ink">{t('advisorReports.casesHeading')}</h3>
            <p className="mt-1 text-sm text-ink" data-testid="reports-cases-total">
              {t('advisorReports.casesTotal', { count: view.report.totals.cases })}
            </p>
            {view.report.casesByStage.length === 0 ? (
              <p className="mt-1 text-xs text-ink-muted">{t('advisorReports.casesEmpty')}</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="text-xs text-ink-muted">
                    <th scope="col" className="py-1 text-start font-medium">
                      {t('advisorReports.stageColumn')}
                    </th>
                    <th scope="col" className="py-1 text-end font-medium">
                      {t('advisorReports.countColumn')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {view.report.casesByStage.map((row) => (
                    <tr key={row.stageId} data-testid="reports-stage-row">
                      <td className="border-t border-line-soft py-1 text-ink">
                        {stageLabel(row.stageId, null, (key) => t(key))}
                      </td>
                      <td className="border-t border-line-soft py-1 text-end tabular-nums text-ink">
                        {row.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-line-soft bg-surface-page p-4">
            <h3 className="text-base font-semibold text-ink">{t('advisorReports.tasksHeading')}</h3>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-muted">{t('advisorReports.tasksOpen')}</dt>
                <dd className="text-lg font-bold tabular-nums text-ink" data-testid="reports-tasks-open">
                  {view.report.tasks.open}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('advisorReports.tasksOverdue')}</dt>
                <dd className="text-lg font-bold tabular-nums text-ink" data-testid="reports-tasks-overdue">
                  {view.report.tasks.overdue}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-line-soft bg-surface-page p-4">
            <h3 className="text-base font-semibold text-ink">{t('advisorReports.workflowHeading')}</h3>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-muted">{t('advisorReports.acceptedCases')}</dt>
                <dd className="text-lg font-bold tabular-nums text-ink">
                  {view.report.workflow.acceptedCases}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('advisorReports.acceptanceAverage')}</dt>
                <dd className="text-lg font-bold tabular-nums text-ink" data-testid="reports-acceptance-avg">
                  {view.report.workflow.acceptanceAverageDays !== null
                    ? t('advisorReports.days', {
                        days: view.report.workflow.acceptanceAverageDays,
                      })
                    : t('advisorReports.notAvailable')}
                </dd>
              </div>
            </dl>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              {t('advisorReports.stageDurationNote')}
            </p>
            {view.report.workflow.stageDurations.length === 0 ? (
              <p className="mt-1 text-xs text-ink-muted">{t('advisorReports.stageDurationsEmpty')}</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="text-xs text-ink-muted">
                    <th scope="col" className="py-1 text-start font-medium">
                      {t('advisorReports.stageColumn')}
                    </th>
                    <th scope="col" className="py-1 text-end font-medium">
                      {t('advisorReports.transitionsColumn')}
                    </th>
                    <th scope="col" className="py-1 text-end font-medium">
                      {t('advisorReports.averageDaysColumn')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {view.report.workflow.stageDurations.map((row) => (
                    <tr key={row.stageId} data-testid="reports-duration-row">
                      <td className="border-t border-line-soft py-1 text-ink">
                        {stageLabel(row.stageId, null, (key) => t(key))}
                      </td>
                      <td className="border-t border-line-soft py-1 text-end tabular-nums text-ink">
                        {row.transitions}
                      </td>
                      <td className="border-t border-line-soft py-1 text-end tabular-nums text-ink">
                        {t('advisorReports.days', { days: row.averageDays })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-line-soft bg-surface-page p-4">
            <h3 className="text-base font-semibold text-ink">{t('advisorReports.surveysHeading')}</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              {t('advisorReports.smallSampleNote')}
            </p>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-xs text-ink-muted">{t('advisorReports.surveysTotal')}</dt>
                <dd className="text-lg font-bold tabular-nums text-ink">
                  {view.report.surveys.total}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('advisorReports.surveysAnswered')}</dt>
                <dd className="text-lg font-bold tabular-nums text-ink">
                  {view.report.surveys.answered}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('advisorReports.responseRate')}</dt>
                <dd className="text-lg font-bold tabular-nums text-ink" data-testid="reports-survey-rate">
                  {view.report.surveys.responseRatePercent !== null
                    ? t('advisorReports.percent', {
                        value: view.report.surveys.responseRatePercent,
                      })
                    : t('advisorReports.notAvailable')}
                </dd>
                {view.report.surveys.responseRateLowSample && (
                  <span className="text-[11px] text-ink-muted">
                    {t('advisorReports.lowSample')}
                  </span>
                )}
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('advisorReports.responses')}</dt>
                <dd className="text-lg font-bold tabular-nums text-ink">
                  {view.report.surveys.responses}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('advisorReports.ratingAverage')}</dt>
                <dd className="text-lg font-bold tabular-nums text-ink" data-testid="reports-rating-avg">
                  {view.report.surveys.ratingAverage !== null
                    ? t('advisorReports.ratingValue', {
                        average: view.report.surveys.ratingAverage,
                        count: view.report.surveys.ratingCount,
                      })
                    : t('advisorReports.notAvailable')}
                </dd>
                {view.report.surveys.ratingLowSample && (
                  <span className="text-[11px] text-ink-muted">
                    {t('advisorReports.lowSample')}
                  </span>
                )}
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('advisorReports.otherAnswers')}</dt>
                <dd className="text-sm text-ink">
                  {t('advisorReports.otherAnswersValue', {
                    choices: view.report.surveys.choiceAnswers,
                    texts: view.report.surveys.textAnswers,
                  })}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </section>
  )
}

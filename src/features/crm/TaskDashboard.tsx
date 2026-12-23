'use client'

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { useMyTasks, useTaskWorkload, type CrmTaskListQuery } from './api'
import { TaskTemplatesPanel } from './TaskTemplatesPanel'

/**
 * Advisor tasks view on /advisor: personal summary counts, a filterable list
 * of the signed-in advisor's own tasks, a counts-only workload report and the
 * workflow template manager. Every number is computed by the server from task
 * records; no client data appears in the workload rows.
 */

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const SECTION_CLASS = 'rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6'

const FILTERS: CrmTaskListQuery['filter'][] = ['all', 'overdue', 'dueSoon', 'open', 'done']

const STATUS_KEY: Record<string, string> = {
  open: 'tasks.statusOpen',
  done: 'tasks.statusDone',
  cancelled: 'tasks.statusCancelled',
}

export function TaskDashboard({ viewerEmail }: { viewerEmail: string }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language?.toLowerCase().startsWith('en') ? 'en' : 'he'
  const intlLocale = locale === 'en' ? 'en-US' : 'he-IL'
  const [query, setQuery] = useState<CrmTaskListQuery>({
    filter: 'all',
    page: 1,
    pageSize: 10,
  })
  const tasksQuery = useMyTasks(query)
  const workloadQuery = useTaskWorkload()
  const tasks = tasksQuery.data?.tasks ?? []
  const total = tasksQuery.data?.total ?? 0
  const pageSize = tasksQuery.data?.pageSize ?? query.pageSize
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = tasksQuery.data?.page ?? query.page
  const personal = workloadQuery.data?.personal
  const team = workloadQuery.data?.team ?? []
  const viewerLower = viewerEmail.trim().toLowerCase()

  function formatDue(dueAt: string | null, timeZone: string): string {
    if (!dueAt) return t('tasks.noDue')
    try {
      return new Intl.DateTimeFormat(intlLocale, {
        timeZone,
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(dueAt))
    } catch {
      return new Intl.DateTimeFormat(intlLocale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(dueAt))
    }
  }

  function changeFilter(filter: CrmTaskListQuery['filter']) {
    setQuery((current) => ({ ...current, filter, page: 1 }))
  }

  function changePage(page: number) {
    setQuery((current) => ({ ...current, page }))
  }

  return (
    <div className="flex flex-col gap-6" data-testid="crm-task-dashboard">
      <section className={SECTION_CLASS} data-testid="crm-my-tasks">
        <h2 className="text-lg font-semibold text-ink">{t('tasks.dashboardHeading')}</h2>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-ink-muted">
          {t('tasks.dashboardHint')}
        </p>

        {workloadQuery.isPending && (
          <LoadingIndicator
            testId="crm-workload-loading"
            label={t('tasks.loading')}
            className="mt-4 w-full"
          />
        )}
        {workloadQuery.isError && (
          <p role="alert" className="mt-3 text-sm text-danger" data-testid="crm-workload-error">
            {t('tasks.loadError')}
          </p>
        )}
        {personal && (
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-line-soft bg-surface-page p-3">
              <dt className="text-xs text-ink-muted">{t('tasks.summary.open')}</dt>
              <dd
                className="mt-1 text-xl font-bold text-ink tabular-nums"
                data-testid="crm-summary-open"
              >
                {personal.open}
              </dd>
            </div>
            <div className="rounded-xl border border-line-soft bg-surface-page p-3">
              <dt className="text-xs text-ink-muted">{t('tasks.summary.overdue')}</dt>
              <dd
                className="mt-1 text-xl font-bold text-ink tabular-nums"
                data-testid="crm-summary-overdue"
              >
                {personal.overdue}
              </dd>
            </div>
            <div className="rounded-xl border border-line-soft bg-surface-page p-3">
              <dt className="text-xs text-ink-muted">{t('tasks.summary.dueSoon')}</dt>
              <dd
                className="mt-1 text-xl font-bold text-ink tabular-nums"
                data-testid="crm-summary-duesoon"
              >
                {personal.dueSoon}
              </dd>
            </div>
            <div className="rounded-xl border border-line-soft bg-surface-page p-3">
              <dt className="text-xs text-ink-muted">{t('tasks.summary.completed')}</dt>
              <dd
                className="mt-1 text-xl font-bold text-ink tabular-nums"
                data-testid="crm-summary-completed"
              >
                {personal.completedLast30Days}
              </dd>
            </div>
          </dl>
        )}

        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label={t('tasks.dashboardHeading')}>
          {FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => changeFilter(filter)}
              aria-pressed={query.filter === filter}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${FOCUS_RING} ${
                query.filter === filter
                  ? 'border-ink bg-surface-soft font-semibold text-ink'
                  : 'border-line-soft bg-surface-page text-ink-muted hover:border-line-strong'
              }`}
              data-testid={`crm-task-filter-${filter}`}
            >
              {t(`tasks.filters.${filter}`)}
            </button>
          ))}
        </div>

        <div className="mt-4 border-t border-line-soft pt-4">
          {tasksQuery.isPending && (
            <LoadingIndicator
              testId="crm-my-tasks-loading"
              label={t('tasks.loading')}
              className="w-full"
            />
          )}
          {tasksQuery.isError && (
            <p role="alert" className="text-sm text-danger" data-testid="crm-my-tasks-error">
              {t('tasks.loadError')}
            </p>
          )}
          {!tasksQuery.isPending && !tasksQuery.isError && tasks.length === 0 && (
            <p className="text-sm text-ink-muted" data-testid="crm-my-tasks-empty">
              {t('tasks.listEmpty')}
            </p>
          )}
          <ul className="flex flex-col gap-2">
            {tasks.map((task) => (
              <li
                key={task.id}
                className="rounded-xl border border-line-soft bg-surface-page p-3"
                data-testid="crm-my-task-row"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">{task.title}</p>
                  <span className="rounded-full border border-line-soft bg-surface-card px-2 py-0.5 text-[11px] text-ink-muted">
                    {t(STATUS_KEY[task.status] ?? 'tasks.statusOpen')}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  {task.case.clientName ?? task.case.clientEmail ?? t('crm.clientLabel')}
                  {task.case.mixLabel ? ` ~ ${task.case.mixLabel}` : ''}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  {formatDue(task.dueAt, task.timeZone)}
                  {' ~ '}
                  {t(`tasks.priorityLabels.${task.priority}`)}
                </p>
              </li>
            ))}
          </ul>

          {tasksQuery.data && (
            <div className="mt-4 flex flex-col gap-2 border-t border-line-soft pt-3">
              <p className="text-xs text-ink-muted" data-testid="crm-my-tasks-total">
                {t('tasks.total', { count: total })}
              </p>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => changePage(currentPage - 1)}
                  disabled={currentPage <= 1 || tasksQuery.isFetching}
                  className={SECONDARY_BUTTON_CLASS}
                  data-testid="crm-my-tasks-prev"
                >
                  {t('tasks.prevPage')}
                </button>
                <span className="text-xs text-ink-muted" data-testid="crm-my-tasks-page">
                  {t('tasks.page', { page: currentPage, total: pageCount })}
                </span>
                <button
                  type="button"
                  onClick={() => changePage(currentPage + 1)}
                  disabled={!tasksQuery.data.hasMore || tasksQuery.isFetching}
                  className={SECONDARY_BUTTON_CLASS}
                  data-testid="crm-my-tasks-next"
                >
                  {t('tasks.nextPage')}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className={SECTION_CLASS} data-testid="crm-workload-report">
        <h2 className="text-lg font-semibold text-ink">{t('tasks.workload.heading')}</h2>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-ink-muted">
          {t('tasks.workload.hint')}
        </p>
        {workloadQuery.data && (
          <p className="mt-1 text-xs text-ink-muted" data-testid="crm-workload-scope">
            {t(
              workloadQuery.data.scope === 'admin'
                ? 'tasks.workload.adminHint'
                : 'tasks.workload.sharedHint',
            )}
          </p>
        )}
        {!workloadQuery.isPending && !workloadQuery.isError && team.length === 0 && (
          <p className="mt-3 text-sm text-ink-muted" data-testid="crm-workload-empty">
            {t('tasks.workload.empty')}
          </p>
        )}
        {team.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-start text-sm">
              <thead>
                <tr className="border-b border-line-soft text-start text-xs text-ink-muted">
                  <th className="py-2 pe-3 text-start font-medium">{t('tasks.workload.advisor')}</th>
                  <th className="px-3 py-2 text-start font-medium">{t('tasks.workload.open')}</th>
                  <th className="px-3 py-2 text-start font-medium">{t('tasks.workload.overdue')}</th>
                  <th className="px-3 py-2 text-start font-medium">{t('tasks.workload.dueSoon')}</th>
                  <th className="ps-3 py-2 text-start font-medium">{t('tasks.workload.completed')}</th>
                </tr>
              </thead>
              <tbody>
                {team.map((row) => {
                  const isYou = row.email?.toLowerCase() === viewerLower
                  return (
                    <tr
                      key={row.advisorId}
                      className="border-b border-line-soft last:border-b-0"
                      data-testid="crm-workload-row"
                    >
                      <td className="py-2 pe-3 text-ink">
                        {row.name ?? row.email ?? row.advisorId}
                        {isYou && <span className="ms-2 text-xs text-ink-muted">({t('tasks.workload.you')})</span>}
                      </td>
                      <td className="px-3 py-2 tabular-nums text-ink">{row.open}</td>
                      <td className="px-3 py-2 tabular-nums text-ink">{row.overdue}</td>
                      <td className="px-3 py-2 tabular-nums text-ink">{row.dueSoon}</td>
                      <td className="ps-3 py-2 tabular-nums text-ink">{row.completedLast30Days}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <TaskTemplatesPanel />
    </div>
  )
}

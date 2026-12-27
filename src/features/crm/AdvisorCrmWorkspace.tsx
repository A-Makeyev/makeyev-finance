'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { CRM_QUICK_LINKS } from '@/config/crmQuickLinks'
import {
  useAdvisorCase,
  useAdvisorCases,
  useAdvisorPipeline,
  type AdvisorCaseQuery,
} from './api'
import { CaseDetailPanel } from './CaseDetailPanel'
import { PipelineEditor } from './PipelineEditor'
import { AdminCaseCreate } from './AdminCaseCreate'
import { TaskDashboard } from './TaskDashboard'
import { ReportsPanel } from './ReportsPanel'
import { DocumentLibraryPanel } from './DocumentLibraryPanel'
import { AdminPartnersPanel } from '@/features/partners/AdminPartnersPanel'
import { stageLabel } from './stageLabels'
import { crmErrorKey } from './errors'

/**
 * Advisor CRM workspace on /advisor:
 * - searchable, paginated case list scoped to assigned or shared cases
 * - case detail with live deal figures, workflow, sharing and notes
 * - per-advisor pipeline stages and curated official quick links
 * - admin-only case creation for a client
 *
 * Access control lives on the server; this view only renders what the API
 * returns and never sends actor or owner ids.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const SECTION_CLASS = 'rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6'

const STATUS_KEY: Record<string, string> = {
  pending: 'crm.statusPending',
  active: 'crm.statusActive',
  revoked: 'crm.statusRevoked',
}

export function AdvisorCrmWorkspace({
  email,
  role = 'advisor',
}: {
  email: string
  role?: 'client' | 'advisor' | 'admin'
}) {
  const { t } = useTranslation()
  const pipelineQuery = useAdvisorPipeline(true)
  const [searchInput, setSearchInput] = useState('')
  const [query, setQuery] = useState<AdvisorCaseQuery>({
    q: '',
    page: 1,
    pageSize: 10,
    stage: '',
  })
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null)
  const casesQuery = useAdvisorCases(query, true)
  const detailQuery = useAdvisorCase(selectedCaseId)

  const cases = casesQuery.data?.cases ?? []
  const total = casesQuery.data?.total ?? 0
  const pageSize = casesQuery.data?.pageSize ?? query.pageSize
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = casesQuery.data?.page ?? query.page
  const stages = pipelineQuery.data ?? []

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setQuery((current) => ({ ...current, q: searchInput.trim(), page: 1 }))
  }

  function clearFilters() {
    setSearchInput('')
    setQuery((current) => ({ ...current, q: '', stage: '', page: 1 }))
  }

  function changeStage(stage: string) {
    setQuery((current) => ({ ...current, stage, page: 1 }))
  }

  function changePage(page: number) {
    setQuery((current) => ({ ...current, page }))
  }

  return (
    <div className="flex flex-col gap-6" data-testid="advisor-crm-workspace">
      <section className={SECTION_CLASS}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-ink">{t('crm.heading')}</h2>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-muted">
              {t('crm.subtitle')}
            </p>
            <p className="mt-2 text-start text-xs text-ink-muted" dir="ltr">
              {email}
            </p>
          </div>
          <div className="rounded-xl border border-line-soft bg-surface-page p-4 lg:max-w-sm">
            <h3 className="text-sm font-semibold text-ink">{t('crm.quickLinksHeading')}</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              {t('crm.quickLinksHint')}
            </p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {CRM_QUICK_LINKS.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-soft-dark-blue underline underline-offset-4 hover:opacity-80"
                    data-testid="crm-quick-link"
                  >
                    {t(link.labelKey)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <TaskDashboard viewerEmail={email} />

      <ReportsPanel />

      <PipelineEditor />

      <DocumentLibraryPanel isAdmin={role === 'admin'} />

      {role === 'admin' && <AdminPartnersPanel />}

      {role === 'admin' && (
        <AdminCaseCreate
          onCreated={(caseId) => {
            setSelectedCaseId(caseId)
            setSearchInput('')
            setQuery((current) => ({ ...current, q: '', stage: '', page: 1 }))
          }}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className={`${SECTION_CLASS} min-w-0 lg:col-span-1`} data-testid="crm-case-list">
          <h3 className="text-lg font-semibold text-ink">{t('crm.listHeading')}</h3>

          <form onSubmit={onSearch} className="mt-3 flex flex-col gap-2">
            <label className="flex flex-col gap-1 text-sm text-ink-muted">
              <span>{t('crm.searchLabel')}</span>
              <input
                type="search"
                maxLength={100}
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={t('crm.searchPlaceholder')}
                className={INPUT_CLASS}
                data-testid="crm-search-input"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className={PRIMARY_BUTTON_CLASS}
                data-testid="crm-search-submit"
              >
                {t('crm.searchSubmit')}
              </button>
              {(query.q || query.stage) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className={SECONDARY_BUTTON_CLASS}
                  data-testid="crm-search-clear"
                >
                  {t('crm.clearSearch')}
                </button>
              )}
            </div>
          </form>

          <label className="mt-3 flex flex-col gap-1 text-sm text-ink-muted">
            <span>{t('crm.stageFilter')}</span>
            <FlipSelect
              value={query.stage}
              onChange={changeStage}
              className={INPUT_CLASS}
              testId="crm-stage-filter"
            >
              <option value="">{t('crm.allStages')}</option>
              {stages.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stageLabel(stage.id, stage.name, (key) => t(key))}
                </option>
              ))}
            </FlipSelect>
          </label>

          <div className="mt-4 border-t border-line-soft pt-4">
            {casesQuery.isPending && (
              <LoadingIndicator
                testId="crm-cases-loading"
                label={t('crm.loading')}
                className="w-full"
              />
            )}
            {casesQuery.isError && (
              <p role="alert" className="text-sm text-danger" data-testid="crm-cases-error">
                {t('crm.loadError')}
              </p>
            )}
            {!casesQuery.isPending && !casesQuery.isError && cases.length === 0 && (
              <div data-testid="crm-cases-empty">
                <p className="text-sm font-medium text-ink">{t('crm.listEmpty')}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {t('crm.listEmptyHint')}
                </p>
              </div>
            )}
            <ul className="flex flex-col gap-2">
              {cases.map((item) => {
                const selected = item.id === selectedCaseId
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedCaseId(item.id)}
                      aria-pressed={selected}
                      className={`flex w-full flex-col gap-1 rounded-xl border p-3 text-start transition-colors ${FOCUS_RING} ${
                        selected
                          ? 'border-ink bg-surface-soft'
                          : 'border-line-soft bg-surface-page hover:border-line-strong'
                      }`}
                      data-testid="crm-case-item"
                    >
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-ink">
                          {item.clientName ?? item.clientEmail ?? t('crm.clientLabel')}
                        </span>
                        <span className="rounded-full border border-line-soft bg-surface-card px-2 py-0.5 text-[11px] text-ink-muted">
                          {t(STATUS_KEY[item.status] ?? 'crm.statusPending')}
                        </span>
                      </span>
                      {item.clientName && item.clientEmail && (
                        <span className="block min-w-0 truncate text-start text-xs text-ink-muted" dir="ltr">
                          {item.clientEmail}
                        </span>
                      )}
                      <span className="text-xs text-ink-muted">
                        {item.mixLabel ?? item.mixId}
                      </span>
                      <span className="text-xs text-ink">
                        {stageLabel(item.stageId, item.stageName, (key) => t(key))}
                        {' ~ '}
                        {item.nextAction || t('crm.noNextAction')}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

            {casesQuery.data && (
              <div className="mt-4 flex flex-col gap-2 border-t border-line-soft pt-3">
                <p className="text-xs text-ink-muted" data-testid="crm-cases-total">
                  {t('crm.total', { count: total })}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => changePage(currentPage - 1)}
                    disabled={currentPage <= 1 || casesQuery.isFetching}
                    className={SECONDARY_BUTTON_CLASS}
                    data-testid="crm-page-prev"
                  >
                    {t('crm.prevPage')}
                  </button>
                  <span className="text-xs text-ink-muted" data-testid="crm-page-info">
                    {t('crm.page', { page: currentPage, total: pageCount })}
                  </span>
                  <button
                    type="button"
                    onClick={() => changePage(currentPage + 1)}
                    disabled={!casesQuery.data.hasMore || casesQuery.isFetching}
                    className={SECONDARY_BUTTON_CLASS}
                    data-testid="crm-page-next"
                  >
                    {t('crm.nextPage')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        <div className="min-w-0 lg:col-span-2">
          {!selectedCaseId && (
            <section className={`${SECTION_CLASS} text-sm text-ink-muted`} data-testid="crm-detail-prompt">
              <p>{t('crm.selectCasePrompt')}</p>
            </section>
          )}
          {selectedCaseId && detailQuery.isPending && (
            <section className={SECTION_CLASS}>
              <LoadingIndicator
                testId="crm-detail-loading"
                label={t('crm.detailLoading')}
                className="w-full"
              />
            </section>
          )}
          {selectedCaseId && detailQuery.isError && (
            <section className={SECTION_CLASS} data-testid="crm-detail-error-box">
              <FieldError
                message={t(crmErrorKey(detailQuery.error))}
                testId="crm-detail-error"
              />
              <div className="mt-3 flex justify-start">
                <button
                  type="button"
                  onClick={() => setSelectedCaseId(null)}
                  className={SECONDARY_BUTTON_CLASS}
                  data-testid="crm-detail-close"
                >
                  {t('crm.clearSelection')}
                </button>
              </div>
            </section>
          )}
          {selectedCaseId && detailQuery.data && (
            <CaseDetailPanel
              key={detailQuery.data.id}
              detail={detailQuery.data}
              viewerEmail={email}
              onCaseLeft={() => setSelectedCaseId(null)}
            />
          )}
        </div>
      </div>
    </div>
  )
}

'use client'

import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/rateValidity'
import {
  STALE_AFTER_DAYS,
  type AttentionItem,
  type AttentionReason,
  type DashboardModel,
  type GroupTotal,
  type UpcomingEvent,
} from './dashboard'
import type { FinancialProfile, ProfileEntry, ProfileSectionKey } from './types'

/**
 * Read-only summary of the user's financial profile.
 *
 * Every summary number lists the records it was summed from, and each source
 * record links to its card below, so a displayed amount always reconciles to
 * the record it came from. The attention list names incomplete, stale and
 * undated records and opens the existing editor so the user can correct them.
 * All data comes from the profile fetched under the session; nothing here is
 * shown to another user.
 */

const SECONDARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg border border-line-strong bg-surface-raised px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const REASON_KEY: Record<AttentionReason, string> = {
  missingFields: 'financialProfile.dashboard.attentionMissing',
  stale: 'financialProfile.dashboard.attentionStale',
  undated: 'financialProfile.dashboard.attentionUndated',
}

function findEntry(
  profile: FinancialProfile,
  section: ProfileSectionKey,
  entryId: string,
): ProfileEntry | null {
  const entries = profile[section] as ProfileEntry[]
  return entries.find((entry) => entry.id === entryId) ?? null
}

/** "X years Y months" in the active language, with plural forms. */
export function formatTerm(months: number, t: TFunction): string {
  const years = Math.floor(months / 12)
  const rest = months % 12
  if (years === 0) return t('financialProfile.termMonths', { count: rest })
  if (rest === 0) return t('financialProfile.termYears', { count: years })
  return `${t('financialProfile.termYears', { count: years })} ${t(
    'financialProfile.termMonths',
    { count: rest },
  )}`
}

function SummaryCard({
  title,
  total,
  testId,
  children,
}: {
  title: string
  total: number | null
  testId: string
  children?: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <article
      className="flex flex-col rounded-xl border border-line-soft bg-surface-raised p-4"
      data-testid={testId}
    >
      <h3 className="text-xs font-medium text-ink-muted">{title}</h3>
      <p className="mt-1 text-xl font-bold text-ink tabular-nums" data-testid={`${testId}-total`}>
        {total !== null ? formatCurrency(total) : t('financialProfile.notEntered')}
      </p>
      {children}
    </article>
  )
}

function GroupBlock({
  title,
  group,
  testId,
}: {
  title?: string
  group: GroupTotal
  testId: string
}) {
  const { t } = useTranslation()
  if (group.count === 0) return null
  return (
    <div className="mt-3 border-t border-line-soft pt-2" data-testid={testId}>
      {title && (
        <div className="flex items-baseline justify-between gap-2 text-xs text-ink-muted">
          <span>{title}</span>
          <span className="shrink-0 font-semibold text-ink tabular-nums">
            {group.total !== null ? formatCurrency(group.total) : t('financialProfile.notEntered')}
          </span>
        </div>
      )}
      {group.missing > 0 && (
        <p className="mt-0.5 text-[11px] text-ink-muted">
          {t('financialProfile.dashboard.missingValues')}
        </p>
      )}
      <ul className="mt-1 flex flex-col gap-0.5 text-xs text-ink-muted">
        {group.lines.map((line) => (
          <li key={line.entryId} className="flex items-baseline justify-between gap-2">
            <a
              href={`#finance-entry-${line.entryId}`}
              className="min-w-0 break-words underline underline-offset-2 hover:text-ink"
            >
              {line.label}
            </a>
            <span className="shrink-0 tabular-nums">
              {line.amount !== null ? formatCurrency(line.amount) : t('financialProfile.notEntered')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function UpcomingRow({ event }: { event: UpcomingEvent }) {
  const { t, i18n } = useTranslation()
  return (
    <li
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line-soft bg-surface-raised px-3 py-2 text-sm"
      data-testid="finance-upcoming-item"
    >
      <div className="min-w-0">
        <a
          href={`#finance-entry-${event.entryId}`}
          className="font-medium text-ink underline underline-offset-2 hover:opacity-80"
        >
          {event.label}
        </a>
        <p className="text-xs text-ink-muted">
          {t(
            event.kind === 'reset'
              ? 'financialProfile.dashboard.kindReset'
              : 'financialProfile.dashboard.kindRenewal',
          )}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2 text-xs text-ink-muted">
        {event.soon && (
          <span className="rounded-full bg-surface-soft px-2 py-0.5 font-semibold text-ink">
            {t('financialProfile.dashboard.soon')}
          </span>
        )}
        <span className="tabular-nums">{formatDateOnly(event.date, i18n.language)}</span>
      </div>
    </li>
  )
}

export function FinancialDashboard({
  profile,
  model,
  onEdit,
}: {
  profile: FinancialProfile
  model: DashboardModel
  onEdit: (section: ProfileSectionKey, entry: ProfileEntry) => void
}) {
  const { t, i18n } = useTranslation()
  const hasTerms = model.terms.length > 0

  return (
    <div className="flex flex-col gap-4" data-testid="finance-dashboard">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-muted" data-testid="finance-updated-at">
          {t('financialProfile.updatedAt', {
            date: formatDateOnly(model.updatedAt.slice(0, 10), i18n.language),
          })}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <SummaryCard
          title={t('financialProfile.dashboard.assets')}
          total={model.assetsTotal}
          testId="finance-card-assets"
        >
          <GroupBlock
            title={t('financialProfile.dashboard.propertyValues')}
            group={model.property}
            testId="finance-group-property"
          />
          <GroupBlock
            title={t('financialProfile.dashboard.pensionBalances')}
            group={model.pensions}
            testId="finance-group-pensions"
          />
          <GroupBlock
            title={t('financialProfile.dashboard.pensionContributions')}
            group={model.pensionContributions}
            testId="finance-group-pension-contributions"
          />
          <div className="mt-3 flex items-baseline justify-between gap-2 border-t border-line-soft pt-2 text-xs text-ink-muted">
            <span>{t('financialProfile.dashboard.equityEstimate')}</span>
            <span
              className="shrink-0 font-semibold text-ink tabular-nums"
              data-testid="finance-equity-estimate"
            >
              {model.equityEstimate !== null
                ? formatCurrency(model.equityEstimate)
                : t('financialProfile.notEntered')}
            </span>
          </div>
        </SummaryCard>

        <SummaryCard
          title={t('financialProfile.dashboard.liabilities')}
          total={model.liabilitiesTotal}
          testId="finance-card-liabilities"
        >
          <GroupBlock
            title={t('financialProfile.dashboard.mortgageBalances')}
            group={model.mortgageBalances}
            testId="finance-group-mortgage-balances"
          />
          <GroupBlock
            title={t('financialProfile.dashboard.otherLoanBalances')}
            group={model.otherLoanBalances}
            testId="finance-group-loan-balances"
          />
        </SummaryCard>

        <SummaryCard
          title={t('financialProfile.dashboard.netEstimate')}
          total={model.netEstimate}
          testId="finance-card-net"
        />

        <SummaryCard
          title={t('financialProfile.dashboard.monthlyOutflows')}
          total={model.outflowsTotal}
          testId="finance-card-outflows"
        >
          {model.outflowsMissing > 0 && (
            <p className="mt-1 text-[11px] text-ink-muted">
              {t('financialProfile.dashboard.missingValues')}
            </p>
          )}
          <GroupBlock
            title={t('financialProfile.dashboard.mortgagePayments')}
            group={model.mortgagePayments}
            testId="finance-group-mortgage-payments"
          />
          <GroupBlock
            title={t('financialProfile.dashboard.loanPayments')}
            group={model.loanPayments}
            testId="finance-group-loan-payments"
          />
          <GroupBlock
            title={t('financialProfile.dashboard.insurancePremiums')}
            group={model.insurancePremiums}
            testId="finance-group-insurance-premiums"
          />
        </SummaryCard>

        <SummaryCard
          title={t('financialProfile.dashboard.income')}
          total={model.income.total}
          testId="finance-card-income"
        >
          <GroupBlock group={model.income} testId="finance-group-income" />
        </SummaryCard>
      </div>

      <p className="text-xs leading-relaxed text-ink-muted">
        {t('financialProfile.dashboard.estimatesNote')}
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className="rounded-xl border border-line-soft bg-surface-page p-4"
          data-testid="finance-upcoming"
        >
          <h3 className="text-base font-semibold text-ink">
            {t('financialProfile.dashboard.upcomingTitle')}
          </h3>
          {model.upcoming.length === 0 ? (
            <p className="mt-2 text-sm text-ink-muted">
              {t('financialProfile.dashboard.upcomingEmpty')}
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {model.upcoming.map((event) => (
                <UpcomingRow key={`${event.section}-${event.entryId}-${event.date}`} event={event} />
              ))}
            </ul>
          )}
        </section>

        <section
          className="rounded-xl border border-line-soft bg-surface-page p-4"
          data-testid="finance-terms"
        >
          <h3 className="text-base font-semibold text-ink">
            {t('financialProfile.dashboard.termsTitle')}
          </h3>
          {!hasTerms ? (
            <p className="mt-2 text-sm text-ink-muted">
              {t('financialProfile.dashboard.termsEmpty')}
            </p>
          ) : (
            <>
              <ul className="mt-3 flex flex-col gap-2">
                {model.terms.map((term) => (
                  <li
                    key={`${term.section}-${term.entryId}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line-soft bg-surface-raised px-3 py-2 text-sm"
                    data-testid="finance-term-item"
                  >
                    <a
                      href={`#finance-entry-${term.entryId}`}
                      className="min-w-0 break-words font-medium text-ink underline underline-offset-2 hover:opacity-80"
                    >
                      {term.label}
                    </a>
                    <span className="shrink-0 text-xs text-ink-muted tabular-nums">
                      {term.remainingMonths === null
                        ? t('financialProfile.notEntered')
                        : term.passed
                          ? t('financialProfile.dashboard.termEnded')
                          : term.remainingMonths === 0
                            ? t('financialProfile.dashboard.termUnderOneMonth')
                            : formatTerm(term.remainingMonths, t)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-ink-muted">
                {t('financialProfile.dashboard.termEstimateNote')}
              </p>
            </>
          )}
        </section>
      </div>

      <section
        className="rounded-xl border border-line-soft bg-surface-page p-4"
        data-testid="finance-attention"
      >
        <h3 className="text-base font-semibold text-ink">
          {t('financialProfile.dashboard.attentionTitle')}
        </h3>
        {model.attention.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">
            {t('financialProfile.dashboard.attentionEmpty')}
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {model.attention.map((item: AttentionItem) => {
              const entry = findEntry(profile, item.section, item.entryId)
              return (
                <li
                  key={`${item.section}-${item.entryId}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line-soft bg-surface-raised px-3 py-2 text-sm"
                  data-testid="finance-attention-item"
                >
                  <div className="min-w-0">
                    <a
                      href={`#finance-entry-${item.entryId}`}
                      className="font-medium text-ink underline underline-offset-2 hover:opacity-80"
                    >
                      {item.label}
                    </a>
                    <p className="text-xs text-ink-muted">
                      {item.reasons
                        .map((reason) =>
                          t(REASON_KEY[reason], { days: STALE_AFTER_DAYS }),
                        )
                        .join(' ~ ')}
                    </p>
                  </div>
                  {entry && (
                    <button
                      type="button"
                      onClick={() => onEdit(item.section, entry)}
                      className={SECONDARY_BUTTON_CLASS}
                      data-testid={`finance-fix-${item.entryId}`}
                    >
                      {t('financialProfile.edit')}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

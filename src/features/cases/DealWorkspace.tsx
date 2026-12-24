'use client'

import { useTranslation } from 'react-i18next'
import { Link } from '@/router'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { formatCurrency, formatRatePercent } from '@/lib/format'
import type { PropertyPurpose } from '@/lib/amortization'
import { useSavedMixes } from '@/features/mixes/api'
import { dealOverviewFromSavedMix } from '@/features/advisor/dealOverview'
import { CaseNotesSection } from './CaseNotesSection'
import { AdvisorSharePanel } from './AdvisorSharePanel'
import { ClientTasksPanel } from '@/features/crm/ClientTasksPanel'
import { ClientBankLettersPanel } from '@/features/crm/ClientBankLettersPanel'
import { ClientDocumentsPanel } from '@/features/crm/ClientDocumentsPanel'
import { ClientSurveysPanel } from '@/features/crm/ClientSurveysPanel'
import { DocumentLibraryPanel } from '@/features/crm/DocumentLibraryPanel'
import { PartnerDirectoryPanel } from '@/features/partners/PartnerDirectoryPanel'
import { SupportTicketPanel } from './SupportTicketPanel'
import { useState } from 'react'

/**
 * The signed-in deal workspace, shared by /client and /advisor.
 *
 * A case is one of the caller's own saved mixes: the overview is derived live
 * from that mix (shared calculation engine, no copied state), case notes are
 * owner-scoped on the server, and a support ticket can share the selected
 * case only after explicit consent. Until client assignment exists, no user
 * can see another user's mixes or notes here.
 */

const PURPOSE_KEY: Record<PropertyPurpose, string> = {
  first: 'calculator.purposeFirst',
  upgrade: 'calculator.purposeUpgrade',
  investment: 'calculator.purposeInvestment',
}

export function DealWorkspace({ email, area = 'client' }: { email: string; area?: 'client' | 'advisor' }) {
  const { t } = useTranslation()
  const { data, isPending, isError } = useSavedMixes(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const mixes = data?.mixes ?? []
  const selected = mixes.find((mix) => mix.id === selectedId) ?? mixes[0] ?? null
  const overview = selected ? dealOverviewFromSavedMix(selected) : null

  return (
    <div className="flex flex-col gap-6" data-testid="deal-workspace">
      <section
        className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
        data-testid="deal-overview"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-ink">{t('caseWorkspace.heading')}</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              {t('caseWorkspace.subtitle')}
            </p>
          </div>
          {mixes.length > 0 && (
            <label className="flex shrink-0 flex-col gap-1 text-start text-sm text-ink-muted">
              <span>{t('caseWorkspace.casePickerLabel')}</span>
              <FlipSelect
                value={selected?.id ?? ''}
                onChange={setSelectedId}
                className="w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink sm:min-w-[220px]"
                testId="case-picker"
              >
                {mixes.map((mix) => (
                  <option key={mix.id} value={mix.id}>
                    {mix.label}
                  </option>
                ))}
              </FlipSelect>
            </label>
          )}
        </div>

        {isPending && (
          <LoadingIndicator
            testId="deal-overview-loading"
            label={t('caseWorkspace.loading')}
            className="mt-6 w-full"
          />
        )}

        {isError && (
          <p role="alert" data-testid="deal-overview-error" className="mt-4 text-sm text-danger">
            {t('caseWorkspace.loadError')}
          </p>
        )}

        {!isPending && !isError && !selected && (
          <div
            className="mt-5 rounded-xl border border-line-soft bg-surface-soft p-4"
            data-testid="deal-overview-empty"
          >
            <h3 className="text-base font-semibold text-ink">{t('caseWorkspace.noMixesTitle')}</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              {t('caseWorkspace.noMixesBody')}
            </p>
            <Link
              to="/calculators"
              className="mt-3 inline-block text-sm font-medium text-soft-dark-blue underline underline-offset-4 hover:opacity-80"
              data-testid="deal-overview-calculator-link"
            >
              {t('caseWorkspace.goToCalculator')}
            </Link>
          </div>
        )}

        {overview && (
          <>
            <p className="mt-4 text-xs text-ink-muted">{t('caseWorkspace.caseSourceHint')}</p>
            {!overview.hasScenario && (
              <p
                role="note"
                data-testid="deal-overview-legacy-note"
                className="mt-3 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-xs leading-relaxed text-ink"
              >
                {t('caseWorkspace.legacyScenarioNote')}
              </p>
            )}
            {!overview.valid && (
              <p
                role="alert"
                data-testid="deal-overview-invalid"
                className="mt-3 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-xs leading-relaxed text-ink"
              >
                {t('caseWorkspace.invalidMixWarning')}
              </p>
            )}

            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-xs text-ink-muted">{t('caseWorkspace.propertyValue')}</dt>
                <dd
                  className="mt-1 text-lg font-bold text-ink tabular-nums"
                  data-testid="deal-property-value"
                >
                  {overview.propertyValue !== null
                    ? formatCurrency(overview.propertyValue)
                    : t('caseWorkspace.notEntered')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('caseWorkspace.equity')}</dt>
                <dd
                  className="mt-1 text-lg font-bold text-ink tabular-nums"
                  data-testid="deal-equity"
                >
                  {overview.equity !== null
                    ? formatCurrency(overview.equity)
                    : t('caseWorkspace.notEntered')}
                </dd>
                {overview.equitySource === 'derived' && (
                  <p className="mt-0.5 text-xs text-ink-muted" data-testid="deal-equity-derived">
                    {t('caseWorkspace.equityDerivedNote')}
                  </p>
                )}
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('caseWorkspace.income')}</dt>
                <dd
                  className="mt-1 text-lg font-bold text-ink tabular-nums"
                  data-testid="deal-income"
                >
                  {overview.income !== null
                    ? formatCurrency(overview.income)
                    : t('caseWorkspace.notEntered')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('caseWorkspace.mortgageAmount')}</dt>
                <dd
                  className="mt-1 text-lg font-bold text-ink tabular-nums"
                  data-testid="deal-mortgage-amount"
                >
                  {formatCurrency(overview.requestedLoan)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('caseWorkspace.monthlyPayment')}</dt>
                <dd
                  className="mt-1 text-lg font-bold text-ink tabular-nums"
                  data-testid="deal-monthly-payment"
                >
                  {formatCurrency(overview.monthlyPayment)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('caseWorkspace.purpose')}</dt>
                <dd className="mt-1 text-lg font-bold text-ink" data-testid="deal-purpose">
                  {overview.purpose
                    ? t(PURPOSE_KEY[overview.purpose])
                    : t('caseWorkspace.notEntered')}
                </dd>
              </div>
            </dl>

            <div className="mt-5">
              <h3 className="text-base font-semibold text-ink">
                {t('caseWorkspace.tracksHeading')}
              </h3>
              <ul className="mt-2 flex flex-col gap-1.5" data-testid="deal-tracks">
                {overview.tracks.map((track, index) => (
                  <li
                    key={index}
                    className="rounded-lg border border-line-soft bg-surface-page px-3 py-2 text-sm text-ink"
                    data-testid="deal-track"
                  >
                    {t('caseWorkspace.trackLine', {
                      type: t(`calculator.trackTypes.${track.type}`),
                      amount: formatCurrency(track.amount),
                      rate: formatRatePercent(track.annualRatePercent),
                      term: t('caseWorkspace.trackTerm', { count: track.years }),
                    })}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </section>

      {selected && overview && <CaseNotesSection key={selected.id} mixId={selected.id} />}

      {area === 'client' && selected && (
        <AdvisorSharePanel key={`share-${selected.id}`} mixId={selected.id} mixLabel={selected.label} />
      )}

      {area === 'client' && selected && (
        <ClientTasksPanel key={`tasks-${selected.id}`} mixId={selected.id} />
      )}

      {area === 'client' && selected && (
        <ClientDocumentsPanel key={`documents-${selected.id}`} mixId={selected.id} />
      )}

      {area === 'client' && selected && (
        <ClientBankLettersPanel key={`bank-letters-${selected.id}`} mixId={selected.id} />
      )}

      {area === 'client' && selected && (
        <ClientSurveysPanel key={`surveys-${selected.id}`} mixId={selected.id} />
      )}

      <DocumentLibraryPanel isAdmin={false} />

      <SupportTicketPanel email={email} mix={selected} overview={overview} />

      {area === 'client' && <PartnerDirectoryPanel email={email} />}
    </div>
  )
}

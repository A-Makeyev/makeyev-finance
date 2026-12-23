'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FaLifeRing, FaRegPaperPlane } from 'react-icons/fa'
import type { PropertyPurpose } from '@/lib/amortization'
import { formatCurrency, formatRatePercent } from '@/lib/format'
import { AppModal } from '@/components/ui/AppModal'
import { FieldError } from '@/components/ui/FieldError'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { PendingContent } from '@/components/ui/PendingContent'
import type { DealOverview } from '@/features/advisor/dealOverview'
import type { SavedMix } from '@/features/mixes/api'
import { useCreateSupportTicket, useSupportTickets } from './api'

/**
 * Support tickets for the signed-in account, with opt-in case sharing.
 *
 * The preview shows the exact case fields that will be sent, and the consent
 * checkbox must be ticked before a ticket can carry them. The server rebuilds
 * the snapshot from the same saved mix and refuses a share without consent.
 */

const PURPOSE_KEY: Record<PropertyPurpose, string> = {
  first: 'calculator.purposeFirst',
  upgrade: 'calculator.purposeUpgrade',
  investment: 'calculator.purposeInvestment',
}

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const MODAL_SUBMIT_CLASS =
  'relative inline-flex items-center justify-center gap-2 rounded-[5px] bg-[var(--calc-teal)] px-5 py-2 text-[15px] font-semibold text-white transition-colors hover:bg-[var(--calc-teal-deep)] disabled:cursor-not-allowed disabled:opacity-70'

export function SupportTicketPanel({
  email,
  mix,
  overview,
}: {
  email: string
  mix: SavedMix | null
  overview: DealOverview | null
}) {
  const { t, i18n } = useTranslation()
  const { data, isPending, isError } = useSupportTickets(true)
  const createTicket = useCreateSupportTicket()

  const [open, setOpen] = useState(false)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [includeCase, setIncludeCase] = useState(false)
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<'sent' | 'saved' | null>(null)

  const tickets = data ?? []
  const canShareCase = Boolean(mix && overview && overview.valid)
  const shareUnavailable = Boolean(mix && overview && !overview.valid)
  const sharedCaseActive = includeCase && canShareCase

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    [i18n.language],
  )

  const canSubmit =
    subject.trim() !== '' &&
    body.trim() !== '' &&
    !createTicket.isPending &&
    (!sharedCaseActive || (consent && canShareCase))

  function openModal() {
    setError(null)
    setSuccess(null)
    setOpen(true)
  }

  function closeModal() {
    setOpen(false)
    setSubject('')
    setBody('')
    setIncludeCase(false)
    setConsent(false)
    setError(null)
    setSuccess(null)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return
    setError(null)
    setSuccess(null)
    try {
      const result = await createTicket.mutateAsync({
        subject: subject.trim(),
        body: body.trim(),
        includeCase: sharedCaseActive,
        mixId: sharedCaseActive && mix ? mix.id : null,
        consent: sharedCaseActive ? consent : false,
      })
      setSuccess(result.notified ? 'sent' : 'saved')
      setSubject('')
      setBody('')
      setIncludeCase(false)
      setConsent(false)
    } catch (caught) {
      const token = caught instanceof Error ? caught.message : 'unknown'
      setError(
        token === 'rate_limited'
          ? t('caseWorkspace.ticketRateLimited')
          : token === 'case_invalid'
            ? t('caseWorkspace.ticketShareUnavailable')
            : t('caseWorkspace.ticketError'),
      )
    }
  }

  return (
    <section
      className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
      data-testid="support-tickets"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-ink">{t('caseWorkspace.ticketsHeading')}</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            {t('caseWorkspace.ticketsHint')}
          </p>
        </div>
        <button
          type="button"
          onClick={openModal}
          data-testid="support-ticket-open"
          className={`${PRIMARY_BUTTON_CLASS} shrink-0`}
        >
          <FaLifeRing aria-hidden="true" />
          {t('caseWorkspace.ticketOpen')}
        </button>
      </div>

      <div className="mt-4 border-t border-line-soft pt-4">
        {isPending && (
          <LoadingIndicator
            testId="support-tickets-loading"
            label={t('caseWorkspace.ticketsLoading')}
            className="w-full"
          />
        )}

        {isError && (
          <p role="alert" data-testid="support-tickets-error" className="text-sm text-danger">
            {t('caseWorkspace.ticketsLoadError')}
          </p>
        )}

        {!isPending && !isError && tickets.length === 0 && (
          <p className="text-sm text-ink-muted" data-testid="support-tickets-empty">
            {t('caseWorkspace.ticketsEmpty')}
          </p>
        )}

        <ul className="flex flex-col gap-2" data-testid="support-ticket-list">
          {tickets.map((ticket) => (
            <li
              key={ticket.id}
              className="flex flex-col gap-1 rounded-xl border border-line-soft bg-surface-page px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              data-testid="support-ticket-item"
            >
              <span className="min-w-0 break-words text-sm font-medium text-ink">
                {ticket.subject}
              </span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                <time dateTime={ticket.createdAt} data-testid="support-ticket-date">
                  {dateFormatter.format(new Date(ticket.createdAt))}
                </time>
                <span data-testid="support-ticket-shared">
                  {ticket.sharedCase
                    ? t('caseWorkspace.ticketSharedCase', { label: ticket.sharedCase.label })
                    : t('caseWorkspace.ticketNoCase')}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <AppModal
        open={open}
        onOpenChange={(next) => {
          if (!next) closeModal()
          else setOpen(true)
        }}
        testId="support-ticket-modal"
        dir={i18n.dir()}
        tone="teal"
        contentClassName="max-w-[560px]"
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4 p-6">
          <h3 className="pe-8 text-[20px] font-bold leading-tight text-ink">
            {t('caseWorkspace.ticketModalTitle')}
          </h3>

          <p className="text-xs text-ink-muted" data-testid="ticket-email-note">
            {t('caseWorkspace.ticketEmailNote')}{' '}
            <span dir="ltr">{email}</span>
          </p>

          {shareUnavailable && (
            <p
              data-testid="ticket-share-unavailable"
              className="rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-xs leading-relaxed text-ink"
            >
              {t('caseWorkspace.ticketShareUnavailable')}
            </p>
          )}

          {success && (
            <p
              role="status"
              data-testid="ticket-success"
              className="rounded-lg border border-line-soft bg-surface-soft px-3 py-2.5 text-sm text-ink"
            >
              {t(
                success === 'sent'
                  ? 'caseWorkspace.ticketSent'
                  : 'caseWorkspace.ticketSaved',
              )}
            </p>
          )}

          <label className="flex flex-col gap-1 text-start text-sm text-ink-muted">
            <span>{t('caseWorkspace.ticketSubjectLabel')}</span>
            <input
              type="text"
              maxLength={150}
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder={t('caseWorkspace.ticketSubjectPlaceholder')}
              className={INPUT_CLASS}
              data-testid="ticket-subject"
            />
          </label>

          <label className="flex flex-col gap-1 text-start text-sm text-ink-muted">
            <span>{t('caseWorkspace.ticketBodyLabel')}</span>
            <textarea
              rows={4}
              maxLength={3000}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder={t('caseWorkspace.ticketBodyPlaceholder')}
              className={`${INPUT_CLASS} resize-y`}
              data-testid="ticket-body"
            />
          </label>

          {canShareCase && (
            <label className="flex items-start gap-2 text-start text-sm text-ink">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0"
                checked={includeCase}
                onChange={(event) => {
                  setIncludeCase(event.target.checked)
                  if (!event.target.checked) setConsent(false)
                }}
                data-testid="ticket-include-case"
              />
              <span>{t('caseWorkspace.ticketIncludeCase')}</span>
            </label>
          )}

          {sharedCaseActive && overview && (
            <div
              className="rounded-xl border border-line-soft bg-surface-soft p-4"
              data-testid="ticket-shared-preview"
            >
              <p className="text-sm font-semibold text-ink">
                {t('caseWorkspace.ticketPreviewHeading')}
              </p>
              <p className="mt-1 text-xs text-ink-muted">{t('caseWorkspace.ticketPreviewHint')}</p>

              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-ink-muted">
                    {t('caseWorkspace.previewCaseLabel')}
                  </dt>
                  <dd className="font-medium text-ink" data-testid="ticket-preview-label">
                    {overview.label}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">{t('caseWorkspace.propertyValue')}</dt>
                  <dd className="font-medium text-ink" data-testid="ticket-preview-property">
                    {overview.propertyValue !== null
                      ? formatCurrency(overview.propertyValue)
                      : t('caseWorkspace.notEntered')}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">{t('caseWorkspace.equity')}</dt>
                  <dd className="font-medium text-ink" data-testid="ticket-preview-equity">
                    {overview.equity !== null
                      ? formatCurrency(overview.equity)
                      : t('caseWorkspace.notEntered')}
                    {overview.equitySource === 'derived' && (
                      <span className="mt-0.5 block text-xs font-normal text-ink-muted">
                        {t('caseWorkspace.equityDerivedNote')}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">{t('caseWorkspace.income')}</dt>
                  <dd className="font-medium text-ink" data-testid="ticket-preview-income">
                    {overview.income !== null
                      ? formatCurrency(overview.income)
                      : t('caseWorkspace.notEntered')}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">{t('caseWorkspace.mortgageAmount')}</dt>
                  <dd className="font-medium text-ink" data-testid="ticket-preview-loan">
                    {formatCurrency(overview.requestedLoan)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">{t('caseWorkspace.monthlyPayment')}</dt>
                  <dd className="font-medium text-ink" data-testid="ticket-preview-payment">
                    {formatCurrency(overview.monthlyPayment)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">{t('caseWorkspace.purpose')}</dt>
                  <dd className="font-medium text-ink" data-testid="ticket-preview-purpose">
                    {overview.purpose
                      ? t(PURPOSE_KEY[overview.purpose])
                      : t('caseWorkspace.notEntered')}
                  </dd>
                </div>
              </dl>

              <ul className="mt-3 flex flex-col gap-1" data-testid="ticket-preview-tracks">
                {overview.tracks.map((track, index) => (
                  <li key={index} className="text-xs text-ink">
                    {t('caseWorkspace.trackLine', {
                      type: t(`calculator.trackTypes.${track.type}`),
                      amount: formatCurrency(track.amount),
                      rate: formatRatePercent(track.annualRatePercent),
                      term: t('caseWorkspace.trackTerm', { count: track.years }),
                    })}
                  </li>
                ))}
              </ul>

              <label className="mt-3 flex items-start gap-2 text-start text-sm text-ink">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 shrink-0"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  data-testid="ticket-consent"
                />
                <span>{t('caseWorkspace.ticketConsentLabel')}</span>
              </label>
            </div>
          )}

          {error && <FieldError message={error} testId="ticket-error" />}

          <div className="mt-2 modal-actions modal-actions-reversed flex-wrap">
            <button
              type="button"
              onClick={closeModal}
              data-testid="ticket-close"
              className="rounded-[5px] border border-line-strong px-5 py-2 text-[15px] font-medium text-ink-muted transition-colors hover:text-ink"
            >
              {t('caseWorkspace.ticketClose')}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              aria-busy={createTicket.isPending}
              aria-label={
                createTicket.isPending ? t('caseWorkspace.ticketSending') : undefined
              }
              data-testid="ticket-send"
              className={MODAL_SUBMIT_CLASS}
            >
              <PendingContent pending={createTicket.isPending}>
                <FaRegPaperPlane aria-hidden="true" className="me-1.5 inline" />
                {t(createTicket.isPending ? 'caseWorkspace.ticketSending' : 'caseWorkspace.ticketSend')}
              </PendingContent>
            </button>
          </div>
        </form>
      </AppModal>
    </section>
  )
}

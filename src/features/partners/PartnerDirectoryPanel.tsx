'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { AppModal } from '@/components/ui/AppModal'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { FieldError } from '@/components/ui/FieldError'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { PendingContent } from '@/components/ui/PendingContent'
import {
  useMyReferrals,
  usePartners,
  useRequestReferral,
  useWithdrawReferral,
} from './api'
import type { Partner, PartnerCategory, PartnerReferral } from './types'

/**
 * Client-facing service-provider directory and referral requests (Step 40).
 *
 * The directory is ordered alphabetically by the server and carries no
 * commission or sponsored-placement field. A referral is sent only after the
 * client explicitly consents, shares only the contact fields entered in the
 * request, and can be withdrawn at any time (withdrawal deletes those fields).
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-sm text-ink placeholder:text-ink-muted outline-none transition-colors hover:border-ink focus:border-ink'
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-surface-page transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50'
const SECONDARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg border border-line-strong bg-surface-raised px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-50'
const DANGER_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg border border-line-soft bg-surface-card px-3 py-1.5 text-sm font-semibold text-danger transition-colors hover:border-danger disabled:cursor-not-allowed disabled:opacity-50'
const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

function formatTimestamp(value: string, locale: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
}

function categoryLabel(category: PartnerCategory, t: (key: string) => string): string {
  return t(`partners.categories.${category}`)
}

function statusLabel(status: PartnerReferral['status'], t: (key: string) => string): string {
  return t(`partners.referrals.status.${status}`)
}

function RequestModal({
  partner,
  defaultEmail,
  onClose,
  onDone,
}: {
  partner: Partner
  defaultEmail: string
  onClose: () => void
  onDone: () => void
}) {
  const { t, i18n } = useTranslation()
  const mutation = useRequestReferral()
  const [contactEmail, setContactEmail] = useState(defaultEmail)
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pending = mutation.isPending

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!consent) {
      setError(t('partners.requestModal.consentRequired'))
      return
    }
    if (!contactEmail.trim()) {
      setError(t('partners.requestModal.error'))
      return
    }
    try {
      await mutation.mutateAsync({
        partnerId: partner.id,
        consent: true,
        contactEmail: contactEmail.trim(),
        phone: phone.trim() || null,
        note: note.trim() || null,
      })
      onDone()
    } catch (err) {
      const token = err instanceof Error ? err.message : ''
      if (token === 'rate_limited') setError(t('partners.requestModal.rateLimited'))
      else if (token === 'consent_required') {
        setError(t('partners.requestModal.consentRequired'))
      } else setError(t('partners.requestModal.error'))
    }
  }

  return (
    <AppModal
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      dir={i18n.dir()}
      testId="partner-request-modal"
      contentClassName="max-w-[560px]"
    >
      <form onSubmit={onSubmit} className="p-6" noValidate>
        <h3 className="mb-4 pe-10 text-lg font-bold text-ink">
          {t('partners.requestModal.title')}
        </h3>
        <p className="text-sm text-ink-muted" data-testid="partner-request-name">
          <span className="font-medium text-ink">{t('partners.requestModal.partnerLabel')}:</span>{' '}
          {partner.name} ({categoryLabel(partner.category, t)})
        </p>

        <div
          role="note"
          className="mt-3 rounded-xl border border-line-soft bg-surface-soft p-3"
          data-testid="partner-request-disclosure"
        >
          <h4 className="text-xs font-semibold text-ink">
            {t('partners.requestModal.disclosureTitle')}
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            {t('partners.requestModal.disclosureBody')}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-ink">
            {partner.affiliate && partner.affiliateTerms
              ? t('partners.requestModal.affiliateYes', { terms: partner.affiliateTerms })
              : t('partners.requestModal.affiliateNo')}
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
            <span>{t('partners.requestModal.contactEmailLabel')}</span>
            <input
              id="partner-request-email"
              type="email"
              dir="ltr"
              maxLength={254}
              value={contactEmail}
              onChange={(event) => setContactEmail(event.target.value)}
              className={`${INPUT_CLASS} text-start`}
              data-testid="partner-request-email"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
            <span>{t('partners.requestModal.phoneLabel')}</span>
            <input
              id="partner-request-phone"
              type="tel"
              dir="ltr"
              maxLength={40}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className={`${INPUT_CLASS} text-start`}
              data-testid="partner-request-phone"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
            <span>{t('partners.requestModal.noteLabel')}</span>
            <textarea
              id="partner-request-note"
              maxLength={500}
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className={INPUT_CLASS}
              data-testid="partner-request-note"
            />
          </label>
          <label className="flex items-start gap-2 rounded-lg border border-line-soft bg-surface-soft p-3 text-sm text-ink">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-soft-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card"
              data-testid="partner-request-consent"
            />
            <span className="text-xs leading-relaxed">{t('partners.requestModal.consentLabel')}</span>
          </label>
        </div>

        {error && (
          <div className="mt-3">
            <FieldError message={error} testId="partner-request-error" />
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className={`${PRIMARY_BUTTON_CLASS} relative ${FOCUS_RING}`}
            data-testid="partner-request-submit"
          >
            <PendingContent pending={pending}>
              {pending ? t('partners.requestModal.submitting') : t('partners.requestModal.submit')}
            </PendingContent>
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className={`${SECONDARY_BUTTON_CLASS} ${FOCUS_RING}`}
            data-testid="partner-request-cancel"
          >
            {t('partners.requestModal.cancel')}
          </button>
        </div>
      </form>
    </AppModal>
  )
}

export function PartnerDirectoryPanel({ email }: { email: string }) {
  const { t, i18n } = useTranslation()
  const partnersQuery = usePartners(true)
  const referralsQuery = useMyReferrals(true)
  const withdrawMutation = useWithdrawReferral()
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null)
  const [pendingWithdraw, setPendingWithdraw] = useState<PartnerReferral | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const partners = partnersQuery.data ?? []
  const referrals = referralsQuery.data ?? []

  async function confirmWithdraw() {
    if (!pendingWithdraw) return
    try {
      await withdrawMutation.mutateAsync(pendingWithdraw.id)
      setPendingWithdraw(null)
      setActionError(null)
    } catch {
      setPendingWithdraw(null)
      setActionError(t('partners.referrals.withdrawError'))
    }
  }

  return (
    <div className="flex flex-col gap-6" data-testid="partner-directory">
      <section className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6">
        <h2 className="text-xl font-semibold text-ink">{t('partners.directory.heading')}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-muted">
          {t('partners.directory.subtitle')}
        </p>

        <div
          role="note"
          className="mt-4 rounded-xl border border-line-soft bg-surface-soft p-3"
          data-testid="partner-directory-disclosure"
        >
          <h3 className="text-sm font-semibold text-ink">
            {t('partners.directory.disclosureTitle')}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            {t('partners.directory.disclosureBody')}
          </p>
        </div>

        {partnersQuery.isPending && (
          <LoadingIndicator
            testId="partner-directory-loading"
            label={t('partners.directory.loading')}
            className="mt-5 w-full"
          />
        )}
        {partnersQuery.isError && (
          <p role="alert" className="mt-4 text-sm text-danger" data-testid="partner-directory-error">
            {t('partners.directory.loadError')}
          </p>
        )}
        {!partnersQuery.isPending && !partnersQuery.isError && partners.length === 0 && (
          <p className="mt-4 text-sm text-ink-muted" data-testid="partner-directory-empty">
            {t('partners.directory.empty')}
          </p>
        )}
        {partners.length > 0 && (
          <ul className="mt-4 grid gap-3 lg:grid-cols-2" data-testid="partner-directory-list">
            {partners.map((partner) => (
              <li key={partner.id}>
                <article
                  className="flex h-full flex-col rounded-xl border border-line-soft bg-surface-raised p-4"
                  data-testid="partner-card"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="break-words text-base font-semibold text-ink">{partner.name}</h3>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {categoryLabel(partner.category, t)}
                      </p>
                    </div>
                    {partner.affiliate && (
                      <span
                        className="rounded-full border border-line-soft bg-surface-soft px-2 py-0.5 text-[11px] font-medium text-ink"
                        data-testid="partner-affiliate-badge"
                      >
                        {t('partners.directory.affiliateBadge')}
                      </span>
                    )}
                  </div>

                  <dl className="mt-3 flex flex-col gap-1 text-sm leading-5 text-ink-muted">
                    {partner.serviceRegion && (
                      <div className="flex gap-1">
                        <dt className="shrink-0 font-medium text-ink">
                          {t('partners.directory.serviceRegion')}:
                        </dt>
                        <dd className="min-w-0 break-words">{partner.serviceRegion}</dd>
                      </div>
                    )}
                    {partner.specialty && (
                      <div className="flex gap-1">
                        <dt className="shrink-0 font-medium text-ink">
                          {t('partners.directory.specialty')}:
                        </dt>
                        <dd className="min-w-0 break-words">{partner.specialty}</dd>
                      </div>
                    )}
                    {partner.contactEmail && (
                      <div className="flex gap-1">
                        <dt className="shrink-0 font-medium text-ink">
                          {t('partners.directory.contactEmail')}:
                        </dt>
                        <dd className="min-w-0 break-words" dir="ltr">
                          <a
                            href={`mailto:${partner.contactEmail}`}
                            className="text-soft-dark-blue underline underline-offset-4 hover:opacity-80"
                          >
                            {partner.contactEmail}
                          </a>
                        </dd>
                      </div>
                    )}
                    {partner.phone && (
                      <div className="flex gap-1">
                        <dt className="shrink-0 font-medium text-ink">
                          {t('partners.directory.phone')}:
                        </dt>
                        <dd className="min-w-0 break-words" dir="ltr">
                          {partner.phone}
                        </dd>
                      </div>
                    )}
                    {partner.website && (
                      <div className="flex gap-1">
                        <dt className="shrink-0 font-medium text-ink">
                          {t('partners.directory.website')}:
                        </dt>
                        <dd className="min-w-0 break-all" dir="ltr">
                          <a
                            href={partner.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-soft-dark-blue underline underline-offset-4 hover:opacity-80"
                          >
                            {partner.website}
                          </a>
                        </dd>
                      </div>
                    )}
                  </dl>

                  {partner.affiliate && partner.affiliateTerms && (
                    <p
                      className="mt-3 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-xs leading-relaxed text-ink"
                      data-testid="partner-affiliate-terms"
                    >
                      {t('partners.directory.affiliateTerms', { terms: partner.affiliateTerms })}
                    </p>
                  )}

                  <div className="mt-auto pt-3">
                    <button
                      type="button"
                      onClick={() => setSelectedPartner(partner)}
                      className={`${PRIMARY_BUTTON_CLASS} ${FOCUS_RING}`}
                      data-testid="partner-request-open"
                    >
                      {t('partners.directory.requestReferral')}
                    </button>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6">
        <h2 className="text-xl font-semibold text-ink">{t('partners.referrals.heading')}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-muted">
          {t('partners.referrals.hint')}
        </p>

        {referralsQuery.isPending && (
          <LoadingIndicator
            testId="partner-referrals-loading"
            label={t('partners.referrals.loading')}
            className="mt-5 w-full"
          />
        )}
        {referralsQuery.isError && (
          <p role="alert" className="mt-4 text-sm text-danger" data-testid="partner-referrals-error">
            {t('partners.referrals.loadError')}
          </p>
        )}
        {!referralsQuery.isPending && !referralsQuery.isError && referrals.length === 0 && (
          <p className="mt-4 text-sm text-ink-muted" data-testid="partner-referrals-empty">
            {t('partners.referrals.empty')}
          </p>
        )}
        {actionError && (
          <div className="mt-3">
            <FieldError message={actionError} testId="partner-referrals-action-error" />
          </div>
        )}
        {referrals.length > 0 && (
          <ul className="mt-4 flex flex-col gap-3" data-testid="partner-referrals-list">
            {referrals.map((referral) => {
              const withdrawn = referral.status === 'withdrawn'
              return (
                <li key={referral.id}>
                  <article
                    className="rounded-xl border border-line-soft bg-surface-raised p-4"
                    data-testid="partner-referral-card"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="break-words text-base font-semibold text-ink">
                          {referral.partnerName}
                        </h3>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {categoryLabel(referral.partnerCategory, t)}
                        </p>
                      </div>
                      <span
                        className="rounded-full border border-line-soft bg-surface-soft px-2 py-0.5 text-[11px] font-medium text-ink"
                        data-testid="partner-referral-status"
                      >
                        {statusLabel(referral.status, t)}
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-ink-muted" data-testid="partner-referral-consent">
                      {t('partners.referrals.consentRecorded', {
                        date: formatTimestamp(referral.consentAt, i18n.language),
                      })}
                    </p>

                    {referral.partnerAffiliate && referral.partnerAffiliateTerms && (
                      <p className="mt-1 text-xs leading-relaxed text-ink">
                        {t('partners.referrals.affiliateSnapshot', {
                          terms: referral.partnerAffiliateTerms,
                        })}
                      </p>
                    )}

                    {withdrawn ? (
                      <p
                        className="mt-3 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-xs leading-relaxed text-ink-muted"
                        data-testid="partner-referral-withdrawn"
                      >
                        {t('partners.referrals.withdrawnNote')}
                      </p>
                    ) : (
                      <>
                        <dl className="mt-3 flex flex-col gap-1 text-sm leading-5 text-ink-muted">
                          <div className="text-xs font-medium text-ink">
                            {t('partners.referrals.sharedContact')}:
                          </div>
                          {referral.contactEmail && (
                            <div className="flex gap-1">
                              <dt className="shrink-0 font-medium text-ink">
                                {t('partners.referrals.contactEmail')}:
                              </dt>
                              <dd className="min-w-0 break-words" dir="ltr">
                                {referral.contactEmail}
                              </dd>
                            </div>
                          )}
                          {referral.phone && (
                            <div className="flex gap-1">
                              <dt className="shrink-0 font-medium text-ink">
                                {t('partners.referrals.phone')}:
                              </dt>
                              <dd className="min-w-0 break-words" dir="ltr">
                                {referral.phone}
                              </dd>
                            </div>
                          )}
                          {referral.note && (
                            <div className="flex gap-1">
                              <dt className="shrink-0 font-medium text-ink">
                                {t('partners.referrals.note')}:
                              </dt>
                              <dd className="min-w-0 break-words">{referral.note}</dd>
                            </div>
                          )}
                        </dl>
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => setPendingWithdraw(referral)}
                            disabled={withdrawMutation.isPending}
                            className={`${DANGER_BUTTON_CLASS} ${FOCUS_RING}`}
                            data-testid="partner-referral-withdraw"
                          >
                            {t('partners.referrals.withdraw')}
                          </button>
                        </div>
                      </>
                    )}
                  </article>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {selectedPartner && (
        <RequestModal
          key={selectedPartner.id}
          partner={selectedPartner}
          defaultEmail={email}
          onClose={() => setSelectedPartner(null)}
          onDone={() => setSelectedPartner(null)}
        />
      )}

      <ConfirmDialog
        open={pendingWithdraw !== null}
        onOpenChange={(open) => {
          if (!open) setPendingWithdraw(null)
        }}
        title={t('partners.referrals.withdrawTitle')}
        body={t('partners.referrals.withdrawBody')}
        confirmLabel={t('partners.referrals.withdrawConfirm')}
        cancelLabel={t('partners.referrals.withdrawCancel')}
        onConfirm={() => void confirmWithdraw()}
        pending={withdrawMutation.isPending}
        testId="partner-withdraw-dialog"
      />
    </div>
  )
}

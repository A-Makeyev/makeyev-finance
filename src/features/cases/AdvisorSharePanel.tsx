'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '@/components/ui/FieldError'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import {
  useClientCaseShares,
  useCreateAdvisorCase,
  useRevokeClientShare,
} from '@/features/crm/api'
import { crmErrorKey } from '@/features/crm/errors'

/**
 * Client-side sharing for one saved mix.
 *
 * The client types an advisor email, gives explicit consent for this mix only,
 * and can revoke the share at any time. The server checks mix ownership, the
 * advisor role and the target account; the UI never sends a user id.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const STATUS_KEY: Record<string, string> = {
  pending: 'caseWorkspace.share.statusPending',
  active: 'caseWorkspace.share.statusActive',
  revoked: 'caseWorkspace.share.statusRevoked',
}

export function AdvisorSharePanel({ mixId, mixLabel }: { mixId: string; mixLabel: string }) {
  const { t } = useTranslation()
  const sharesQuery = useClientCaseShares(true)
  const createShare = useCreateAdvisorCase()
  const revokeShare = useRevokeClientShare()

  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [revokeError, setRevokeError] = useState<string | null>(null)
  const [revokingId, setRevokingId] = useState<string | null>(null)

  const shares = (sharesQuery.data ?? []).filter((share) => share.mixId === mixId)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError(null)
    setSubmitted(false)
    if (!email.trim() || !consent) return
    try {
      await createShare.mutateAsync({
        mixId,
        advisorEmail: email.trim(),
        consent: true,
      })
      setEmail('')
      setConsent(false)
      setSubmitted(true)
    } catch (error) {
      setSubmitError(crmErrorKey(error))
    }
  }

  async function onRevoke(id: string) {
    setRevokeError(null)
    setRevokingId(id)
    try {
      await revokeShare.mutateAsync(id)
    } catch (error) {
      setRevokeError(crmErrorKey(error))
    } finally {
      setRevokingId(null)
    }
  }

  return (
    <section
      className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
      data-testid="advisor-share-panel"
    >
      <h2 className="text-lg font-semibold text-ink">{t('caseWorkspace.share.heading')}</h2>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        {t('caseWorkspace.share.hint')}
      </p>
      <p className="mt-2 text-sm font-medium text-ink" data-testid="advisor-share-mix">
        {t('caseWorkspace.share.mix', { label: mixLabel })}
      </p>

      <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm text-ink-muted">
          <span>{t('caseWorkspace.share.emailLabel')}</span>
          <input
            type="email"
            required
            dir="ltr"
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t('caseWorkspace.share.emailPlaceholder')}
            className={`${INPUT_CLASS} text-start`}
            data-testid="advisor-share-email"
          />
        </label>
        <label className="flex items-start gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-soft-blue"
            data-testid="advisor-share-consent"
          />
          <span>{t('caseWorkspace.share.consentLabel')}</span>
        </label>
        {submitError && (
          <FieldError message={t(submitError)} testId="advisor-share-error" />
        )}
        {submitted && (
          <p role="status" className="text-sm text-ink" data-testid="advisor-share-success">
            {t('caseWorkspace.share.success')}
          </p>
        )}
        <div className="flex justify-start">
          <button
            type="submit"
            disabled={!email.trim() || !consent || createShare.isPending}
            aria-busy={createShare.isPending}
            className={PRIMARY_BUTTON_CLASS}
            data-testid="advisor-share-submit"
          >
            {t(createShare.isPending ? 'caseWorkspace.share.submitting' : 'caseWorkspace.share.submit')}
          </button>
        </div>
      </form>

      <div className="mt-5 border-t border-line-soft pt-4">
        <h3 className="text-base font-semibold text-ink">
          {t('caseWorkspace.share.listHeading')}
        </h3>
        {sharesQuery.isPending && (
          <LoadingIndicator
            testId="advisor-share-loading"
            label={t('caseWorkspace.share.loading')}
            className="mt-3 w-full"
          />
        )}
        {sharesQuery.isError && (
          <p role="alert" className="mt-3 text-sm text-danger" data-testid="advisor-share-load-error">
            {t('caseWorkspace.share.loadError')}
          </p>
        )}
        {!sharesQuery.isPending && !sharesQuery.isError && shares.length === 0 && (
          <p className="mt-3 text-sm text-ink-muted" data-testid="advisor-share-empty">
            {t('caseWorkspace.share.empty')}
          </p>
        )}
        {revokeError && (
          <div className="mt-3">
            <FieldError message={t(revokeError)} testId="advisor-share-revoke-error" />
          </div>
        )}
        <ul className="mt-3 flex flex-col gap-2">
          {shares.map((share) => (
            <li
              key={share.id}
              className="flex flex-col gap-2 rounded-xl border border-line-soft bg-surface-page p-3 sm:flex-row sm:items-center sm:justify-between"
              data-testid="advisor-share-row"
            >
              <div className="min-w-0">
                <p className="truncate text-start text-sm font-medium text-ink" dir="auto">
                  {share.advisorEmail ?? share.advisorName ?? t('caseWorkspace.share.unknownAdvisor')}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted" data-testid="advisor-share-status">
                  {t(STATUS_KEY[share.status] ?? 'caseWorkspace.share.statusPending')}
                </p>
              </div>
              {share.status !== 'revoked' && (
                <button
                  type="button"
                  onClick={() => void onRevoke(share.id)}
                  disabled={revokingId === share.id}
                  aria-busy={revokingId === share.id}
                  className={SECONDARY_BUTTON_CLASS}
                  data-testid="advisor-share-revoke"
                >
                  {t(
                    revokingId === share.id
                      ? 'caseWorkspace.share.revoking'
                      : 'caseWorkspace.share.revoke',
                  )}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

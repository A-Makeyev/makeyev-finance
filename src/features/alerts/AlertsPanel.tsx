'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { AverageRateBucketId } from '@/lib/averageRates'
import {
  bucketsForWatchSource,
  MAX_RATE_THRESHOLD_PP,
  RATE_SUBSCRIPTION_FREQUENCIES,
  RATE_SUBSCRIPTION_LOCALES,
  RATE_WATCH_SOURCES,
  type RateSubscriptionFrequency,
  type RateSubscriptionLocale,
  type RateWatchSource,
} from '@/lib/rateSubscriptions'
import { formatDateOnly } from '@/lib/rateValidity'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { PendingContent } from '@/components/ui/PendingContent'
import {
  useAlertPreferences,
  useRateSubscriptions,
  useSubscribeRateAlerts,
  useUnsubscribeRateAlert,
  useUpdateAlertPreferences,
} from './api'
import type { RateSubscription } from './types'

/**
 * Profile email-alerts panel (Step 41).
 *
 * Section one manages opt-in public verified rate-change subscriptions: one
 * per watched official source and term bucket, with an optional percentage-
 * point threshold, digest frequency, language and an explicit consent box.
 * Section two controls the saved-offer rate-expiry preference and points to
 * the per-mortgage reset reminder checkbox in the financial profile editor.
 * Every unsubscribe is available both here (session-scoped) and through the
 * one-click token links in the emails.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-sm text-ink placeholder:text-ink-muted outline-none transition-colors hover:border-ink focus:border-ink'
const SELECT_CLASS = `${INPUT_CLASS} appearance-none`
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-surface-page transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50'
const SECONDARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg border border-line-strong bg-surface-raised px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-50'
const DANGER_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg border border-line-soft bg-surface-card px-3 py-1.5 text-sm font-semibold text-danger transition-colors hover:border-danger disabled:cursor-not-allowed disabled:opacity-50'
const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const STATUS_KEYS: Record<string, string> = {
  'rate-unsubscribed': 'alerts.unsubscribe.rateSuccess',
  'rate-already': 'alerts.unsubscribe.rateAlready',
  'offer-unsubscribed': 'alerts.unsubscribe.offerSuccess',
  'offer-already': 'alerts.unsubscribe.offerAlready',
  'mortgage-unsubscribed': 'alerts.unsubscribe.mortgageSuccess',
  'mortgage-already': 'alerts.unsubscribe.mortgageAlready',
  invalid: 'alerts.unsubscribe.invalid',
}

function validBucket(
  source: RateWatchSource,
  value: string,
): AverageRateBucketId | null {
  const allowed = bucketsForWatchSource(source)
  return allowed.find((bucket) => bucket === value) ?? null
}

function firstBucket(source: RateWatchSource): string {
  return bucketsForWatchSource(source)[0] ?? ''
}

function subscriptionLabel(subscription: RateSubscription, t: (key: string) => string): string {
  const source = t(`alerts.sources.${subscription.source}`)
  if (!subscription.bucket) return source
  return `${source} - ${t(`rates.buckets.${subscription.bucket}`)}`
}

function consentDate(value: string, intlLocale: string): string {
  const dateOnly = value.slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) return formatDateOnly(dateOnly, intlLocale)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(intlLocale, { dateStyle: 'medium' }).format(date)
}

export function AlertsPanel() {
  const { t, i18n } = useTranslation()
  const intlLocale = i18n.language?.startsWith('en') ? 'en-US' : 'he-IL'
  const defaultLocale: RateSubscriptionLocale = i18n.language?.startsWith('en')
    ? 'en'
    : 'he'

  const subscriptionsQuery = useRateSubscriptions()
  const preferencesQuery = useAlertPreferences()
  const subscribeMutation = useSubscribeRateAlerts()
  const unsubscribeMutation = useUnsubscribeRateAlert()
  const updatePreferencesMutation = useUpdateAlertPreferences()

  const [statusKey, setStatusKey] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [preferenceError, setPreferenceError] = useState<string | null>(null)
  const [source, setSource] = useState<RateWatchSource>('prime')
  const [bucket, setBucket] = useState<string>('')
  const [threshold, setThreshold] = useState('')
  const [frequency, setFrequency] = useState<RateSubscriptionFrequency>('immediate')
  const [locale, setLocale] = useState<RateSubscriptionLocale>(defaultLocale)
  const [consent, setConsent] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('alerts')
    if (code && STATUS_KEYS[code]) {
      setStatusKey(STATUS_KEYS[code])
      params.delete('alerts')
      const query = params.toString()
      const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
      window.history.replaceState({}, '', nextUrl)
    }
  }, [])

  useEffect(() => {
    setBucket((current) => {
      if (source === 'prime') return ''
      const allowed = bucketsForWatchSource(source)
      return allowed.find((entry) => entry === current) ?? firstBucket(source)
    })
  }, [source])

  const subscriptions = subscriptionsQuery.data ?? []
  const loading = subscriptionsQuery.isPending || preferencesQuery.isPending
  const loadError = subscriptionsQuery.isError || preferencesQuery.isError
  const offerExpiryEmails = preferencesQuery.data?.offerExpiryEmails ?? true

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setNotice(null)
    if (!consent) {
      setFormError(t('alerts.panel.consentRequired'))
      return
    }
    let thresholdPp: number | null = null
    if (threshold.trim() !== '') {
      const parsed = Number(threshold.trim())
      if (
        !Number.isFinite(parsed) ||
        parsed < 0 ||
        parsed > MAX_RATE_THRESHOLD_PP ||
        (parsed > 0 && parsed < 0.01)
      ) {
        setFormError(t('alerts.errors.invalidInput'))
        return
      }
      thresholdPp = parsed
    }
    const selectedBucket = source === 'prime' ? null : validBucket(source, bucket)
    if (source !== 'prime' && !selectedBucket) {
      setFormError(t('alerts.errors.invalidInput'))
      return
    }
    try {
      await subscribeMutation.mutateAsync({
        source,
        bucket: selectedBucket,
        thresholdPp,
        frequency,
        locale,
        consent: true,
      })
      setConsent(false)
      setNotice(t('alerts.panel.subscribedDone'))
      setStatusKey(null)
    } catch (error) {
      const token = error instanceof Error ? error.message : ''
      if (token === 'rate_limited') setFormError(t('alerts.errors.rateLimited'))
      else if (token === 'limit_reached') setFormError(t('alerts.errors.limitReached'))
      else if (token === 'consent_required') {
        setFormError(t('alerts.panel.consentRequired'))
      } else setFormError(t('alerts.panel.subscribeError'))
    }
  }

  async function onUnsubscribe(id: string) {
    setListError(null)
    setNotice(null)
    setBusyId(id)
    try {
      await unsubscribeMutation.mutateAsync(id)
      setNotice(t('alerts.panel.unsubscribedDone'))
      setStatusKey(null)
    } catch {
      setListError(t('alerts.panel.unsubscribeError'))
    } finally {
      setBusyId(null)
    }
  }

  async function onToggleOfferExpiry(next: boolean) {
    setPreferenceError(null)
    try {
      await updatePreferencesMutation.mutateAsync(next)
    } catch {
      setPreferenceError(t('alerts.panel.offerPreferenceError'))
    }
  }

  return (
    <section
      id="profile-alerts"
      className="mt-5 rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
      data-testid="profile-alerts"
      aria-labelledby="profile-alerts-heading"
    >
      <div className="min-w-0">
        <h2 id="profile-alerts-heading" className="text-lg font-semibold text-ink">
          {t('alerts.panel.heading')}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-muted">
          {t('alerts.panel.subtitle')}
        </p>
      </div>

      {(statusKey || notice) && (
        <p
          role="status"
          aria-live="polite"
          className="mt-4 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-sm text-ink"
          data-testid="alerts-status"
        >
          {statusKey ? t(statusKey) : notice}
        </p>
      )}

      {loading && (
        <LoadingIndicator
          testId="alerts-loading"
          label={t('alerts.panel.loading')}
          className="mt-5 w-full"
        />
      )}
      {loadError && (
        <p role="alert" data-testid="alerts-load-error" className="mt-4 text-sm text-danger">
          {t('alerts.panel.loadError')}
        </p>
      )}

      {!loading && !loadError && (
        <div className="mt-5 flex flex-col gap-6">
          <div>
            <h3 className="text-base font-semibold text-ink">
              {t('alerts.panel.subscriptionsHeading')}
            </h3>
            {subscriptions.length === 0 ? (
              <p className="mt-2 text-sm text-ink-muted" data-testid="alerts-empty">
                {t('alerts.panel.subscriptionsEmpty')}
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-3" data-testid="alerts-subscriptions">
                {subscriptions.map((subscription) => (
                  <li
                    key={subscription.id}
                    className="flex flex-col gap-2 rounded-xl border border-line-soft bg-surface-soft p-3 sm:flex-row sm:items-center sm:justify-between"
                    data-testid={`alert-subscription-${subscription.id}`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        {subscriptionLabel(subscription, t)}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                        {subscription.thresholdPp === null
                          ? t('alerts.panel.thresholdAny')
                          : t('alerts.panel.thresholdValue', {
                              value: subscription.thresholdPp,
                            })}
                        {' ~ '}
                        {t(
                          subscription.frequency === 'immediate'
                            ? 'alerts.panel.frequencyImmediate'
                            : 'alerts.panel.frequencyDaily',
                        )}
                        {' ~ '}
                        {t(
                          subscription.status === 'active'
                            ? 'alerts.panel.active'
                            : 'alerts.panel.unsubscribed',
                        )}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {t('alerts.panel.consentAt', {
                          date: consentDate(subscription.consentAt, intlLocale),
                        })}
                      </p>
                    </div>
                    {subscription.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => void onUnsubscribe(subscription.id)}
                        disabled={busyId === subscription.id}
                        aria-busy={busyId === subscription.id}
                        className={`${DANGER_BUTTON_CLASS} ${FOCUS_RING} shrink-0`}
                        data-testid={`alert-unsubscribe-${subscription.id}`}
                      >
                        <PendingContent
                          pending={busyId === subscription.id}
                          spinnerTestId="alert-unsubscribe-spinner"
                        >
                          {busyId === subscription.id
                            ? t('alerts.panel.unsubscribing')
                            : t('alerts.panel.unsubscribe')}
                        </PendingContent>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {listError && (
              <div className="mt-3">
                <FieldError message={listError} testId="alerts-list-error" />
              </div>
            )}
          </div>

          <form
            onSubmit={onSubmit}
            noValidate
            className="rounded-xl border border-line-soft bg-surface-soft p-4"
            data-testid="alerts-subscribe-form"
          >
            <h3 className="text-base font-semibold text-ink">
              {t('alerts.panel.subscribeHeading')}
            </h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
                <span>{t('alerts.panel.sourceLabel')}</span>
                <FlipSelect
                  value={source}
                  onChange={(value) => setSource(value as RateWatchSource)}
                  selectId="alert-source"
                  testId="alert-source"
                  className={SELECT_CLASS}
                >
                  {RATE_WATCH_SOURCES.map((entry) => (
                    <option key={entry} value={entry}>
                      {t(`alerts.sources.${entry}`)}
                    </option>
                  ))}
                </FlipSelect>
              </label>

              {source !== 'prime' && (
                <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
                  <span>{t('alerts.panel.bucketLabel')}</span>
                  <FlipSelect
                    value={bucket}
                    onChange={setBucket}
                    selectId="alert-bucket"
                    testId="alert-bucket"
                    className={SELECT_CLASS}
                  >
                    {bucketsForWatchSource(source).map((entry) => (
                      <option key={entry} value={entry}>
                        {t(`rates.buckets.${entry}`)}
                      </option>
                    ))}
                  </FlipSelect>
                </label>
              )}

              <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
                <span>{t('alerts.panel.thresholdLabel')}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={threshold}
                  onChange={(event) => setThreshold(event.target.value)}
                  className={INPUT_CLASS}
                  aria-describedby="alert-threshold-hint"
                  data-testid="alert-threshold"
                />
                <span id="alert-threshold-hint" className="font-normal leading-relaxed">
                  {t('alerts.panel.thresholdHint')}
                </span>
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
                <span>{t('alerts.panel.frequencyLabel')}</span>
                <FlipSelect
                  value={frequency}
                  onChange={(value) => setFrequency(value as RateSubscriptionFrequency)}
                  selectId="alert-frequency"
                  testId="alert-frequency"
                  className={SELECT_CLASS}
                >
                  {RATE_SUBSCRIPTION_FREQUENCIES.map((entry) => (
                    <option key={entry} value={entry}>
                      {t(
                        entry === 'immediate'
                          ? 'alerts.panel.frequencyImmediate'
                          : 'alerts.panel.frequencyDaily',
                      )}
                    </option>
                  ))}
                </FlipSelect>
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
                <span>{t('alerts.panel.localeLabel')}</span>
                <FlipSelect
                  value={locale}
                  onChange={(value) => setLocale(value as RateSubscriptionLocale)}
                  selectId="alert-locale"
                  testId="alert-locale"
                  className={SELECT_CLASS}
                >
                  {RATE_SUBSCRIPTION_LOCALES.map((entry) => (
                    <option key={entry} value={entry}>
                      {t(entry === 'en' ? 'alerts.panel.localeEn' : 'alerts.panel.localeHe')}
                    </option>
                  ))}
                </FlipSelect>
              </label>
            </div>

            <label className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-soft-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card"
                data-testid="alert-consent"
              />
              <span>{t('alerts.panel.consentLabel')}</span>
            </label>

            {formError && (
              <div className="mt-3">
                <FieldError message={formError} testId="alert-form-error" />
              </div>
            )}

            <button
              type="submit"
              disabled={subscribeMutation.isPending}
              aria-busy={subscribeMutation.isPending}
              className={`${PRIMARY_BUTTON_CLASS} ${FOCUS_RING} mt-4`}
              data-testid="alert-subscribe"
            >
              <PendingContent
                pending={subscribeMutation.isPending}
                spinnerTestId="alert-subscribe-spinner"
              >
                {subscribeMutation.isPending
                  ? t('alerts.panel.subscribing')
                  : t('alerts.panel.subscribe')}
              </PendingContent>
            </button>
          </form>

          <div>
            <h3 className="text-base font-semibold text-ink">
              {t('alerts.panel.personalHeading')}
            </h3>
            <label className="mt-3 flex items-start gap-2 rounded-xl border border-line-soft bg-surface-soft p-3 text-sm text-ink">
              <input
                type="checkbox"
                checked={offerExpiryEmails}
                disabled={updatePreferencesMutation.isPending}
                onChange={(event) => void onToggleOfferExpiry(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-soft-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card"
                data-testid="alert-offer-expiry"
              />
              <span className="min-w-0">
                <span className="block font-medium">
                  {t('alerts.panel.offerExpiryLabel')}{' '}
                  <span className="text-xs font-normal text-ink-muted">
                    ({t(offerExpiryEmails ? 'alerts.panel.offerExpiryOn' : 'alerts.panel.offerExpiryOff')})
                  </span>
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-ink-muted">
                  {t('alerts.panel.offerExpiryHint')}
                </span>
              </span>
            </label>
            {preferenceError && (
              <div className="mt-3">
                <FieldError message={preferenceError} testId="alert-preference-error" />
              </div>
            )}
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              {t('alerts.panel.mortgageResetHint')}
            </p>
            <a
              href="#profile-finances"
              className={`${SECONDARY_BUTTON_CLASS} ${FOCUS_RING} mt-2`}
              data-testid="alert-open-finances"
            >
              {t('alerts.panel.openFinance')}
            </a>
          </div>
        </div>
      )}
    </section>
  )
}

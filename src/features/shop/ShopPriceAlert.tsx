'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FaBell } from 'react-icons/fa'
import {
  forgetPriceAlertStatus,
  forgetPriceAlertUnsubscribeToken,
  readPriceAlertStatus,
  readPriceAlertUnsubscribeToken,
  rememberPriceAlertStatus,
  rememberPriceAlertUnsubscribeToken,
} from './priceAlertMemory'

type FormStatus = 'idle' | 'sending' | 'rate_limited' | 'error'
type PriceAlertView = 'checking' | 'form' | 'pending' | 'active'

/**
 * The shop price-drop subscription form.
 *
 * One address for the whole shop: the visitor hears about any design that gets
 * cheaper, whether by a lower price or a new sale, so there is nothing to pick
 * here. Submitting stores a pending row and sends a confirmation mail; the copy
 * makes clear that nothing is sent until that link is opened.
 *
 * The form is always visible (no collapse toggle) inside its own card.
 */
export function ShopPriceAlert({
  ready,
  embedded = false,
  initialStatus = null,
}: {
  ready: boolean
  /** True inside a modal, where the row needs no page border or margin. */
  embedded?: boolean
  /** Server-side subscription state for the signed-in buyer's email. */
  initialStatus?: 'active' | 'pending' | 'unsubscribed' | null
}) {
  const { t, i18n } = useTranslation()
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState<FormStatus>('idle')
  const [unsubscribing, setUnsubscribing] = useState(false)
  const [unsubscribeError, setUnsubscribeError] = useState<string | null>(null)
  const [view, setView] = useState<PriceAlertView>(() =>
    initialStatus === 'active' || initialStatus === 'pending'
      ? initialStatus
      : initialStatus === 'unsubscribed'
        ? 'form'
        : 'checking',
  )

  useEffect(() => {
    if (initialStatus === 'active' || initialStatus === 'pending') {
      setView(initialStatus)
      return
    }
    if (initialStatus === 'unsubscribed') {
      forgetPriceAlertStatus()
      setView('form')
      return
    }
    setView(readPriceAlertStatus() ?? 'form')
  }, [initialStatus])

  if (!ready) {
    return (
      <p
        className={`${embedded ? '' : 'mt-6'} text-sm text-ink-muted`}
        data-testid="shop-price-alert-unavailable"
      >
        {t('shop.priceAlert.title')}: {t('shop.priceAlert.unavailable')}
      </p>
    )
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!email.trim() || !consent || status === 'sending') return
    setStatus('sending')

    let response: Response
    try {
      response = await fetch('/api/shop/price-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          locale: i18n.language === 'en' ? 'en' : 'he',
          consent,
        }),
      })
    } catch {
      setStatus('error')
      return
    }

    if (response.status === 202) {
      rememberPriceAlertStatus('pending')
      try {
        const data = (await response.json()) as { unsubscribeToken?: unknown }
        if (typeof data.unsubscribeToken === 'string' && data.unsubscribeToken.length > 0) {
          rememberPriceAlertUnsubscribeToken(data.unsubscribeToken)
        }
      } catch {
        // The confirmation link still works without a local unsubscribe token.
      }
      setStatus('idle')
      setView('pending')
      setEmail('')
      setConsent(false)
      return
    }
    setStatus(response.status === 429 ? 'rate_limited' : 'error')
  }

  async function unsubscribe() {
    if (unsubscribing) return
    setUnsubscribing(true)
    setUnsubscribeError(null)
    const token = readPriceAlertUnsubscribeToken()
    try {
      const response = await fetch('/api/shop/price-alerts/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(token ? { token } : {}),
      })
      if (!response.ok) throw new Error('unsubscribe failed')
    } catch {
      setUnsubscribing(false)
      setUnsubscribeError(t('shop.priceAlert.unsubscribeError'))
      return
    }
    forgetPriceAlertStatus()
    forgetPriceAlertUnsubscribeToken()
    setUnsubscribing(false)
    setView('form')
  }

  const message =
    status === 'rate_limited'
      ? t('shop.rateLimited')
      : status === 'error'
        ? t('shop.priceAlert.error')
        : null

  return (
    <div
      className={embedded ? '' : 'mt-8 border-t border-line-soft pt-4'}
      data-testid="shop-price-alert"
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-ink">
        <FaBell className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>{t('shop.priceAlert.title')}</span>
      </p>
      {view === 'checking' && null}

      {view === 'active' && (
        <div className="mt-3" data-testid="shop-price-alert-active">
          <button
            type="button"
            onClick={unsubscribe}
            disabled={unsubscribing}
            className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-line-strong bg-surface-card px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            data-testid="shop-price-alert-unsubscribe"
          >
            {unsubscribing
              ? t('shop.priceAlert.unsubscribing')
              : t('shop.priceAlert.unsubscribeAction')}
          </button>
          {unsubscribeError && (
            <p role="alert" className="mt-2 text-xs leading-relaxed text-danger" data-testid="shop-price-alert-unsubscribe-error">
              {unsubscribeError}
            </p>
          )}
        </div>
      )}

      {view === 'pending' && (
        <div className="mt-2" data-testid="shop-price-alert-pending">
          <p className="text-sm leading-relaxed text-ink-muted">
            {t('shop.priceAlert.checkEmail')}
          </p>
          <button
            type="button"
            onClick={() => {
              forgetPriceAlertStatus()
              setView('form')
            }}
            className="mt-2 text-xs font-semibold text-ink underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            data-testid="shop-price-alert-resend"
          >
            {t('shop.priceAlert.resend')}
          </button>
        </div>
      )}

      {view === 'form' && (
        <>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            {t('shop.priceAlert.intro')}
          </p>

          <form className="mt-3 flex flex-col gap-3" onSubmit={submit} noValidate>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="min-w-0 flex-1">
                <span className="sr-only">{t('shop.priceAlert.emailLabel')}</span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  dir={i18n.dir()}
                  className="h-10 w-full rounded-lg border border-line-strong bg-surface-card px-3 text-sm text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                  placeholder={t('shop.priceAlert.emailPlaceholder')}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  data-testid="shop-price-alert-email"
                />
              </label>
              <button
                type="submit"
                disabled={status === 'sending' || !email.trim() || !consent}
                className="inline-grid h-10 shrink-0 place-items-center rounded-lg bg-ink px-4 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
                data-testid="shop-price-alert-submit"
              >
                <span
                  aria-hidden
                  className={`col-start-1 row-start-1 ${status === 'sending' ? 'invisible' : ''}`}
                >
                  {t('shop.priceAlert.submit')}
                </span>
                <span
                  aria-hidden
                  className={`col-start-1 row-start-1 ${status === 'sending' ? '' : 'invisible'}`}
                >
                  {t('shop.priceAlert.sending')}
                </span>
                <span className="sr-only">
                  {status === 'sending' ? t('shop.priceAlert.sending') : t('shop.priceAlert.submit')}
                </span>
              </button>
            </div>

            <label className="flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-ink"
                data-testid="shop-price-alert-consent"
              />
              <span>{t('shop.priceAlert.consent')}</span>
            </label>

            {message && (
              <p
                role="alert"
                className={`text-xs leading-relaxed ${status === 'error' ? 'text-danger' : 'text-ink'}`}
                data-testid="shop-price-alert-status"
              >
                {message}
              </p>
            )}
          </form>
        </>
      )}
    </div>
  )
}

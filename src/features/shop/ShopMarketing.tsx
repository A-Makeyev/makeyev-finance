'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FaEnvelopeOpenText } from 'react-icons/fa'
import { useSearchParams } from '@/router'
import { SITE } from '@/config/siteConfig'
import {
  forgetMarketingStatus,
  forgetMarketingUnsubscribeToken,
  readMarketingStatus,
  readMarketingUnsubscribeToken,
  rememberMarketingStatus,
  rememberMarketingUnsubscribeToken,
} from './marketingMemory'

type FormStatus = 'idle' | 'sending' | 'rate_limited' | 'error'
type MarketingView = 'checking' | 'form' | 'pending' | 'active'

/**
 * The shop marketing opt-in form.
 *
 * Separate from the price-alert form: its own email field, its own unchecked
 * consent box and its own confirmation mail. Nothing is sent until the address
 * opens the confirmation link. The checkbox is never pre-ticked and never
 * bundled with the price-alert checkbox. The consent copy names the store and
 * its contact details, and the withdrawal button removes the address with the
 * token this browser saved.
 */
export function ShopMarketing({ ready }: { ready: boolean }) {
  const { t, i18n } = useTranslation()
  const [params] = useSearchParams()
  const notify = params.get('notify')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState<FormStatus>('idle')
  const [unsubscribing, setUnsubscribing] = useState(false)
  const [unsubscribeError, setUnsubscribeError] = useState<string | null>(null)
  const [canUnsubscribe, setCanUnsubscribe] = useState(false)
  const [view, setView] = useState<MarketingView>('checking')

  useEffect(() => {
    if (notify === 'marketing_confirmed') {
      rememberMarketingStatus('active')
      setView('active')
      return
    }
    if (notify === 'marketing_unsubscribed') {
      forgetMarketingStatus()
      forgetMarketingUnsubscribeToken()
      setView('form')
      return
    }
    setView(readMarketingStatus() ?? 'form')
  }, [notify])

  useEffect(() => {
    setCanUnsubscribe(readMarketingUnsubscribeToken() !== null)
  }, [view])

  if (!ready) {
    return (
      <div className="mt-8 border-t border-line-soft pt-4" data-testid="shop-marketing">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <FaEnvelopeOpenText className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>{t('shop.marketing.title')}</span>
        </p>
        <p className="mt-2 text-sm text-ink-muted" data-testid="shop-marketing-unavailable">
          {t('shop.marketing.unavailable')}
        </p>
      </div>
    )
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!email.trim() || !consent || status === 'sending') return
    setStatus('sending')

    let response: Response
    try {
      response = await fetch('/api/shop/marketing', {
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
      rememberMarketingStatus('pending')
      try {
        const data = (await response.json()) as { unsubscribeToken?: unknown }
        if (typeof data.unsubscribeToken === 'string' && data.unsubscribeToken.length > 0) {
          rememberMarketingUnsubscribeToken(data.unsubscribeToken)
        }
      } catch {
        // The withdrawal link in the confirmation mail still works.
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
    const token = readMarketingUnsubscribeToken()
    if (!token) return
    setUnsubscribing(true)
    setUnsubscribeError(null)
    try {
      const response = await fetch('/api/shop/marketing/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      if (!response.ok) throw new Error('unsubscribe failed')
    } catch {
      setUnsubscribing(false)
      setUnsubscribeError(t('shop.marketing.unsubscribeError'))
      return
    }
    forgetMarketingStatus()
    forgetMarketingUnsubscribeToken()
    setUnsubscribing(false)
    setView('form')
  }

  const message =
    status === 'rate_limited'
      ? t('shop.rateLimited')
      : status === 'error'
        ? t('shop.marketing.error')
        : null

  return (
    <div className="mt-8 border-t border-line-soft pt-4" data-testid="shop-marketing">
      <p className="flex items-center gap-2 text-sm font-semibold text-ink">
        <FaEnvelopeOpenText className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>{t('shop.marketing.title')}</span>
      </p>

      {view === 'active' && (
        <div className="mt-3" data-testid="shop-marketing-active">
          <p className="text-sm leading-relaxed text-ink-muted">
            {t('shop.marketing.confirmed')}
          </p>
          {canUnsubscribe && (
            <button
              type="button"
              onClick={unsubscribe}
              disabled={unsubscribing}
              className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-lg border border-line-strong bg-surface-card px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              data-testid="shop-marketing-unsubscribe"
            >
              {unsubscribing
                ? t('shop.marketing.unsubscribing')
                : t('shop.marketing.unsubscribeAction')}
            </button>
          )}
          {unsubscribeError && (
            <p
              role="alert"
              className="mt-2 text-xs leading-relaxed text-danger"
              data-testid="shop-marketing-unsubscribe-error"
            >
              {unsubscribeError}
            </p>
          )}
        </div>
      )}

      {view === 'pending' && (
        <div className="mt-2" data-testid="shop-marketing-pending">
          <p className="text-sm leading-relaxed text-ink-muted">
            {t('shop.marketing.checkEmail')}
          </p>
          <button
            type="button"
            onClick={() => {
              forgetMarketingStatus()
              setView('form')
            }}
            className="mt-2 text-xs font-semibold text-ink underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            data-testid="shop-marketing-resend"
          >
            {t('shop.marketing.resend')}
          </button>
        </div>
      )}

      {view === 'form' && (
        <>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            {t('shop.marketing.intro')}
          </p>

          <form className="mt-3 flex flex-col gap-3" onSubmit={submit} noValidate>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="min-w-0 flex-1">
                <span className="sr-only">{t('shop.marketing.emailLabel')}</span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  dir={i18n.dir()}
                  className="h-10 w-full rounded-lg border border-line-strong bg-surface-card px-3 text-sm text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                  placeholder={t('shop.marketing.emailPlaceholder')}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  data-testid="shop-marketing-email"
                />
              </label>
              <button
                type="submit"
                disabled={status === 'sending' || !email.trim() || !consent}
                className="inline-grid h-10 shrink-0 place-items-center rounded-lg bg-ink px-4 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
                data-testid="shop-marketing-submit"
              >
                <span
                  aria-hidden
                  className={`col-start-1 row-start-1 ${status === 'sending' ? 'invisible' : ''}`}
                >
                  {t('shop.marketing.submit')}
                </span>
                <span
                  aria-hidden
                  className={`col-start-1 row-start-1 ${status === 'sending' ? '' : 'invisible'}`}
                >
                  {t('shop.marketing.sending')}
                </span>
                <span className="sr-only">
                  {status === 'sending'
                    ? t('shop.marketing.sending')
                    : t('shop.marketing.submit')}
                </span>
              </button>
            </div>

            <label className="flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-1 h-3.5 w-3.5 shrink-0 accent-ink"
                data-testid="shop-marketing-consent"
              />
              <span>
                {t('shop.marketing.consent', {
                  name: SITE.name,
                  email: SITE.emailMain,
                  phone: SITE.phoneDisplay,
                })}
              </span>
            </label>

            {message && (
              <p
                role="alert"
                className={`text-xs leading-relaxed ${status === 'error' ? 'text-danger' : 'text-ink'}`}
                data-testid="shop-marketing-status"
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

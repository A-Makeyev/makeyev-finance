'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

type FormStatus = 'idle' | 'sending' | 'sent' | 'rate_limited' | 'error'

/**
 * The shop price-drop subscription form.
 *
 * One address for the whole shop: the visitor hears about any design that gets
 * cheaper, whether by a lower price or a new sale, so there is nothing to pick
 * here. Submitting stores a pending row and sends a confirmation mail; the copy
 * makes clear that nothing is sent until that link is opened.
 */
export function ShopPriceAlert({ ready }: { ready: boolean }) {
  const { t, i18n } = useTranslation()
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState<FormStatus>('idle')

  if (!ready) {
    return (
      <section
        className="mt-6 max-w-xl rounded-xl border border-line-soft bg-surface-card p-4"
        data-testid="shop-price-alert-unavailable"
      >
        <h2 className="text-sm font-semibold text-ink">{t('shop.priceAlert.title')}</h2>
        <p className="mt-1 text-xs text-ink-muted">{t('shop.priceAlert.unavailable')}</p>
      </section>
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
      setStatus('sent')
      setEmail('')
      setConsent(false)
      return
    }
    setStatus(response.status === 429 ? 'rate_limited' : 'error')
  }

  const message =
    status === 'sent'
      ? t('shop.priceAlert.checkEmail')
      : status === 'rate_limited'
        ? t('shop.rateLimited')
        : status === 'error'
          ? t('shop.priceAlert.error')
          : null

  return (
    <section
      className="mt-6 max-w-xl rounded-xl border border-line-soft bg-surface-card p-4"
      data-testid="shop-price-alert"
    >
      <h2 className="text-sm font-semibold text-ink">{t('shop.priceAlert.title')}</h2>
      <p className="mt-1 text-xs text-ink-muted">{t('shop.priceAlert.intro')}</p>

      <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={submit} noValidate>
        <label className="flex-1">
          <span className="sr-only">{t('shop.priceAlert.emailLabel')}</span>
          <input
            type="email"
            autoComplete="email"
            required
            dir={i18n.dir()}
            className="h-10 w-full rounded-lg border border-line-strong bg-surface-page px-3 text-sm text-ink"
            placeholder={t('shop.priceAlert.emailPlaceholder')}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            data-testid="shop-price-alert-email"
          />
        </label>
        <button
          type="submit"
          disabled={status === 'sending' || !email.trim() || !consent}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-ink px-4 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
          data-testid="shop-price-alert-submit"
        >
          {status === 'sending' ? t('shop.priceAlert.sending') : t('shop.priceAlert.submit')}
        </button>
      </form>

      <label className="mt-2 flex items-start gap-2 text-xs text-ink-muted">
        <input
          type="checkbox"
          required
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-0.5 h-3.5 w-3.5 accent-ink"
          data-testid="shop-price-alert-consent"
        />
        <span>{t('shop.priceAlert.consent')}</span>
      </label>

      {message && (
        <p
          role={status === 'sent' ? 'status' : 'alert'}
          className={`mt-2 text-xs ${status === 'error' ? 'text-danger' : 'text-ink'}`}
          data-testid="shop-price-alert-status"
        >
          {message}
        </p>
      )}
    </section>
  )
}

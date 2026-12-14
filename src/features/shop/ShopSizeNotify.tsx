'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { AppSelect } from '@/components/ui/AppSelect'
import type { ShopSize } from './product'

interface ShopSizeNotifyProps {
  productId: string
  soldOutSizes: readonly ShopSize[]
}

type FormStatus = 'idle' | 'sending' | 'sent' | 'in_stock' | 'rate_limited' | 'error'

/**
 * The "notify me" form on a design page.
 *
 * It only appears while at least one size is sold out, and only offers those
 * sizes. Submitting starts the same double opt-in back-in-stock alert as the
 * wishlist form: a confirmation mail goes out first, and nothing else is sent
 * until that link is opened.
 */
export function ShopSizeNotify({ productId, soldOutSizes }: ShopSizeNotifyProps) {
  const { t, i18n } = useTranslation()
  const [size, setSize] = useState<ShopSize>(soldOutSizes[0] ?? 'M')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState<FormStatus>('idle')

  if (soldOutSizes.length === 0) return null

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!size || !email.trim() || !consent || status === 'sending') return
    setStatus('sending')

    let response: Response
    try {
      response = await fetch('/api/shop/stock-notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          productId,
          size,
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
    if (response.status === 409) {
      setStatus('in_stock')
      return
    }
    setStatus(response.status === 429 ? 'rate_limited' : 'error')
  }

  const message =
    status === 'sent'
      ? t('shop.sizeNotify.checkEmail')
      : status === 'in_stock'
        ? t('shop.sizeNotify.inStock')
        : status === 'rate_limited'
          ? t('shop.rateLimited')
          : status === 'error'
            ? t('shop.sizeNotify.error')
            : null

  return (
    <details
      className="mt-3 rounded-xl border border-line-soft bg-surface-soft px-3 py-2.5"
      data-testid="shop-size-notify"
    >
      <summary className="cursor-pointer text-sm font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
        {t('shop.sizeNotify.title')}
      </summary>

      <form className="mt-3 grid gap-3" onSubmit={submit} noValidate>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            {t('shop.sizeNotify.sizeLabel')}
            <AppSelect
              className="h-11 w-24"
              value={size}
              onChange={(value) => setSize(value as ShopSize)}
              testId="shop-size-notify-size"
            >
              {soldOutSizes.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </AppSelect>
          </label>

          <label className="flex min-w-[180px] flex-1 flex-col gap-1.5 text-sm font-medium text-ink">
            {t('shop.sizeNotify.emailLabel')}
            <input
              type="email"
              autoComplete="email"
              required
              dir="ltr"
              className="h-11 rounded-lg border border-line-strong bg-surface-card px-3 text-sm text-ink"
              placeholder={t('shop.sizeNotify.emailPlaceholder')}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              data-testid="shop-size-notify-email"
            />
          </label>
        </div>

        <label className="flex items-start gap-2 text-sm text-ink-muted">
          <input
            type="checkbox"
            required
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-ink"
            data-testid="shop-size-notify-consent"
          />
          <span>{t('shop.sizeNotify.consent')}</span>
        </label>

        <div>
          <button
            type="submit"
            disabled={status === 'sending' || !email.trim() || !consent}
            className="inline-flex rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
            data-testid="shop-size-notify-submit"
          >
            {status === 'sending' ? t('shop.sizeNotify.sending') : t('shop.sizeNotify.submit')}
          </button>
        </div>
      </form>

      {message && (
        <p
          role={status === 'sent' || status === 'in_stock' ? 'status' : 'alert'}
          className={`mt-3 text-sm ${status === 'error' ? 'text-danger' : 'text-ink'}`}
          data-testid="shop-size-notify-status"
        >
          {message}
        </p>
      )}
    </details>
  )
}

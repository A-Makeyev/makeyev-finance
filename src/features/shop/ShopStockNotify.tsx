'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  SHOP_SIZES,
  type ShopDesign,
  type ShopSize,
} from './product'

interface ShopStockNotifyProps {
  saved: readonly ShopDesign[]
  stock: Record<ShopSize, number> | null
  ready: boolean
}

type FormStatus = 'idle' | 'sending' | 'sent' | 'in_stock' | 'rate_limited' | 'error'

/**
 * The wishlist back-in-stock form.
 *
 * Only sold-out sizes are offered. Submitting stores a pending alert and sends
 * a confirmation mail; the copy makes clear that nothing is sent until that
 * link is opened. localStorage still owns the saved designs, so this form reads
 * the same `saved` list the grid renders.
 */
export function ShopStockNotify({ saved, stock, ready }: ShopStockNotifyProps) {
  const { t, i18n } = useTranslation()
  const soldOutSizes = useMemo(
    () => (stock ? SHOP_SIZES.filter((size) => stock[size] <= 0) : []),
    [stock],
  )
  const [productId, setProductId] = useState(saved[0]?.slug ?? '')
  const [size, setSize] = useState<ShopSize | ''>(soldOutSizes[0] ?? '')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState<FormStatus>('idle')

  if (saved.length === 0) return null

  if (!ready || !stock) {
    return (
      <section
        className="mt-10 rounded-2xl border border-line-soft bg-surface-card p-5"
        data-testid="shop-stock-notify-unavailable"
      >
        <h2 className="text-lg font-semibold text-ink">{t('shop.stockNotify.title')}</h2>
        <p className="mt-2 text-sm text-ink-muted">{t('shop.stockNotify.unavailable')}</p>
      </section>
    )
  }

  if (soldOutSizes.length === 0) {
    return (
      <section
        className="mt-10 rounded-2xl border border-line-soft bg-surface-card p-5"
        data-testid="shop-stock-notify-none"
      >
        <h2 className="text-lg font-semibold text-ink">{t('shop.stockNotify.title')}</h2>
        <p className="mt-2 text-sm text-ink-muted">{t('shop.stockNotify.noSoldOut')}</p>
      </section>
    )
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!productId || !size || !email.trim() || !consent || status === 'sending') return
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
      ? t('shop.stockNotify.checkEmail')
      : status === 'in_stock'
        ? t('shop.stockNotify.inStock')
        : status === 'rate_limited'
          ? t('shop.rateLimited')
          : status === 'error'
            ? t('shop.stockNotify.error')
            : null

  return (
    <section
      className="mt-10 rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
      data-testid="shop-stock-notify"
    >
      <h2 className="text-lg font-semibold text-ink">{t('shop.stockNotify.title')}</h2>
      <p className="mt-2 max-w-2xl text-sm text-ink-muted">{t('shop.stockNotify.intro')}</p>

      <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={submit} noValidate>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
          {t('shop.stockNotify.designLabel')}
          <select
            className="h-11 rounded-lg border border-line-strong bg-surface-page px-3 text-sm text-ink"
            value={productId}
            onChange={(event) => setProductId(event.target.value)}
            data-testid="shop-stock-notify-design"
          >
            {saved.map((design) => (
              <option key={design.slug} value={design.slug}>
                {design.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
          {t('shop.stockNotify.sizeLabel')}
          <select
            className="h-11 rounded-lg border border-line-strong bg-surface-page px-3 text-sm text-ink"
            value={size}
            onChange={(event) => setSize(event.target.value as ShopSize)}
            data-testid="shop-stock-notify-size"
          >
            {soldOutSizes.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink sm:col-span-2">
          {t('shop.stockNotify.emailLabel')}
          <input
            type="email"
            autoComplete="email"
            required
            dir="ltr"
            className="h-11 rounded-lg border border-line-strong bg-surface-page px-3 text-sm text-ink"
            placeholder={t('shop.stockNotify.emailPlaceholder')}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            data-testid="shop-stock-notify-email"
          />
        </label>

        <label className="flex items-start gap-2 text-sm text-ink-muted sm:col-span-2">
          <input
            type="checkbox"
            required
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-ink"
            data-testid="shop-stock-notify-consent"
          />
          <span>{t('shop.stockNotify.consent')}</span>
        </label>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={status === 'sending' || !email.trim() || !consent}
            className="inline-flex rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
            data-testid="shop-stock-notify-submit"
          >
            {status === 'sending'
              ? t('shop.stockNotify.sending')
              : t('shop.stockNotify.submit')}
          </button>
        </div>
      </form>

      {message && (
        <p
          role={status === 'sent' || status === 'in_stock' ? 'status' : 'alert'}
          className={`mt-4 text-sm ${status === 'error' ? 'text-danger' : 'text-ink'}`}
          data-testid="shop-stock-notify-status"
        >
          {message}
        </p>
      )}
    </section>
  )
}

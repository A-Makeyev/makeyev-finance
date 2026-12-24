'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FaUndo } from 'react-icons/fa'
import { SITE } from '@/config/siteConfig'
import { Link } from '@/router'
import {
  MAX_CANCELLATION_NAME,
  MAX_CANCELLATION_REASON,
  MAX_CANCELLATION_REFERENCE,
} from './cancellation'

type FormStatus = 'idle' | 'submitting' | 'sent'

/** Maps an API error code to the localized message key. */
function errorKeyFor(status: number, code: string | null): string {
  if (status === 429 || code === 'rate_limited') return 'shop.cancellation.errors.rateLimited'
  if (code === 'already_refunded') return 'shop.cancellation.errors.alreadyRefunded'
  if (status === 404 || code === 'order_not_found') return 'shop.cancellation.errors.orderNotFound'
  if (status === 400 || code === 'invalid') return 'shop.cancellation.errors.invalid'
  return 'shop.cancellation.errors.unavailable'
}

/**
 * The dedicated online cancellation page content (section 14I(b) of the
 * Consumer Protection Law).
 *
 * The browser validates for convenience; the route validates again and is the
 * real boundary. On success the confirmation email goes to the order's stored
 * buyer address, not to any address typed here.
 */
export function ShopCancellation() {
  const { t, i18n } = useTranslation()
  const [status, setStatus] = useState<FormStatus>('idle')
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const [sentReference, setSentReference] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === 'submitting') return
    const data = new FormData(event.currentTarget)
    const referenceId = String(data.get('referenceId') ?? '').trim()
    setStatus('submitting')
    setErrorKey(null)
    try {
      const response = await fetch('/api/shop/cancellation', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: String(data.get('name') ?? ''),
          idNumber: String(data.get('idNumber') ?? ''),
          referenceId,
          reason: String(data.get('reason') ?? ''),
          locale: i18n.language.startsWith('en') ? 'en' : 'he',
          website: String(data.get('website') ?? ''),
        }),
      })
      let payload: { ok?: boolean; error?: unknown } = {}
      try {
        payload = await response.json()
      } catch {
        payload = {}
      }
      if (response.ok && payload.ok) {
        setSentReference(referenceId)
        setStatus('sent')
        return
      }
      const code = typeof payload.error === 'string' ? payload.error : null
      setErrorKey(errorKeyFor(response.status, code))
      setStatus('idle')
    } catch {
      setErrorKey('shop.cancellation.errors.unavailable')
      setStatus('idle')
    }
  }

  return (
    <div className="shop-page below-chrome shop-scope min-h-screen bg-surface-page pb-24">
      <div className="mx-auto w-full max-w-[860px] px-4 pt-10 sm:px-6 sm:pt-14">
        <h1
          className="text-2xl font-bold tracking-tight text-ink sm:text-3xl"
          data-testid="shop-cancellation-title"
        >
          {t('shop.cancellation.title')}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-muted">
          {t('shop.cancellation.intro')}
        </p>

        {status === 'sent' ? (
          <section
            role="status"
            className="mt-8 rounded-2xl border border-line-soft bg-surface-card p-6 sm:p-8"
            data-testid="shop-cancellation-success"
          >
            <span
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-soft-green/15 text-soft-green"
              aria-hidden
            >
              <FaUndo className="h-4 w-4" />
            </span>
            <h2 className="mt-4 text-xl font-bold text-ink">
              {t('shop.cancellation.successTitle')}
            </h2>
            <p
              className="mt-3 break-words text-base leading-relaxed text-ink-muted"
              data-testid="shop-cancellation-success-reference"
            >
              {t('shop.cancellation.successBody', { reference: sentReference })}
            </p>
            <p className="mt-2 text-base leading-relaxed text-ink-muted">
              {t('shop.cancellation.successNext')}
            </p>
            <Link
              to="/shop"
              className="mt-6 inline-flex items-center justify-center rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-surface-page transition-opacity duration-200 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
              data-testid="shop-cancellation-back"
            >
              {t('shop.cancellation.successBack')}
            </Link>
          </section>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mt-8 rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-8"
            data-testid="shop-cancellation-form"
          >
            <h2 className="text-lg font-semibold text-ink">
              {t('shop.cancellation.formTitle')}
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-ink" htmlFor="cancellation-name">
                {t('shop.cancellation.nameLabel')}
                <input
                  id="cancellation-name"
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={MAX_CANCELLATION_NAME}
                  autoComplete="name"
                  className="mt-1.5 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-base text-ink"
                  data-testid="shop-cancellation-name"
                />
              </label>
              <label className="block text-sm font-medium text-ink" htmlFor="cancellation-id">
                {t('shop.cancellation.idLabel')}
                <input
                  id="cancellation-id"
                  name="idNumber"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={40}
                  autoComplete="off"
                  aria-describedby="cancellation-id-hint"
                  className="mt-1.5 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-base text-ink"
                  data-testid="shop-cancellation-id"
                />
                <span
                  id="cancellation-id-hint"
                  className="mt-1 block text-xs font-normal text-ink-muted"
                >
                  {t('shop.cancellation.idHint')}
                </span>
              </label>
              <label
                className="block text-sm font-medium text-ink sm:col-span-2"
                htmlFor="cancellation-reference"
              >
                {t('shop.cancellation.referenceLabel')}
                <input
                  id="cancellation-reference"
                  name="referenceId"
                  type="text"
                  required
                  minLength={8}
                  maxLength={MAX_CANCELLATION_REFERENCE}
                  dir="ltr"
                  spellCheck={false}
                  autoCapitalize="off"
                  autoComplete="off"
                  aria-describedby="cancellation-reference-hint"
                  className="mt-1.5 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 font-mono text-base text-ink"
                  data-testid="shop-cancellation-reference"
                />
                <span
                  id="cancellation-reference-hint"
                  className="mt-1 block text-xs font-normal text-ink-muted"
                >
                  {t('shop.cancellation.referenceHint')}
                </span>
              </label>
              <label
                className="block text-sm font-medium text-ink sm:col-span-2"
                htmlFor="cancellation-reason"
              >
                {t('shop.cancellation.reasonLabel')}
                <textarea
                  id="cancellation-reason"
                  name="reason"
                  rows={3}
                  maxLength={MAX_CANCELLATION_REASON}
                  className="mt-1.5 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-base text-ink"
                  data-testid="shop-cancellation-reason"
                />
              </label>
            </div>

            {/* Honeypot: real visitors never see or fill this field. */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="sr-only"
            />

            {errorKey && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm font-medium text-danger"
                data-testid="shop-cancellation-error"
              >
                {t(errorKey)}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={status === 'submitting'}
                className="inline-flex items-center justify-center rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-surface-page transition-opacity duration-200 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page disabled:cursor-wait disabled:opacity-70"
                data-testid="shop-cancellation-submit"
              >
                {status === 'submitting'
                  ? t('shop.cancellation.submitting')
                  : t('shop.cancellation.submit')}
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              {t('shop.cancellation.note')}
            </p>
          </form>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <section className="rounded-2xl border border-line-soft bg-surface-card p-5">
            <h2 className="text-base font-semibold text-ink">
              {t('shop.cancellation.channelsTitle')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {t('shop.cancellation.channelsIntro')}
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-ink">
              <li>{t('shop.cancellation.channelEmail', { email: SITE.emailMain })}</li>
              <li>{t('shop.cancellation.channelPhone', { phone: SITE.phoneDisplay })}</li>
              <li>{t('shop.cancellation.channelMail', { address: SITE.address })}</li>
            </ul>
          </section>
          <section className="rounded-2xl border border-line-soft bg-surface-card p-5">
            <h2 className="text-base font-semibold text-ink">
              {t('shop.cancellation.detailsTitle')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {t('shop.cancellation.detailsBody')}
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}

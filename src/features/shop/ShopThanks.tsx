'use client'

import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { FaCheck, FaEnvelope, FaExclamationTriangle, FaTruck } from 'react-icons/fa'
import { Link } from '@/router'
import { clearCart } from './cartStore'
import { ShopHeader } from './ShopHeader'

interface ShopThanksProps {
  paid: boolean
  unitPrice: number | null
  shipping: number | null
  paypalReady: boolean
}

/** The return page's only job: confirm or deny, with no order data in the URL. */
export function ShopThanks({ paid, unitPrice, shipping, paypalReady }: ShopThanksProps) {
  const { t } = useTranslation()

  // A confirmed payment empties the bag. It is cleared here, on the paid
  // return, rather than when the PayPal link is created: a cancelled or failed
  // payment leaves the buyer's items where they were.
  useEffect(() => {
    if (paid) clearCart()
  }, [paid])

  return (
    <main className="below-chrome min-h-screen bg-surface-page pb-24">
      <ShopHeader unitPrice={unitPrice} shipping={shipping} paypalReady={paypalReady} />

      <div className="mx-auto w-full max-w-[640px] px-4 pt-10 sm:px-6">
        <div
          className="rounded-2xl border border-line-soft bg-surface-card p-6 sm:p-8"
          data-testid="shop-thank-you"
          data-status={paid ? 'paid' : 'failed'}
        >
          <span
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full ${
              paid ? 'bg-soft-green/15 text-soft-green' : 'bg-danger/10 text-danger'
            }`}
            aria-hidden
          >
            {paid ? <FaCheck className="h-5 w-5" /> : <FaExclamationTriangle className="h-5 w-5" />}
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {paid ? t('shop.thankYou.title') : t('shop.thankYou.failedTitle')}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            {paid ? t('shop.thankYou.paidBody') : t('shop.thankYou.failedBody')}
          </p>

          {paid && (
            <div className="mt-6 border-t border-line-soft pt-5">
              <h2 className="text-sm font-semibold text-ink">
                {t('shop.thankYou.steps.title')}
              </h2>
              <ol className="mt-3 space-y-3 text-sm text-ink-muted">
                <li className="flex items-start gap-3">
                  <span
                    className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-soft-green/15 text-soft-green"
                    aria-hidden
                  >
                    <FaCheck className="h-3 w-3" />
                  </span>
                  <span>{t('shop.thankYou.steps.payment')}</span>
                </li>
                <li className="flex items-start gap-3">
                  <span
                    className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-soft text-ink-muted"
                    aria-hidden
                  >
                    <FaEnvelope className="h-3 w-3" />
                  </span>
                  <span>{t('shop.thankYou.steps.receipt')}</span>
                </li>
                <li className="flex items-start gap-3">
                  <span
                    className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-soft text-ink-muted"
                    aria-hidden
                  >
                    <FaTruck className="h-3 w-3" />
                  </span>
                  <span>{t('shop.thankYou.steps.shipping')}</span>
                </li>
              </ol>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/shop"
              className="inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90"
              data-testid="shop-thanks-back"
            >
              {t('shop.thankYou.back')}
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}

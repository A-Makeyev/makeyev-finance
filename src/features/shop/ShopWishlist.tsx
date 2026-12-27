'use client'

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FaArrowLeft, FaArrowRight, FaRegHeart } from 'react-icons/fa'
import { AppModal } from '@/components/ui/AppModal'
import { Link, useSearchParams } from '@/router'
import { useShopHydrated, useShopState } from './cartStore'
import { FadeList } from '@/components/ui/Fade'
import { ProductCard } from './ProductCard'
import { ShopPriceAlert } from './ShopPriceAlert'
import { ShopMarketing } from './ShopMarketing'
import {
  forgetPriceAlertStatus,
  hasSeenPriceAlertPrompt,
  rememberPriceAlertPromptShown,
  rememberPriceAlertStatus,
} from './priceAlertMemory'
import { useShopDesigns } from './ShopCatalogContext'

interface ShopWishlistProps {
  unitPrice: number | null
  stockNotifyReady: boolean
}

const NOTICE_KEYS = {
  confirmed: 'shop.stockNotify.confirmed',
  unsubscribed: 'shop.stockNotify.unsubscribed',
  price_unsubscribed: 'shop.priceAlert.unsubscribed',
  marketing_confirmed: 'shop.marketing.confirmed',
  marketing_unsubscribed: 'shop.marketing.unsubscribed',
  marketing_invalid: 'shop.marketing.invalid',
  invalid: 'shop.stockNotify.invalid',
} as const

const NOTICE_VALUES = new Set(Object.keys(NOTICE_KEYS))

/** Saved designs for this browser, in catalogue order. */
export function ShopWishlist({
  unitPrice,
  stockNotifyReady,
}: ShopWishlistProps) {
  const { t, i18n } = useTranslation()
  const BackIcon = i18n.dir() === 'rtl' ? FaArrowRight : FaArrowLeft
  const designs = useShopDesigns()
  const [params] = useSearchParams()
  const state = useShopState()
  const hydrated = useShopHydrated()
  const saved = designs.filter((design) => state.wishlist.includes(design.slug))
  const notify = params.get('notify')
  const noticeKey =
    notify && NOTICE_VALUES.has(notify) ? NOTICE_KEYS[notify as keyof typeof NOTICE_KEYS] : null
  const [alertOpen, setAlertOpen] = useState(false)
  const [alertShown, setAlertShown] = useState(false)

  // The confirmation and unsubscribe links land here; remember the result for
  // the cart page's price-alert card in this browser.
  useEffect(() => {
    if (notify === 'price_confirmed') rememberPriceAlertStatus('active')
    else if (notify === 'price_unsubscribed') forgetPriceAlertStatus()
  }, [notify])

  // Offer the price alert once per browser, and only to a buyer who has
  // actually saved something. The modal is dismissed normally and does not
  // reopen on later visits.
  useEffect(() => {
    if (!hydrated || alertShown || saved.length === 0) return
    setAlertShown(true)
    if (hasSeenPriceAlertPrompt()) return
    rememberPriceAlertPromptShown()
    setAlertOpen(true)
  }, [alertShown, hydrated, saved.length])

  return (
    <div className="shop-page below-chrome shop-scope min-h-screen bg-surface-page pb-24">
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        <div className="mt-8">
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface-card px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
            data-testid="shop-back"
          >
            <BackIcon className="h-3 w-3" aria-hidden />
            {t('shop.backToShop')}
          </Link>
        </div>
        <div className="mt-3">
          <h1 className="text-3xl font-bold tracking-tight text-ink" data-testid="shop-wishlist-title">
            {t('shop.wishlistTitle')}
          </h1>
        </div>

        {noticeKey && (
          <p
            role="status"
            className="mt-6 rounded-xl border border-line-soft bg-surface-card px-4 py-3 text-sm text-ink"
            data-testid="shop-wishlist-notice"
          >
            {t(noticeKey)}
          </p>
        )}

        {!hydrated ? (
          <div
            className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:gap-x-6"
            aria-hidden="true"
            data-testid="shop-wishlist-skeleton"
          >
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div key={item}>
                <div className="shop-skeleton aspect-[4/5] w-full rounded-2xl" />
                <span className="shop-skeleton mt-3 block h-5 w-2/3 rounded-full" />
                <span className="shop-skeleton mt-2 block h-4 w-1/3 rounded-full" />
              </div>
            ))}
          </div>
        ) : saved.length === 0 ? (
                    <div
            className="mx-auto mt-8 max-w-xl px-2 text-center"
            data-testid="shop-wishlist-empty"
          >
            <FaRegHeart className="mx-auto h-6 w-6 text-ink-muted" aria-hidden />
            <p className="mt-4 text-lg font-semibold text-ink">{t('shop.wishlistEmpty')}</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
              {t('shop.wishlistEmptyHint')}
            </p>
            <Link
              to="/shop"
              className="mt-5 inline-flex rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90"
            >
              {t('shop.wishlistEmptyCta')}
            </Link>
          </div>
        ) : (
          <>
            <FadeList
              items={saved}
              keyOf={(design) => design.slug}
              className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:gap-x-6"
              render={(design) => <ProductCard design={design} unitPrice={unitPrice} />}
            />
          </>
        )}

      </div>

      <AppModal
        open={alertOpen}
        onOpenChange={setAlertOpen}
        testId="shop-wishlist-price-alert-modal"
        dir={i18n.dir()}
        contentClassName="max-w-[520px] p-5"
      >
        <ShopPriceAlert
          ready={stockNotifyReady}
          embedded
          initialStatus={
            notify === 'price_confirmed'
              ? 'active'
              : notify === 'price_unsubscribed'
                ? 'unsubscribed'
                : null
          }
        />
        <ShopMarketing ready={stockNotifyReady} />
      </AppModal>
    </div>
  )
}

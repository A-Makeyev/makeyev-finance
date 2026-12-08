'use client'

import { useTranslation } from 'react-i18next'
import { FaArrowLeft, FaArrowRight, FaRegHeart } from 'react-icons/fa'
import { Link, useSearchParams } from '@/router'
import { type ShopSize } from './product'
import { useShopState } from './cartStore'
import { ProductCard } from './ProductCard'
import { ShopStockNotify } from './ShopStockNotify'
import { useShopDesigns } from './ShopCatalogContext'

interface ShopWishlistProps {
  unitPrice: number | null
  stock: Record<ShopSize, number> | null
  stockNotifyReady: boolean
}

const NOTICE_KEYS = {
  confirmed: 'shop.stockNotify.confirmed',
  unsubscribed: 'shop.stockNotify.unsubscribed',
  invalid: 'shop.stockNotify.invalid',
} as const

/** Saved designs for this browser, in catalogue order. */
export function ShopWishlist({
  unitPrice,
  stock,
  stockNotifyReady,
}: ShopWishlistProps) {
  const { t, i18n } = useTranslation()
  const BackIcon = i18n.dir() === 'rtl' ? FaArrowRight : FaArrowLeft
  const designs = useShopDesigns()
  const [params] = useSearchParams()
  const state = useShopState()
  const saved = designs.filter((design) => state.wishlist.includes(design.slug))
  const notify = params.get('notify')
  const noticeKey =
    notify === 'confirmed' || notify === 'unsubscribed' || notify === 'invalid'
      ? NOTICE_KEYS[notify]
      : null

  return (
    <main className="shop-page below-chrome shop-scope min-h-screen bg-surface-page pb-24">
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
          {saved.length > 0 && (
            <p className="mt-1 text-xs font-medium text-ink-muted">
              {t('shop.designCount', { count: saved.length })}
            </p>
          )}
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

        {saved.length === 0 ? (
          <div
            className="mx-auto mt-6 max-w-xl rounded-2xl border border-line-soft bg-surface-card px-6 py-12 text-center"
            data-testid="shop-wishlist-empty"
          >
            <span
              className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-surface-soft text-ink-muted"
              aria-hidden
            >
              <FaRegHeart className="h-6 w-6" />
            </span>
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
            <ul className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:gap-x-6">
              {saved.map((design) => (
                <li key={design.slug}>
                  <ProductCard design={design} unitPrice={unitPrice} />
                </li>
              ))}
            </ul>
            <ShopStockNotify saved={saved} stock={stock} ready={stockNotifyReady} />
          </>
        )}
      </div>
    </main>
  )
}

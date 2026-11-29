'use client'

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FaHeart, FaRegHeart, FaShoppingCart } from 'react-icons/fa'
import { Link, usePathname } from '@/router'
import { CartDrawer } from './CartDrawer'
import { cartUnits, useShopState } from './cartStore'

interface ShopHeaderProps {
  unitPrice: number | null
  shipping: number | null
  paypalReady: boolean
}

/**
 * The shop's own slim header. It sits inside the site chrome rather than
 * replacing it, so the main navigation, language switch and theme toggle stay
 * where they are on every other page.
 */
export function ShopHeader({ unitPrice, shipping, paypalReady }: ShopHeaderProps) {
  const { t } = useTranslation()
  const pathname = usePathname()
  const state = useShopState()
  const [bagOpen, setBagOpen] = useState(false)
  const units = cartUnits(state.cart)

  useEffect(() => {
    function onOpen() {
      setBagOpen(true)
    }
    window.addEventListener('shop:open-bag', onOpen)
    return () => window.removeEventListener('shop:open-bag', onOpen)
  }, [])

  const linkClass = (active: boolean) =>
    active
      ? 'text-ink font-semibold'
      : 'text-ink-muted hover:text-ink transition-colors'

  return (
    <>
      <div className="border-b border-line-soft bg-surface-page">
        <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-3 px-4 py-4 sm:gap-6 sm:px-6">
          <Link to="/shop" className="flex shrink-0 items-baseline gap-2.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink-muted">
              Makeyev
            </span>
            <span className="text-base font-bold tracking-tight text-ink">
              {t('shop.heading')}
            </span>
          </Link>

          <nav className="max-sm:hidden flex items-center text-sm" aria-label={t('shop.heading')}>
            <Link to="/shop" className={linkClass(pathname === '/shop')}>
              {t('shop.nav.all')}
            </Link>
          </nav>

          {/* Wishlist and cart sit together at the row's end, as one pair of
              icon controls with counts. The labels stay available to screen
              readers; the cart's word is visible from `sm` up. */}
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/shop/wishlist"
              className={`relative inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page ${
                pathname === '/shop/wishlist'
                  ? 'border-ink bg-ink text-surface-card'
                  : 'border-line-strong bg-surface-card text-ink hover:bg-surface-soft'
              }`}
              aria-label={t('shop.nav.wishlist')}
              data-testid="shop-wishlist-link"
            >
              {state.wishlist.length > 0 ? (
                <FaHeart className="h-4 w-4" aria-hidden />
              ) : (
                <FaRegHeart className="h-4 w-4" aria-hidden />
              )}
              {state.wishlist.length > 0 && (
                <span
                  className="absolute -end-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-ink px-1.5 py-0.5 text-[10px] font-bold text-surface-card ring-2 ring-surface-page"
                  aria-live="polite"
                  data-testid="shop-wishlist-count"
                >
                  {state.wishlist.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="relative inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-line-strong bg-surface-card px-3 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page sm:px-4"
              data-testid="shop-bag-button"
              aria-label={t('shop.nav.bag')}
            >
              <FaShoppingCart className="h-4 w-4" aria-hidden />
              <span className="max-sm:hidden">{t('shop.nav.bag')}</span>
              {units > 0 && (
                <span
                  className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-ink px-1.5 py-0.5 text-[11px] font-bold text-surface-card"
                  aria-live="polite"
                  data-testid="shop-bag-count"
                >
                  {units}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      <CartDrawer
        open={bagOpen}
        onOpenChange={setBagOpen}
        unitPrice={unitPrice}
        shipping={shipping}
        paypalReady={paypalReady}
      />
    </>
  )
}

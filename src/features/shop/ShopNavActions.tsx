'use client'

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FiHeart, FiShoppingCart } from 'react-icons/fi'
import { Link, usePathname } from '@/router'
import { authClient } from '@/lib/auth-client'
import { CartDrawer } from './CartDrawer'
import { cartUnits, setWishlist, useShopState } from './cartStore'
import { useShopPricing } from './pricingStore'
import { fetchWishlist, mergeWishlistToServer } from './wishlistApi'

/**
 * The shop's wishlist and bag controls, mounted in the site navbar beside the
 * account control on every page, the same way the wishlist already was. The bag
 * drawer stays mounted here so the existing `shop:open-bag` window event from an
 * add-to-bag still opens it now that the old shop header is gone.
 *
 * Colours come from the theme roles. On shop pages, and on every page once the
 * bar is scrolled, the roles are the bar's own surface and stay readable in
 * both themes. The transparent top slab keeps its light glyphs via globals.css.
 */
export function ShopNavActions() {
  const { t } = useTranslation()
  const pathname = usePathname()
  const state = useShopState()
  const { unitPrice, shipping, shippingRates, paypalReady } = useShopPricing()
  const [bagOpen, setBagOpen] = useState(false)
  // Off the shop routes the pricing store is empty on a hard load, so the
  // drawer would show an unpriced bag. The cart there is a link to the bag
  // page, which is a shop page and has everything it needs.
  const isShopRoute = pathname === '/shop' || pathname.startsWith('/shop/')
  const units = cartUnits(state.cart)
  const saved = state.wishlist.length
  const { data: session } = authClient.useSession()

  useEffect(() => {
    function onOpen() {
      setBagOpen(true)
    }
    window.addEventListener('shop:open-bag', onOpen)
    return () => window.removeEventListener('shop:open-bag', onOpen)
  }, [])

  // Merge the browser wishlist into the account once, and pull the account's
  // list back into the browser, so a returning buyer sees their saved designs.
  useEffect(() => {
    if (!session?.user) return
    let cancelled = false
    ;(async () => {
      try {
        const local = state.wishlist
        await mergeWishlistToServer(local)
        const server = await fetchWishlist()
        if (cancelled) return
        const merged = Array.from(new Set([...local, ...server]))
        setWishlist(merged)
      } catch {
        // Best effort; localStorage keeps working.
      }
      // Claim guest orders placed with this email before sign-up. Idempotent.
      try {
        await fetch('/api/shop/orders/claim', { method: 'POST' })
      } catch {
        // Best effort.
      }
    })()
    return () => {
      cancelled = true
    }
    // Re-run only when the session identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id])

  return (
    <>
      <li className="flex items-center gap-0">
        <Link
          to="/shop/wishlist"
          className="nav-shop-action"
          aria-label={t('shop.nav.wishlist')}
          data-testid="shop-wishlist-link"
          aria-current={pathname === '/shop/wishlist' ? 'page' : undefined}
        >
          <FiHeart className="h-5 w-5" aria-hidden />
          {saved > 0 && (
            <span
              className="absolute -end-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-soft-red px-1.5 py-0.5 text-[10px] font-bold text-soft-white"
              aria-live="polite"
              data-testid="shop-wishlist-count"
            >
              {saved}
            </span>
          )}
        </Link>

        {isShopRoute ? (
          <button
            type="button"
            onClick={() => setBagOpen(true)}
            className="nav-shop-action"
            data-testid="shop-bag-button"
            aria-label={t('shop.nav.bag')}
          >
            <FiShoppingCart className="h-5 w-5" aria-hidden />
            {units > 0 && (
              <span
                className="absolute -end-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-soft-red px-1.5 py-0.5 text-[10px] font-bold text-soft-white"
                aria-live="polite"
                data-testid="shop-bag-count"
              >
                {units}
              </span>
            )}
          </button>
        ) : (
          <Link
            to="/shop/bag"
            className="nav-shop-action"
            data-testid="shop-bag-link"
            aria-label={t('shop.nav.bag')}
            aria-current={pathname === '/shop/bag' ? 'page' : undefined}
          >
            <FiShoppingCart className="h-5 w-5" aria-hidden />
            {units > 0 && (
              <span
                className="absolute -end-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-soft-red px-1.5 py-0.5 text-[10px] font-bold text-soft-white"
                aria-live="polite"
                data-testid="shop-bag-count"
              >
                {units}
              </span>
            )}
          </Link>
        )}
      </li>

      <CartDrawer
        open={bagOpen}
        onOpenChange={setBagOpen}
        unitPrice={unitPrice}
        shipping={shipping}
        shippingRates={shippingRates}
        paypalReady={paypalReady}
      />
    </>
  )
}

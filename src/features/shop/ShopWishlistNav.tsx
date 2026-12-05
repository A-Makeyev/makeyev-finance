'use client'

import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { FiHeart } from 'react-icons/fi'
import { Link } from '@/router'
import { authClient } from '@/lib/auth-client'
import { setWishlist, useShopState } from './cartStore'
import { fetchWishlist, mergeWishlistToServer } from './wishlistApi'

/** Wishlist heart for the navbar on non-shop routes. */
export function ShopWishlistNav() {
  const { t } = useTranslation()
  const state = useShopState()
  const saved = state.wishlist.length
  const { data: session } = authClient.useSession()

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
      try {
        await fetch('/api/shop/orders/claim', { method: 'POST' })
      } catch {
        // Best effort.
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id])

  return (
    <li>
      <Link
        to="/shop/wishlist"
        className="nav-shop-action"
        aria-label={t('shop.nav.wishlist')}
        data-testid="shop-wishlist-link"
      >
        <FiHeart className="h-5 w-5" aria-hidden />
        {saved > 0 && (
          <span
            className="absolute -end-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-soft-red px-1.5 py-0.5 text-[10px] font-bold text-soft-white ring-2 ring-surface-page"
            data-testid="shop-wishlist-count"
          >
            {saved}
          </span>
        )}
      </Link>
    </li>
  )
}

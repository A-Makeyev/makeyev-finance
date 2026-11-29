'use client'

import { useTranslation } from 'react-i18next'
import { FaArrowLeft, FaArrowRight, FaHeart, FaRegHeart } from 'react-icons/fa'
import { Link } from '@/router'
import { formatCurrency } from '@/lib/format'
import {
  SHOP_COLOUR_SWATCH,
  SHOP_IMAGE_HEIGHT,
  SHOP_IMAGE_WIDTH,
  type ShopDesign,
} from './product'
import { toggleWishlist, useShopState } from './cartStore'

/**
 * One card in the grid. A stretched link makes the whole card a single
 * navigation target; the wishlist control sits above it so the card stays one
 * link plus one button, both keyboard reachable.
 *
 * The second gallery slide fades in on hover, which shows the back print
 * without opening the product. It is decorative, so it is hidden from
 * assistive tech and skipped for reduced-motion users.
 */
export function ProductCard({
  design,
  unitPrice,
}: {
  design: ShopDesign
  unitPrice: number | null
}) {
  const { t, i18n } = useTranslation()
  const state = useShopState()
  const saved = state.wishlist.includes(design.slug)
  const rtl = i18n.dir() === 'rtl'
  const Arrow = rtl ? FaArrowLeft : FaArrowRight

  return (
    <article
      className="group relative flex h-full flex-col"
      data-testid="shop-card"
      data-product={design.slug}
    >
      <div className="relative overflow-hidden rounded-2xl border border-line-soft bg-product">
        <img
          src={design.gallery[0]}
          alt={design.name}
          width={SHOP_IMAGE_WIDTH}
          height={SHOP_IMAGE_HEIGHT}
          loading="lazy"
          className="aspect-[4/5] w-full object-contain transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        <img
          src={design.gallery[1]}
          alt=""
          aria-hidden
          width={SHOP_IMAGE_WIDTH}
          height={SHOP_IMAGE_HEIGHT}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-contain opacity-0 transition-opacity duration-500 group-hover:opacity-100 motion-reduce:transition-none motion-reduce:group-hover:opacity-0"
        />

        {design.badge && (
          <span className="absolute start-3 top-3 rounded-full bg-soft-black/90 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur">
            {t(`shop.badges.${design.badge}`)}
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(design.slug)}
          aria-pressed={saved}
          aria-label={saved ? t('shop.wishlistRemove') : t('shop.wishlistAdd')}
          className="absolute end-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-soft-black shadow-sm backdrop-blur transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-product"
          data-testid="shop-wishlist-toggle"
          data-saved={saved ? 'true' : 'false'}
        >
          {saved ? (
            <FaHeart className="h-4 w-4 text-soft-red" aria-hidden />
          ) : (
            <FaRegHeart className="h-4 w-4" aria-hidden />
          )}
        </button>
      </div>

      <div className="mt-3 flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold leading-snug text-ink">{design.name}</h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15"
                  style={{ backgroundColor: SHOP_COLOUR_SWATCH[design.colour] }}
                />
                {t(`shop.colours.${design.colour}`)}
              </span>
              <span aria-hidden>·</span>
              <span>{t(`shop.themes.${design.theme}`)}</span>
            </p>
          </div>
          <p className="shrink-0 text-sm font-semibold text-ink" data-testid="shop-card-price">
            {unitPrice === null ? t('shop.priceUnavailable') : formatCurrency(unitPrice)}
          </p>
        </div>
        <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
          {t('shop.viewProduct')}
          <Arrow
            className={`h-2.5 w-2.5 transition-transform motion-reduce:transition-none ${
              rtl ? 'group-hover:-translate-x-0.5' : 'group-hover:translate-x-0.5'
            }`}
            aria-hidden
          />
        </span>
      </div>

      <Link
        to={`/shop/products/${design.slug}`}
        className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
        aria-label={t('shop.viewProductNamed', { design: design.name })}
        data-testid="shop-view-product"
      />
    </article>
  )
}

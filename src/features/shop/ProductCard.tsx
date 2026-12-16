'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useTranslation } from 'react-i18next'
import { FaArrowLeft, FaArrowRight, FaHeart, FaRegHeart } from 'react-icons/fa'
import { Link } from '@/router'
import { formatCurrency } from '@/lib/format'
import {
  LOW_STOCK_THRESHOLD,
  SHOP_COLOUR_SWATCH,
  SHOP_IMAGE_HEIGHT,
  SHOP_IMAGE_WIDTH,
  SHOP_SIZES,
  shopThemeName,
  type ShopDesign,
  type ShopSize,
} from './product'
import { authClient } from '@/lib/auth-client'
import { toggleWishlist, useShopState } from './cartStore'
import { persistWishlistToggle } from './wishlistApi'
import { ShopStars } from './ShopReviews'

/**
 * One card in the grid. A stretched link makes the whole card a single
 * navigation target; the wishlist control sits above it so the card stays one
 * link plus one button, both keyboard reachable.
 *
 * The back slide is the card image, because it carries the large print. The
 * front slide fades in on hover without opening the product. Its file is not
 * requested until the pointer or keyboard actually shows intent, and only
 * where hover is supported, so a touch device does not download a second image
 * per card. It is decorative, so it is hidden from assistive tech and skipped
 * for reduced-motion users.
 */
/** Two columns on phones, three from the tablet tier up. */
const CARD_SIZES = '(max-width: 639px) 50vw, 33vw'

export function ProductCard({
  design,
  unitPrice,
  stock = null,
  align = 'start',
}: {
  design: ShopDesign
  unitPrice: number | null
  stock?: Record<ShopSize, number> | null
  /** `center` centres the text under the photo, for the compact strips. */
  align?: 'start' | 'center'
}) {
  const { t, i18n } = useTranslation()
  const state = useShopState()
  const { data: session } = authClient.useSession()
  const [showFront, setShowFront] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)
  const [frontLoaded, setFrontLoaded] = useState(false)
  const saved = state.wishlist.includes(design.slug)
  const rtl = i18n.dir() === 'rtl'
  const Arrow = rtl ? FaArrowLeft : FaArrowRight
  const frontImage = design.gallery[1]
  const totalStock = stock === null ? null : SHOP_SIZES.reduce((sum, size) => sum + stock[size], 0)
  // The catalogue resolves each product's own price; the prop is the env
  // fallback for a database outage, when designs carry no price fields.
  const price = design.unitPrice ?? unitPrice
  const compareAtPrice = design.compareAtPrice ?? null
  const percentOff = design.percentOff ?? null
  const salesCount = design.salesCount ?? 0
  const recentSalesCount = design.recentSalesCount ?? 0
  const shownSales = recentSalesCount >= 2 ? recentSalesCount : salesCount

  /** Fetch the front image only for a device that can hover and a real intent. */
  function revealFront() {
    if (showFront || !frontImage || typeof window === 'undefined') return
    if (!window.matchMedia('(hover: hover)').matches) return
    setShowFront(true)
  }

  return (
    <article
      className="group relative flex h-full flex-col"
      data-testid="shop-card"
      data-product={design.slug}
      onPointerEnter={revealFront}
      onFocus={revealFront}
    >
      <div className="shop-tile-surface shop-photo-tile relative aspect-[4/5] overflow-hidden rounded-2xl">
        {/* Every source photo is a square canvas with the shirt trimmed and
            centred. Fixing the rendered HEIGHT makes all shirts read at the
            same size regardless of how much transparent padding a canvas has. */}
        <Image
          src={design.gallery[0]}
          alt={design.name}
          width={SHOP_IMAGE_WIDTH}
          height={SHOP_IMAGE_HEIGHT}
          sizes={CARD_SIZES}
          loading="lazy"
          onLoad={() => setImageLoaded(true)}
          className={`absolute left-1/2 top-1/2 h-[84%] w-auto max-w-none -translate-x-1/2 -translate-y-1/2 object-contain transition duration-500 ease-out group-hover:scale-[1.015] group-hover:opacity-0 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
            imageLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <span
          aria-hidden
          data-loaded={imageLoaded ? 'true' : undefined}
          className={`shop-skeleton shop-card-skeleton pointer-events-none absolute inset-0 transition-opacity duration-200 motion-reduce:transition-none ${
            imageLoaded ? 'opacity-0' : 'opacity-100'
          }`}
          data-testid="shop-card-skeleton"
        />
        {showFront && frontImage && (
          <Image
            src={frontImage}
            alt=""
            aria-hidden
            width={SHOP_IMAGE_WIDTH}
            height={SHOP_IMAGE_HEIGHT}
            sizes={CARD_SIZES}
            loading="lazy"
            onLoad={() => setFrontLoaded(true)}
            data-testid="shop-card-front-image"
            className={`absolute left-1/2 top-1/2 h-[84%] w-auto max-w-none -translate-x-1/2 -translate-y-1/2 object-contain opacity-0 transition duration-500 ease-out group-hover:scale-[1.015] motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
              frontLoaded ? 'group-hover:opacity-100' : ''
            }`}
          />
        )}

        {/* Badge and wishlist share one flex line at the top of the photo, so
            the accent pill centres against the roundel whatever its size. */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-center gap-2">
          {design.badge && (
            <span
              className={`inline-flex items-center justify-center rounded-full bg-[var(--shop-accent)] px-3 py-1 text-[11px] font-bold leading-none text-[var(--shop-page)] backdrop-blur ${
                rtl ? 'rotate-[18deg]' : '-rotate-[18deg]'
              }`}
            >
              {t(`shop.badges.${design.badge}`)}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              const next = !saved
              toggleWishlist(design.slug)
              if (session?.user) void persistWishlistToggle(design.slug, next)
            }}
            aria-pressed={saved}
            aria-label={saved ? t('shop.wishlistRemove') : t('shop.wishlistAdd')}
            className="pointer-events-auto ms-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-soft/90 text-ink shadow-sm backdrop-blur transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-product"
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
      </div>

      {/* The details sit under the photo on its centre line: name, meta row,
          rating and price all read as one centred block. */}
      <div className={`mt-3 flex flex-1 flex-col px-1 ${align === 'center' ? 'items-center text-center' : 'items-start text-start'}`}>
        <h3 className="min-h-[2.75em] text-lg font-semibold leading-snug text-ink sm:min-h-0">
          {design.name}
        </h3>
        {totalStock !== null && totalStock <= LOW_STOCK_THRESHOLD && (
          <p className="mt-1 text-sm font-semibold text-danger" data-testid="shop-card-stock">
            {totalStock === 0
              ? t('shop.soldOut')
              : totalStock === 1
                ? t('shop.lowStockCountOne')
                : t('shop.lowStockCount', { amount: totalStock })}
          </p>
        )}
        <p className="mt-1 flex min-h-[52px] flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-base text-ink-muted sm:min-h-0">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-[var(--shop-swatch-ring)]"
              style={{
                backgroundColor:
                  design.colourHex ?? SHOP_COLOUR_SWATCH[design.colour],
              }}
            />
            {t(`shop.colours.${design.colour}`)}
          </span>
          <span aria-hidden>·</span>
          <span>{t(`shop.themes.${design.theme}`, { defaultValue: shopThemeName(design.theme) })}</span>
        </p>
        <p
          className="mt-1.5 flex items-center justify-center gap-1.5 text-sm text-ink"
          data-testid="shop-card-rating"
          data-empty={!design.rating || design.rating.count === 0 ? 'true' : undefined}
        >
          <ShopStars value={design.rating?.average ?? 0} className="h-3 w-3" />
          {design.rating && design.rating.count > 0 ? (
            <>
              <span className="font-semibold">
                {new Intl.NumberFormat(i18n.language, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                }).format(design.rating.average)}
              </span>
              <span className="text-ink-muted mb-0.5">
                ({new Intl.NumberFormat(i18n.language).format(design.rating.count)})
              </span>
              <span className="sr-only">
                {t('shop.reviews.ratingValue', {
                  rating: new Intl.NumberFormat(i18n.language, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  }).format(design.rating.average),
                })}
              </span>
            </>
          ) : (
            <span className="text-xs text-ink-muted">{t('shop.noReviewsYet')}</span>
          )}
        </p>

        {shownSales > 0 && (
          <p
            className="mt-1 text-xs font-medium text-ink-muted"
            data-testid="shop-card-sales"
          >
            {recentSalesCount >= 2
              ? t('shop.recentSales', { count: recentSalesCount })
              : t('shop.totalSales', { count: salesCount })}
          </p>
        )}

        {compareAtPrice !== null ? (
          // Sale and original price share one line: a third line for the
          // discount would push the "view product" link lower than on a
          // card without a sale.
          <p
            className="mt-1 flex flex-nowrap items-center justify-center gap-x-1.5 text-lg font-semibold text-[var(--shop-sale)]"
            data-testid="shop-card-price"
          >
            <span className="sr-only">{t('shop.priceNow')} </span>
            <span>{formatCurrency(price ?? compareAtPrice)}</span>
            <span
              className="text-sm font-normal text-ink-muted line-through mt-1"
              data-testid="shop-card-compare-price"
            >
              <span className="sr-only">{t('shop.priceWas')}</span>
              {formatCurrency(compareAtPrice)}
            </span>
            {percentOff !== null && (
              <span
                className="inline-flex shrink-0 items-center rounded-full bg-[var(--shop-sale)] px-1.5 py-0.5 mt-0.5 text-[11px] font-bold leading-none text-[var(--shop-page)]"
                data-testid="shop-card-percent-off"
              >
                {t('shop.percentOff', { percent: percentOff })}
              </span>
            )}
          </p>
        ) : (
          <p className="mt-1 text-lg font-semibold text-ink" data-testid="shop-card-price">
            {price === null ? t('shop.priceUnavailable') : formatCurrency(price)}
          </p>
        )}
        <span className="mt-1 inline-flex items-center gap-1.5 text-base font-semibold text-ink">
          {t('shop.viewProduct')}
          <Arrow className="h-2.5 w-2.5 mt-1" aria-hidden />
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

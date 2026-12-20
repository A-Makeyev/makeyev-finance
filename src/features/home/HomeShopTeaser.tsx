'use client'

import Image from 'next/image'
import { useTranslation } from 'react-i18next'
import { Link } from '@/router'
import { formatCurrency } from '@/lib/format'
import {
  SHOP_COLOUR_SWATCH,
  SHOP_IMAGE_HEIGHT,
  SHOP_IMAGE_WIDTH,
  type ShopDesign,
} from '@/features/shop/product'

/** Two columns on phones, four across from the large tier up. */
const TEASER_SIZES = '(max-width: 639px) 50vw, 25vw'

/**
 * The real catalogue designs shown on the home page. Deliberately lighter
 * than the full `ProductCard` (a single Link, no wishlist/auth state) so the
 * home page stays fast while still showcasing actual shirts and prices.
 * Wrapped in `.shop-scope` so the transparent shirt photos get the same
 * light tile well and storefront palette as the shop itself.
 */
export function HomeShopTeaser({
  designs,
  unitPrice,
}: {
  designs: readonly ShopDesign[]
  unitPrice: number | null
}) {
  const { t } = useTranslation()
  if (designs.length === 0) return null

  return (
    <div className="shop-scope mt-8">
      <p className="m-0 mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
        {t('home.shopTeaserLabel')}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {designs.map((design) => {
          const price = design.unitPrice ?? unitPrice
          const compareAtPrice = design.compareAtPrice ?? null
          const percentOff = design.percentOff ?? null
          const hasSale = compareAtPrice !== null && percentOff !== null

          return (
            <Link
              key={design.slug}
              to={`/shop/products/${design.slug}`}
              className="group relative flex h-full flex-col rounded-2xl border border-line-soft bg-surface-card p-2.5 text-start shadow-[0_10px_30px_-22px_rgba(15,23,42,0.55)] transition-colors duration-200 hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card"
              data-testid={`home-shop-product-${design.slug}`}
            >
              <div className="shop-tile-surface shop-photo-tile relative aspect-[4/5] overflow-hidden rounded-xl">
                {design.badge && (
                  <span className="absolute start-2 top-2 z-10 inline-flex items-center whitespace-nowrap rounded-full bg-[var(--shop-accent)] px-2 py-0.5 text-[10px] font-bold leading-tight text-[var(--shop-page)]">
                    {t(`shop.badges.${design.badge}`)}
                  </span>
                )}
                {hasSale && (
                  <span className="absolute end-2 top-2 z-10 inline-flex items-center whitespace-nowrap rounded-full bg-[var(--shop-sale-fill)] px-2 py-0.5 text-[10px] font-bold leading-tight text-white">
                    {t('shop.percentOff', { percent: percentOff })}
                  </span>
                )}
                <Image
                  src={design.gallery[0]}
                  alt={design.name}
                  width={SHOP_IMAGE_WIDTH}
                  height={SHOP_IMAGE_HEIGHT}
                  sizes={TEASER_SIZES}
                  loading="lazy"
                  className="absolute inset-0 m-auto h-[84%] w-auto max-w-none object-contain [backface-visibility:hidden] transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
              </div>

              <div className="mt-2.5 flex flex-1 flex-col px-1 pb-1">
                <h3
                  className="m-0 line-clamp-2 text-sm font-semibold leading-snug text-ink"
                  title={design.name}
                >
                  {design.name}
                </h3>
                <p className="m-0 mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-[var(--shop-swatch-ring)]"
                    style={{
                      backgroundColor:
                        design.colourHex ?? SHOP_COLOUR_SWATCH[design.colour],
                    }}
                  />
                  {t(`shop.colours.${design.colour}`)}
                </p>
                <div className="mt-2 flex flex-1 flex-wrap items-end justify-between gap-x-2 gap-y-1">
                  {hasSale ? (
                    <p className="m-0 flex flex-wrap items-center gap-x-1.5 text-sm font-semibold text-[var(--shop-sale)]">
                      <span className="sr-only">{t('shop.priceNow')} </span>
                      <span>{formatCurrency(price ?? compareAtPrice)}</span>
                      <span className="text-xs font-normal text-ink-muted line-through">
                        <span className="sr-only">{t('shop.priceWas')}</span>
                        {formatCurrency(compareAtPrice)}
                      </span>
                    </p>
                  ) : (
                    <p className="m-0 text-sm font-semibold text-ink">
                      {price === null
                        ? t('shop.priceUnavailable')
                        : formatCurrency(price)}
                    </p>
                  )}
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

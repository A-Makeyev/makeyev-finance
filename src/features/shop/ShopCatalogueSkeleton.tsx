'use client'

import Image from 'next/image'
import { useTranslation } from 'react-i18next'
import {
  SHOP_COLOURS,
  SHOP_RATING_FILTERS,
  SHOP_THEMES,
  shopThemeName,
} from './product'

/**
 * Shown while the server catalogue is being read, so a slow database or a cold
 * start shows the page's shape instead of a blank screen. The layout mirrors
 * ShopCatalogue exactly (same hero height, filter chips wrapping on the real
 * labels and 15 card slots with matching line boxes) so replacing the skeleton
 * with the real page does not shift the page up or down.
 *
 * `overlay` renders the same skeleton over the newly mounted catalogue while
 * it crossfades away, so the swap from loading to loaded is one smooth fade.
 */
export function ShopCatalogueSkeleton({
  overlay = false,
}: {
  overlay?: boolean
} = {}) {
  const { t } = useTranslation()

  const inner = (
    <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
      {/* The brand mark holds the hero while the catalogue loads, so the
          loading state starts with the logo and the product skeletons at
          the same time. */}
      <section className="mt-6" aria-hidden>
        <div className="relative flex min-h-[440px] items-center justify-center overflow-hidden rounded-3xl md:min-h-[560px]">
          <Image
            src="/images/M-LIGHT-T.png"
            alt=""
            width={506}
            height={388}
            priority
            className="shop-hero-loader h-auto w-[46%] max-w-[260px]"
          />
        </div>
      </section>

      <div className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="h-8 w-40 sm:h-9" aria-hidden>
              <span className="shop-skeleton block h-8 w-40 rounded-full sm:h-9" />
            </div>
          </div>
        </div>
      </div>

      <div
        className="shop-tile-surface mt-6 rounded-2xl p-4 sm:p-5"
        aria-hidden
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p>
            <span className="shop-skeleton block h-6 w-24 rounded-full" />
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p>
              <span className="shop-skeleton block h-5 w-28 rounded-full" />
            </p>
            <span>
              <span className="shop-skeleton block h-[34px] w-24 rounded-full" />
            </span>
          </div>
        </div>

        <div className="mt-4">
          <div className="shop-skeleton h-[46px] rounded-full" />
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="min-w-0">
            <div>
              <span className="shop-skeleton block h-4 w-16 rounded-full" />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="shop-skeleton inline-flex items-center rounded-full border border-transparent px-3.5 py-2 text-sm font-medium text-transparent">
                {t('shop.filters.all')}
              </span>
              {SHOP_COLOURS.map((colour) => (
                <span
                  key={colour}
                  className="shop-skeleton inline-flex items-center gap-2 rounded-full border border-transparent px-3.5 py-2 text-sm font-medium text-transparent"
                >
                  <span className="h-3 w-3 shrink-0" />
                  {t(`shop.colours.${colour}`)}
                </span>
              ))}
            </div>
          </div>

          <div className="min-w-0">
            <div>
              <span className="shop-skeleton block h-4 w-12 rounded-full" />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="shop-skeleton inline-flex items-center rounded-full border border-transparent px-3.5 py-2 text-sm font-medium text-transparent">
                {t('shop.filters.all')}
              </span>
              {SHOP_THEMES.map((theme) => (
                <span
                  key={theme}
                  className="shop-skeleton inline-flex items-center rounded-full border border-transparent px-3.5 py-2 text-sm font-medium text-transparent"
                >
                  {t(`shop.themes.${theme}`, { defaultValue: shopThemeName(theme) })}
                </span>
              ))}
            </div>
          </div>

          <div className="min-w-0">
            <div>
              <span className="shop-skeleton block h-4 w-12 rounded-full" />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="shop-skeleton inline-flex items-center rounded-full border border-transparent px-3.5 py-2 text-sm font-medium text-transparent">
                {t('shop.filters.all')}
              </span>
              {SHOP_RATING_FILTERS.map((option) => (
                <span
                  key={option}
                  className="shop-skeleton inline-flex items-center rounded-full border border-transparent px-3.5 py-2 text-sm font-medium text-transparent"
                >
                  {t('shop.filters.ratingMin', { count: option })}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <ul
        className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:gap-x-6"
        aria-hidden
      >
        {Array.from({ length: 15 }, (_, index) => (
          <li key={index}>
            <div className="shop-skeleton aspect-[4/5] rounded-2xl" />
            <div className="mt-3 flex flex-1 flex-col px-1">
              <div className="min-h-[2.75em] text-lg font-semibold leading-snug sm:min-h-0">
                <span className="shop-skeleton block h-[1.375em] w-2/3 rounded-full" />
                <span className="shop-skeleton block h-[1.375em] w-1/2 rounded-full sm:hidden" />
              </div>
              <div className="mt-1 min-h-[52px] text-base sm:min-h-0">
                <span className="shop-skeleton block h-6 w-1/2 rounded-full" />
                <span className="shop-skeleton mt-1 block h-6 w-2/3 rounded-full sm:hidden" />
              </div>
              <div className="mt-1.5 text-sm">
                <span className="shop-skeleton block h-[22px] w-1/3 rounded-full" />
              </div>
              <div className="mt-1 text-lg font-semibold">
                <span className="shop-skeleton block h-7 w-1/3 rounded-full" />
              </div>
              <div className="mt-1 text-base font-semibold">
                <span className="shop-skeleton block h-6 w-1/4 rounded-full" />
              </div>
            </div>
          </li>
        ))}
      </ul>
      <nav
        className="mt-8 flex items-center justify-center gap-2"
        aria-hidden
      >
        <span className="shop-skeleton h-9 w-9 rounded-full" />
        <span className="shop-skeleton h-5 w-20 rounded-full" />
        <span className="shop-skeleton h-9 w-9 rounded-full" />
      </nav>
    </div>
  )

  if (overlay) {
    return (
      <div
        aria-hidden
        className="shop-page below-chrome shop-scope h-full overflow-hidden bg-surface-page pb-24"
      >
        {inner}
      </div>
    )
  }

  return (
    <main
      className="shop-page below-chrome shop-scope min-h-screen bg-surface-page pb-24"
      aria-busy="true"
    >
      {inner}
      <p className="sr-only" role="status">
        {t('shop.loading')}
      </p>
    </main>
  )
}

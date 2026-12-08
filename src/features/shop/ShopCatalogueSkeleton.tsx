'use client'

import Image from 'next/image'
import { useTranslation } from 'react-i18next'

/**
 * Shown while the server catalogue is being read, so a slow database or a cold
 * start shows the page's shape instead of a blank screen. The product cards
 * themselves also hold a skeleton tile until their photo loads (ProductCard).
 */
export function ShopCatalogueSkeleton() {
  const { t } = useTranslation()

  return (
    <main
      className="shop-page below-chrome shop-scope min-h-screen bg-surface-page pb-24"
      aria-busy="true"
    >
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        <div className="mt-6 flex h-[440px] items-center justify-center px-4 md:min-h-[560px]">
          {/* The hero holds its slot while the catalogue loads: the bare
              transparent brand mark, pulsing. */}
          <Image
            src="/images/M-LIGHT-T.png"
            alt=""
            aria-hidden
            width={506}
            height={388}
            priority
            className="shop-hero-loader h-auto w-full max-w-[320px]"
            data-testid="shop-hero-loader"
          />
        </div>

        <div className="mt-14 space-y-3">
          <div className="shop-skeleton h-8 w-40 rounded-full" />
        </div>

        <div className="shop-skeleton mt-6 h-40 rounded-2xl" />

        <ul className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:gap-x-6">
          {Array.from({ length: 9 }, (_, index) => (
            <li key={index}>
              <div className="shop-skeleton aspect-[4/5] rounded-2xl" />
              <div className="shop-skeleton mt-3 h-4 w-2/3 rounded-full" />
              <div className="shop-skeleton mt-2 h-3 w-1/2 rounded-full" />
            </li>
          ))}
        </ul>
      </div>
      <p className="sr-only" role="status">
        {t('shop.loading')}
      </p>
    </main>
  )
}

'use client'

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
        <div className="mt-6 h-[440px] animate-pulse rounded-2xl bg-surface-soft motion-reduce:animate-none md:min-h-[560px]" />

        <div className="mt-14 space-y-3">
          <div className="h-8 w-40 animate-pulse rounded-full bg-surface-soft motion-reduce:animate-none" />
        </div>

        <div className="mt-6 h-40 animate-pulse rounded-2xl border border-line-soft bg-surface-soft motion-reduce:animate-none" />

        <ul className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:gap-x-6">
          {Array.from({ length: 9 }, (_, index) => (
            <li key={index}>
              <div className="aspect-[4/5] animate-pulse rounded-2xl border border-line-soft bg-surface-soft motion-reduce:animate-none" />
              <div className="mt-3 h-4 w-2/3 animate-pulse rounded-full bg-surface-soft motion-reduce:animate-none" />
              <div className="mt-2 h-3 w-1/2 animate-pulse rounded-full bg-surface-soft motion-reduce:animate-none" />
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

'use client'

import { useTranslation } from 'react-i18next'
import { FaChevronDown } from 'react-icons/fa'
import { SHOP_SIZES, SHOP_SIZE_MEASUREMENTS, SHOP_SIZE_TOLERANCE_CM } from './product'

/**
 * The size chart, opened next to the size picker.
 *
 * A native `<details>` keeps it keyboard-operable without extra state, and the
 * measurements live in product.ts so the guide cannot drift from the sizes the
 * checkout accepts. The table is real content, not a placeholder accordion.
 */
export function SizeGuide() {
  const { t } = useTranslation()

  return (
    <details
      className="group mt-3 rounded-xl border border-line-soft bg-surface-card"
      data-testid="shop-size-guide"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page [&::-webkit-details-marker]:hidden">
        {t('shop.sizeGuide.title')}
        <FaChevronDown
          className="h-3 w-3 shrink-0 text-ink-muted transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>

      <div className="border-t border-line-soft px-4 py-3">
        <p className="text-xs leading-relaxed text-ink-muted">{t('shop.sizeGuide.intro')}</p>

        <table className="mt-3 w-full border-collapse text-sm">
          <caption className="sr-only">{t('shop.sizeGuide.caption')}</caption>
          <thead>
            <tr className="border-b border-line-soft text-xs text-ink-muted">
              <th scope="col" className="py-2 text-start font-medium">
                {t('shop.sizeGuide.size')}
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {t('shop.sizeGuide.chest')}
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {t('shop.sizeGuide.length')}
              </th>
            </tr>
          </thead>
          <tbody>
            {SHOP_SIZES.map((size) => (
              <tr
                key={size}
                className="border-b border-line-soft last:border-0"
                data-testid={`shop-size-guide-${size}`}
              >
                <th scope="row" className="py-2 text-start font-semibold text-ink">
                  {size}
                </th>
                <td className="py-2 tabular-nums text-ink">
                  {SHOP_SIZE_MEASUREMENTS[size].chest} {t('shop.sizeGuide.unit')}
                </td>
                <td className="py-2 tabular-nums text-ink">
                  {SHOP_SIZE_MEASUREMENTS[size].length} {t('shop.sizeGuide.unit')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="mt-3 text-xs leading-relaxed text-ink-muted">{t('shop.sizeGuide.fit')}</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          {t('shop.sizeGuide.tolerance', { value: SHOP_SIZE_TOLERANCE_CM })}
        </p>
      </div>
    </details>
  )
}

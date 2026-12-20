'use client'

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AppModal } from '@/components/ui/AppModal'
import { SHOP_SIZES, SHOP_SIZE_MEASUREMENTS, SHOP_SIZE_TOLERANCE_CM } from './product'

/**
 * The size chart, opened next to the size picker.
 *
 * The trigger opens a modal, which handles focus, Escape-to-close and the
 * close button. The measurements live in product.ts so the guide cannot drift
 * from the sizes the checkout accepts. The table is real content, not a
 * placeholder accordion.
 */
export function SizeGuide() {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 inline-flex cursor-pointer items-center text-sm font-medium text-ink underline underline-offset-4 transition-colors hover:text-[var(--shop-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
        aria-haspopup="dialog"
        data-testid="shop-size-guide"
      >
        {t('shop.sizeGuide.title')}
      </button>

      <AppModal
        open={open}
        onOpenChange={setOpen}
        dir={i18n.dir()}
        testId="shop-size-guide-modal"
        contentClassName="max-w-[520px]"
      >
        <div className="p-5 sm:p-6">
          <h3 className="mb-4 pe-10 text-lg font-bold text-ink">
            {t('shop.sizeGuide.title')}
          </h3>

          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{t('shop.sizeGuide.caption')}</caption>
            <thead>
              <tr className="border-b border-line-soft text-xs text-ink-muted">
                <th
                  scope="col"
                  className="border-0 px-0 pb-2 pt-0 text-start text-xs font-medium text-ink-muted"
                >
                  {t('shop.sizeGuide.size')}
                </th>
                <th
                  scope="col"
                  className="border-0 px-0 pb-2 pt-0 text-start text-xs font-medium text-ink-muted"
                >
                  {t('shop.sizeGuide.chest')}
                </th>
                <th
                  scope="col"
                  className="border-0 px-0 pb-2 pt-0 text-start text-xs font-medium text-ink-muted"
                >
                  {t('shop.sizeGuide.length')}
                </th>
              </tr>
            </thead>
            <tbody>
              {SHOP_SIZES.map((size) => (
                <tr
                  key={size}
                  className="border-b border-line-soft last:border-b-0 hover:bg-transparent"
                  data-testid={`shop-size-guide-${size}`}
                >
                  <th
                    scope="row"
                    className="border-0 px-0 py-2 text-start text-sm font-semibold text-ink"
                  >
                    {size}
                  </th>
                  <td className="border-0 px-0 py-2 text-sm tabular-nums text-ink">
                    {SHOP_SIZE_MEASUREMENTS[size].chest} {t('shop.sizeGuide.unit')}
                  </td>
                  <td className="border-0 px-0 py-2 text-sm tabular-nums text-ink">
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
      </AppModal>
    </>
  )
}

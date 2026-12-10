'use client'

import { useTranslation } from 'react-i18next'
import { restockSize } from '@/server/shop/adminActions'
import {
  MAX_RESTOCK_QUANTITY,
  SHOP_SIZES,
  lowStockSizes,
  type ShopSize,
} from './product'

/**
 * Manual restock. Each size posts its own small form to a server action that
 * re-checks the admin role, so this panel being visible is never the gate.
 */
export function AdminStock({
  stock,
  compact = false,
}: {
  stock: Record<ShopSize, number> | null
  /** The product editor already has its own heading and little room. */
  compact?: boolean
}) {
  const { t } = useTranslation()
  const low = stock === null ? [] : lowStockSizes(stock)

  return (
    <section
      className={`${compact ? 'mt-4' : 'mt-8'} rounded-xl border border-line-soft bg-surface-card ${
        compact ? 'p-4' : 'p-5'
      }`}
      data-testid="admin-stock"
    >
      <h2 className={`${compact ? 'text-base' : 'text-lg'} font-semibold text-ink`}>
        {t('shop.admin.stock.title')}
      </h2>
      <p className="mt-1 text-xs font-medium text-ink-muted">{t('shop.admin.stock.shared')}</p>
      {!compact && (
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-muted">
          {t('shop.admin.stock.intro')}
        </p>
      )}

      {stock === null ? (
        <p className="mt-4 text-sm text-ink-muted" data-testid="admin-stock-unavailable">
          {t('shop.admin.stock.unavailable')}
        </p>
      ) : (
        <>
          {low.length > 0 && (
            <p
              className="mt-3 text-sm font-medium text-danger"
              data-testid="admin-stock-low-summary"
            >
              {t('shop.admin.stock.lowSummary', { sizes: low.join(', ') })}
            </p>
          )}
          <ul
            className={`grid gap-3 ${
              compact ? 'mt-3 gap-2 sm:grid-cols-3' : 'mt-4 sm:grid-cols-2 lg:grid-cols-5'
            }`}
          >
            {SHOP_SIZES.map((size) => (
              <li
                key={size}
                className="rounded-lg border border-line-soft bg-surface-page p-3"
                data-testid={`admin-stock-${size}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">
                    {t('shop.admin.stock.sizeLabel', { size })}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {t('shop.admin.stock.available')}:{' '}
                    <span
                      className="font-semibold text-ink"
                      data-testid={`admin-stock-count-${size}`}
                    >
                      {stock[size]}
                    </span>
                  </span>
                </div>
                {low.includes(size) && (
                  <p className="mt-1.5" data-testid={`admin-stock-low-${size}`}>
                    <span className="inline-flex items-center rounded-full bg-danger/10 px-2 py-0.5 text-[11px] font-semibold text-danger">
                      {stock[size] > 0 ? t('shop.admin.stock.low') : t('shop.soldOut')}
                    </span>
                  </p>
                )}
                <form action={restockSize} className="mt-3 flex items-end gap-2">
                  <input type="hidden" name="size" value={size} />
                  <label className="min-w-0 flex-1 text-xs text-ink-muted">
                    <span className="mb-1 block">{t('shop.admin.stock.addLabel')}</span>
                    <input
                      type="number"
                      name="quantity"
                      min={1}
                      max={MAX_RESTOCK_QUANTITY}
                      defaultValue={1}
                      required
                      className="w-full rounded-md border border-line-strong bg-surface-card px-2 py-1.5 text-sm text-ink"
                      data-testid={`admin-stock-input-${size}`}
                    />
                  </label>
                  <button
                    type="submit"
                    className="rounded-md border border-line-strong bg-surface-raised px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft"
                    data-testid={`admin-stock-add-${size}`}
                  >
                    {t('shop.admin.stock.add')}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

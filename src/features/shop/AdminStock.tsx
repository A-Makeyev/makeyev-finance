'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslation } from 'react-i18next'
import { AppSelect } from '@/components/ui/AppSelect'
import { PendingContent } from '@/components/ui/PendingContent'
import { restockSize } from '@/server/shop/adminActions'
import {
  MAX_RESTOCK_QUANTITY,
  SHOP_SIZES,
  lowStockSizes,
  type ShopSize,
} from './product'

/**
 * Manual restock, in one compact row: the per-size counts as chips, then a
 * size, a quantity and one button. Stock is shared by every design, so this
 * panel never edits a product field and posts its own action rather than
 * nesting a second form inside the product editor.
 */
export function AdminStock({ stock }: { stock: Record<ShopSize, number> | null }) {
  const { t } = useTranslation()
  const router = useRouter()
  const low = stock === null ? [] : lowStockSizes(stock)
  const [size, setSize] = useState<ShopSize>('M')
  const [quantity, setQuantity] = useState('1')
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  function add() {
    const value = Number(quantity)
    if (
      !Number.isInteger(value) ||
      value < 1 ||
      value > MAX_RESTOCK_QUANTITY
    ) {
      setError(t('shop.admin.stock.invalidQuantity', { max: MAX_RESTOCK_QUANTITY }))
      return
    }
    setError('')
    const data = new FormData()
    data.set('size', size)
    data.set('quantity', String(value))
    startTransition(async () => {
      try {
        await restockSize(data)
        router.refresh()
      } catch {
        setError(t('shop.admin.stock.error'))
      }
    })
  }

  return (
    <section
      className="rounded-lg border border-line-soft bg-surface-page/70 p-4"
      data-testid="admin-stock"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-base font-semibold text-ink">{t('shop.admin.stock.title')}</h2>
      </div>

      {stock === null ? (
        <p className="mt-2 text-sm text-ink-muted" data-testid="admin-stock-unavailable">
          {t('shop.admin.stock.unavailable')}
        </p>
      ) : (
        <>
          {low.length > 0 && (
            <p className="mt-1.5 text-sm font-medium text-danger" data-testid="admin-stock-low-summary">
              {t('shop.admin.stock.lowSummary', { sizes: low.join(', ') })}
            </p>
          )}
          {/* Equal-width columns, so S and XXL do not read as different
              sizes of control. */}
          <ul className="mt-2 grid grid-cols-5 gap-1.5">
            {SHOP_SIZES.map((option) => {
              const isLow = low.includes(option)
              return (
                <li
                  key={option}
                  className={`flex min-w-0 items-center justify-center gap-1.5 rounded-md border px-1.5 py-2 text-base tabular-nums ${
                    isLow ? 'border-danger/40 text-danger' : 'border-line-soft text-ink-muted'
                  }`}
                  data-testid={`admin-stock-${option}`}
                >
                  <span className="font-semibold text-ink">{option}</span>
                  <span data-testid={`admin-stock-count-${option}`}>{stock[option]}</span>
                </li>
              )
            })}
          </ul>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <label className="w-28 text-sm text-ink-muted">
              <span className="mb-0.5 block">{t('shop.admin.stock.size')}</span>
              <AppSelect
                value={size}
                onChange={(next) => setSize(next as ShopSize)}
                testId="admin-stock-size"
                ariaLabel={t('shop.admin.stock.size')}
                className="h-11 py-0 text-base"
              >
                {SHOP_SIZES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </AppSelect>
            </label>
            <label className="w-28 text-sm text-ink-muted">
              <span className="mb-0.5 block">{t('shop.admin.stock.addLabel')}</span>
              <input
                type="number"
                min={1}
                max={MAX_RESTOCK_QUANTITY}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    add()
                  }
                }}
                className="h-11 w-full rounded-lg border border-line-strong bg-surface-card px-3 py-0 text-base text-ink"
                data-testid="admin-stock-input"
              />
            </label>
            <button
              type="button"
              onClick={add}
              disabled={pending}
              aria-busy={pending}
              aria-label={pending ? t('shop.admin.stock.add') : undefined}
              className="relative h-11 w-32 shrink-0 rounded-lg border border-line-strong bg-surface-raised text-base font-semibold text-ink transition-colors hover:bg-surface-soft disabled:opacity-50"
              data-testid="admin-stock-add"
            >
              <PendingContent pending={pending}>{t('shop.admin.stock.add')}</PendingContent>
            </button>
          </div>
          {error !== '' && (
            <p className="mt-1.5 text-sm font-medium text-danger" role="status">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  )
}

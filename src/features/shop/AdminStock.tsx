'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslation } from 'react-i18next'
import { AppSelect } from '@/components/ui/AppSelect'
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
      className="rounded-lg border border-line-soft bg-surface-page/70 p-3"
      data-testid="admin-stock"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-sm font-semibold text-ink">{t('shop.admin.stock.title')}</h2>
        <span className="text-[11px] text-ink-muted">{t('shop.admin.stock.shared')}</span>
      </div>

      {stock === null ? (
        <p className="mt-2 text-xs text-ink-muted" data-testid="admin-stock-unavailable">
          {t('shop.admin.stock.unavailable')}
        </p>
      ) : (
        <>
          {low.length > 0 && (
            <p className="mt-1.5 text-xs font-medium text-danger" data-testid="admin-stock-low-summary">
              {t('shop.admin.stock.lowSummary', { sizes: low.join(', ') })}
            </p>
          )}
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {SHOP_SIZES.map((option) => {
              const isLow = low.includes(option)
              return (
                <li
                  key={option}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] ${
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
            <label className="text-[11px] text-ink-muted">
              <span className="mb-0.5 block">{t('shop.admin.stock.size')}</span>
              <AppSelect
                value={size}
                onChange={(next) => setSize(next as ShopSize)}
                testId="admin-stock-size"
                ariaLabel={t('shop.admin.stock.size')}
              >
                {SHOP_SIZES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </AppSelect>
            </label>
            <label className="text-[11px] text-ink-muted">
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
                className="w-16 rounded-md border border-line-strong bg-surface-card px-2 py-1 text-sm text-ink"
                data-testid="admin-stock-input"
              />
            </label>
            <button
              type="button"
              onClick={add}
              disabled={pending}
              className="rounded-md border border-line-strong bg-surface-raised px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-soft disabled:opacity-50"
              data-testid="admin-stock-add"
            >
              {pending ? '...' : t('shop.admin.stock.add')}
            </button>
          </div>
          {error !== '' && (
            <p className="mt-1.5 text-xs font-medium text-danger" role="status">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  )
}

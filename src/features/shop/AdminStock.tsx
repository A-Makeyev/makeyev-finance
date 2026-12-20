'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslation } from 'react-i18next'
import { PendingContent } from '@/components/ui/PendingContent'
import { removeStockUnit, restockSize } from '@/server/shop/adminActions'
import {
  MAX_RESTOCK_QUANTITY,
  SHOP_SIZES,
  lowStockSizes,
  type ShopSize,
} from './product'

type StockAction = 'decrease' | 'increase' | 'add' | 'removeMany'

/**
 * Manual stock adjustment. Each size gets its own row with the current count,
 * quick minus/plus buttons and a quantity field for adding many at once. Stock
 * is shared by every design, so this panel never edits a product field.
 */
export function AdminStock({ stock }: { stock: Record<ShopSize, number> | null }) {
  const { t } = useTranslation()
  const router = useRouter()
  const low = stock === null ? [] : lowStockSizes(stock)
  const [error, setError] = useState('')
  const [quantities, setQuantities] = useState<Record<ShopSize, string>>({
    S: '',
    M: '',
    L: '',
    XL: '',
    XXL: '',
  })
  const [pendingAction, setPendingAction] = useState<{
    size: ShopSize
    kind: StockAction
  } | null>(null)
  const [pending, startTransition] = useTransition()

  // Keep the spinner visible for the whole pending window (action + refresh),
  // so the button never sits disabled for a moment without a loader.
  useEffect(() => {
    if (!pending) setPendingAction(null)
  }, [pending])

  function run(size: ShopSize, kind: StockAction, quantity: number) {
    if (stock === null) return
    if (kind === 'decrease' && stock[size] <= 0) return
    if (kind !== 'decrease' && (quantity < 1 || quantity > MAX_RESTOCK_QUANTITY)) return
    if (kind === 'removeMany' && quantity > stock[size]) {
      setError(t('shop.admin.stock.notEnough'))
      return
    }
    setError('')
    setPendingAction({ size, kind })
    const data = new FormData()
    data.set('size', size)
    if (kind !== 'decrease') data.set('quantity', String(quantity))
    startTransition(async () => {
      try {
        if (kind === 'decrease' || kind === 'removeMany') await removeStockUnit(data)
        else await restockSize(data)
        router.refresh()
      } catch {
        setError(t('shop.admin.stock.error'))
      }
    })
  }

  function quantityFor(size: ShopSize): number | null {
    const value = Number(quantities[size])
    if (
      !Number.isInteger(value) ||
      value < 1 ||
      value > MAX_RESTOCK_QUANTITY
    ) {
      setError(t('shop.admin.stock.invalidQuantity', { max: MAX_RESTOCK_QUANTITY }))
      return null
    }
    return value
  }

  function addMany(size: ShopSize) {
    const value = quantityFor(size)
    if (value !== null) run(size, 'add', value)
  }

  function removeMany(size: ShopSize) {
    const value = quantityFor(size)
    if (value !== null) run(size, 'removeMany', value)
  }

  const isPending = (size: ShopSize, kind: StockAction) =>
    pending && pendingAction?.size === size && pendingAction.kind === kind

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
          <ul className="mt-3 grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
            {SHOP_SIZES.map((option) => {
              const isLow = low.includes(option)
              const count = stock[option]
              return (
                <li
                  key={option}
                  className={`flex min-w-0 flex-col gap-2 rounded-lg border bg-surface-card p-2.5 ${
                    isLow ? 'border-danger/40' : 'border-line-soft'
                  }`}
                  data-testid={`admin-stock-${option}`}
                >
                  <div className="flex items-center justify-center gap-x-2 whitespace-nowrap text-center text-base">
                    <span className="font-semibold text-ink">
                      {t('shop.admin.stock.sizeLabel', { size: option })}
                    </span>
                    <span className="tabular-nums text-ink-muted">
                      {t('shop.admin.stock.available')}:{' '}
                      <span
                        className={isLow ? 'font-semibold text-danger' : 'font-semibold text-ink'}
                        data-testid={`admin-stock-count-${option}`}
                      >
                        {count}
                      </span>
                    </span>
                  </div>

                  <div className="flex w-full flex-col gap-1.5">
                    <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => run(option, 'decrease', 1)}
                      disabled={pending || count <= 0}
                      aria-busy={isPending(option, 'decrease')}
                      aria-label={t('shop.admin.stock.decrease', { size: option })}
                      title={t('shop.admin.stock.decrease', { size: option })}
                      className="relative inline-flex h-8 w-full items-center justify-center rounded-md border border-line-strong bg-surface-card px-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:cursor-not-allowed disabled:opacity-40"
                      data-testid={`admin-stock-decrease-${option}`}
                    >
                      <PendingContent pending={isPending(option, 'decrease')}>
                        <span>{t('shop.admin.stock.removeOne')}</span>
                      </PendingContent>
                    </button>
                    <button
                      type="button"
                      onClick={() => run(option, 'increase', 1)}
                      disabled={pending}
                      aria-busy={isPending(option, 'increase')}
                      aria-label={t('shop.admin.stock.increase', { size: option })}
                      title={t('shop.admin.stock.increase', { size: option })}
                      className="relative inline-flex h-8 w-full items-center justify-center rounded-md border border-line-strong bg-surface-card px-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:cursor-not-allowed disabled:opacity-40"
                      data-testid={`admin-stock-increase-${option}`}
                    >
                      <PendingContent pending={isPending(option, 'increase')}>
                        <span>{t('shop.admin.stock.addOne')}</span>
                      </PendingContent>
                    </button>
                    </div>
                    <div className="flex w-full flex-col gap-1.5 border-t border-line-soft pt-1.5">
                      <input
                        id={`admin-stock-input-${option}`}
                        type="number"
                        min={1}
                        max={MAX_RESTOCK_QUANTITY}
                        inputMode="numeric"
                        value={quantities[option]}
                        disabled={pending}
                        aria-label={t('shop.admin.stock.addLabel')}
                        placeholder={t('shop.quantityLabel')}
                        onChange={(event) =>
                          setQuantities((previous) => ({
                            ...previous,
                            [option]: event.target.value,
                          }))
                        }
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault()
                            addMany(option)
                          }
                        }}
                        className="h-8 w-full rounded-md border border-line-strong bg-surface-card px-2 text-center text-sm tabular-nums text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50"
                        data-testid={`admin-stock-input-${option}`}
                      />
                    <button
                      type="button"
                      onClick={() => addMany(option)}
                      disabled={pending}
                      aria-busy={isPending(option, 'add')}
                      aria-label={t('shop.admin.stock.add')}
                      className="relative inline-flex h-8 w-full items-center justify-center rounded-md border border-line-strong bg-surface-raised px-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50"
                      data-testid={`admin-stock-add-${option}`}
                    >
                      <PendingContent pending={isPending(option, 'add')}>
                        {t('shop.admin.stock.add')}
                      </PendingContent>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeMany(option)}
                      disabled={pending || count <= 0}
                      aria-busy={isPending(option, 'removeMany')}
                      aria-label={t('shop.admin.stock.removeMany')}
                      className="relative inline-flex h-8 w-full items-center justify-center rounded-md border border-line-strong bg-surface-card px-2 text-xs font-semibold text-danger transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:cursor-not-allowed disabled:opacity-40"
                      data-testid={`admin-stock-remove-many-${option}`}
                    >
                      <PendingContent pending={isPending(option, 'removeMany')}>
                        {t('shop.admin.stock.removeMany')}
                      </PendingContent>
                    </button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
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

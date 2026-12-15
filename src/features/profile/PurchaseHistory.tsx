'use client'

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FaChevronLeft,
  FaChevronRight,
  FaSearch,
} from 'react-icons/fa'
import { Link } from '@/router'
import { formatCurrency } from '@/lib/format'
import { ShopImage } from '@/features/shop/ShopImage'
import { findShopDesign } from '@/features/shop/product'
import {
  SHOP_FULFILLMENT_STATUSES,
  type ShopFulfillmentStatus,
} from '@/features/shop/fulfillment'
import type { PurchaseHistoryItemView } from './purchaseHistoryView'

const PAGE_SIZE = 6

/** Paid purchases as product cards, newest first, with search and status filters. */
export function PurchaseHistory({ items }: { items: PurchaseHistoryItemView[] }) {
  const { t, i18n } = useTranslation()
  const rtl = i18n.dir() === 'rtl'
  const PreviousIcon = rtl ? FaChevronRight : FaChevronLeft
  const NextIcon = rtl ? FaChevronLeft : FaChevronRight
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | ShopFulfillmentStatus>('all')
  const [page, setPage] = useState(1)

  const needle = query.trim().toLocaleLowerCase()
  const filtered = items.filter((item) => {
    const matchesQuery =
      needle === '' ||
      item.name.toLocaleLowerCase().includes(needle) ||
      item.orderReference.toLocaleLowerCase().includes(needle)
    const matchesStatus = status === 'all' || item.fulfillmentStatus === status
    return matchesQuery && matchesStatus
  })
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const dateFormatter = new Intl.DateTimeFormat(i18n.language, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

  function changeQuery(next: string) {
    setQuery(next)
    setPage(1)
  }

  function changeStatus(next: 'all' | ShopFulfillmentStatus) {
    setStatus(next)
    setPage(1)
  }

  return (
    <section
      className="mt-5 profile-library-panel rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
      data-testid="profile-purchase-history"
    >
      <h2 className="text-lg font-semibold text-ink">{t('shop.purchaseHistoryTitle')}</h2>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="min-w-0 flex-1 text-xs text-ink-muted">
          <span className="mb-1 block font-medium">
            {t('shop.purchaseHistorySearchLabel')}
          </span>
          <span className="relative block">
            <FaSearch
              className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-y-1/2 text-ink-muted start-3"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(event) => changeQuery(event.target.value)}
              placeholder={t('shop.purchaseHistorySearchPlaceholder')}
              className="w-full rounded-lg border border-line-strong bg-surface-card py-2 pe-3 ps-8 text-sm text-ink placeholder:text-ink-muted"
              data-testid="profile-purchase-search"
            />
          </span>
        </label>
        <label className="text-xs text-ink-muted sm:w-48">
          <span className="mb-1 block font-medium">
            {t('shop.purchaseHistoryFilterLabel')}
          </span>
          <select
            value={status}
            onChange={(event) =>
              changeStatus(event.target.value as 'all' | ShopFulfillmentStatus)
            }
            className="w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink"
            data-testid="profile-purchase-status"
          >
            <option value="all">{t('shop.purchaseHistoryAllStatuses')}</option>
            {SHOP_FULFILLMENT_STATUSES.map((option) => (
              <option key={option} value={option}>
                {t(`shop.admin.statuses.${option}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="mt-5 text-sm text-ink-muted" data-testid="profile-purchase-empty">
          {items.length === 0
            ? t('shop.purchaseHistoryEmpty')
            : t('shop.purchaseHistoryNoMatches')}
        </p>
      ) : (
        <>
          <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4">
            {pageItems.map((item, index) => {
              const design = findShopDesign(item.productId)
              const image = design?.gallery[0]
              return (
                <li
                  key={`${item.orderReference}-${item.productId}-${item.size}-${index}`}
                  className="flex min-w-0 flex-col rounded-2xl border border-line-soft bg-surface-card p-3"
                  data-testid="profile-purchase-card"
                >
                  <Link
                    to={`/shop/products/${item.productId}`}
                    className="relative block aspect-[4/5] overflow-hidden rounded-xl bg-surface-soft"
                  >
                    {image ? (
                      <ShopImage
                        src={image}
                        alt=""
                        fill
                        sizes="(max-width: 640px) 50vw, 240px"
                        className="object-contain p-2"
                      />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center px-2 text-center text-xs text-ink-muted">
                        {item.name}
                      </span>
                    )}
                  </Link>
                  <Link
                    to={`/shop/products/${item.productId}`}
                    className="mt-3 min-w-0 text-sm font-semibold leading-snug text-ink hover:underline"
                  >
                    {item.name}
                  </Link>
                  <p className="mt-1 text-xs text-ink-muted">
                    {t('shop.purchaseHistorySize')}: {item.size} ·{' '}
                    {t('shop.purchaseHistoryQuantity')}: {item.quantity}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted" dir="ltr">
                    {dateFormatter.format(new Date(item.paidAt))} · #{item.orderReference}
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold tabular-nums text-ink">
                      {formatCurrency(item.unitPrice * item.quantity)}
                    </span>
                    <span className="rounded-full bg-surface-soft px-2 py-0.5 text-[10px] font-medium text-ink-muted">
                      {t(`shop.admin.statuses.${item.fulfillmentStatus}`)}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>

          {totalPages > 1 && (
            <nav
              className="mt-5 flex flex-wrap items-center justify-between gap-3"
              aria-label={t('shop.purchaseHistoryTitle')}
              data-testid="profile-purchase-pagination"
            >
              <p className="text-xs text-ink-muted" aria-live="polite">
                {t('shop.purchaseHistoryPage', { page: currentPage, pages: totalPages })}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-line-soft px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-50"
                  data-testid="profile-purchase-previous"
                >
                  <PreviousIcon className="h-3 w-3" aria-hidden />
                  {t('shop.purchaseHistoryPrevious')}
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage(currentPage + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-line-soft px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-50"
                  data-testid="profile-purchase-next"
                >
                  {t('shop.purchaseHistoryNext')}
                  <NextIcon className="h-3 w-3" aria-hidden />
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  )
}

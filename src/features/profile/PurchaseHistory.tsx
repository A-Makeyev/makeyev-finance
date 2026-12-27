'use client'

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FaChevronLeft,
  FaChevronRight,
  FaSearch,
} from 'react-icons/fa'
import { Link } from '@/router'
import { AppSelect } from '@/components/ui/AppSelect'
import { formatCurrency } from '@/lib/format'
import { ShopImage } from '@/features/shop/ShopImage'
import {
  SHOP_FULFILLMENT_STATUSES,
  type ShopFulfillmentStatus,
} from '@/features/shop/fulfillment'
import type { PurchaseHistoryOrderView } from './purchaseHistoryView'

const PAGE_SIZE = 6

/** Paid orders as order cards, newest first, with search and status filters. */
export function PurchaseHistory({ orders }: { orders: PurchaseHistoryOrderView[] }) {
  const { t, i18n } = useTranslation()
  const rtl = i18n.dir() === 'rtl'
  const PreviousIcon = rtl ? FaChevronRight : FaChevronLeft
  const NextIcon = rtl ? FaChevronLeft : FaChevronRight
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | ShopFulfillmentStatus>('all')
  const [page, setPage] = useState(1)

  const needle = query.trim().toLocaleLowerCase()
  const filtered = orders.filter((order) => {
    const matchesQuery =
      needle === '' ||
      order.referenceId.toLocaleLowerCase().includes(needle) ||
      order.lines.some((line) => line.name.toLocaleLowerCase().includes(needle)) ||
      (order.trackingNumber ?? '').toLocaleLowerCase().includes(needle)
    const matchesStatus = status === 'all' || order.fulfillmentStatus === status
    return matchesQuery && matchesStatus
  })
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageOrders = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const dateFormatter = new Intl.DateTimeFormat(i18n.language, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  const formatDate = (iso: string) => dateFormatter.format(new Date(iso))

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
          <AppSelect
            value={status}
            onChange={(value) => changeStatus(value as 'all' | ShopFulfillmentStatus)}
            testId="profile-purchase-status"
          >
            <option value="all">{t('shop.purchaseHistoryAllStatuses')}</option>
            {SHOP_FULFILLMENT_STATUSES.map((option) => (
              <option key={option} value={option}>
                {t(`shop.admin.statuses.${option}`)}
              </option>
            ))}
          </AppSelect>
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="mt-5 text-sm text-ink-muted" data-testid="profile-purchase-empty">
          {orders.length === 0
            ? t('shop.purchaseHistoryEmpty')
            : t('shop.purchaseHistoryNoMatches')}
        </p>
      ) : (
        <>
          <ul className="mt-5 flex flex-col gap-4">
            {pageOrders.map((order) => (
              <li
                key={order.referenceId}
                className="min-w-0 rounded-2xl border border-line-soft bg-surface-card p-4"
                data-testid="profile-purchase-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink" dir="ltr">
                      #{order.referenceId}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted" dir="ltr">
                      {formatDate(order.paidAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full bg-surface-soft px-2 py-0.5 text-[10px] font-medium text-ink-muted"
                      data-testid="profile-purchase-status-badge"
                    >
                      {t(`shop.admin.statuses.${order.fulfillmentStatus}`)}
                    </span>
                    <span
                      className="text-sm font-semibold tabular-nums text-ink"
                      data-testid="profile-purchase-order-total"
                    >
                      {formatCurrency(order.total)}
                    </span>
                  </div>
                </div>

                <ul className="mt-3 flex flex-col gap-3 border-t border-line-soft pt-3">
                  {order.lines.map((line, index) => (
                    <li
                      key={`${line.productId}-${line.size}-${index}`}
                      className="flex min-w-0 items-start gap-3"
                      data-testid="profile-purchase-line"
                    >
                      <Link
                        to={`/shop/products/${line.productId}`}
                        className="relative block h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-surface-soft"
                      >
                        {line.image ? (
                          <ShopImage
                            src={line.image}
                            alt=""
                            fill
                            sizes="56px"
                            className="object-contain p-1"
                          />
                        ) : (
                          <span className="absolute inset-0 flex items-center justify-center px-1 text-center text-[10px] text-ink-muted">
                            {line.name}
                          </span>
                        )}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/shop/products/${line.productId}`}
                          className="block min-w-0 text-sm font-semibold leading-snug text-ink hover:underline"
                        >
                          {line.name}
                        </Link>
                        <p className="mt-1 text-xs text-ink-muted">
                          {t('shop.purchaseHistorySize')}: {line.size} ·{' '}
                          {t('shop.purchaseHistoryQuantity')}: {line.quantity}
                        </p>
                      </div>
                      <div className="shrink-0 text-end">
                        <p className="text-sm font-semibold tabular-nums text-ink">
                          {formatCurrency(line.lineTotal)}
                        </p>
                        {line.compareAtPrice !== null && (
                          <p className="text-[11px] tabular-nums text-ink-muted line-through">
                            {formatCurrency(line.compareAtPrice * line.quantity)}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>

                <dl className="mt-3 flex flex-col gap-1 border-t border-line-soft pt-3 text-xs text-ink-muted">
                  <div className="flex items-center justify-between gap-3">
                    <dt>{t('shop.purchaseHistorySubtotal')}</dt>
                    <dd className="tabular-nums">{formatCurrency(order.subtotal)}</dd>
                  </div>
                  {order.discount && (
                    <div
                      className="flex items-center justify-between gap-3"
                      data-testid="profile-purchase-discount"
                    >
                      <dt>
                        {t('shop.purchaseHistoryDiscount', { code: order.discount.code })}
                      </dt>
                      <dd className="tabular-nums">
                        -{formatCurrency(order.discount.amount)}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3">
                    <dt>{t('shop.purchaseHistoryShipping')}</dt>
                    <dd className="tabular-nums">{formatCurrency(order.shipping)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-sm font-semibold text-ink">
                    <dt>{t('shop.purchaseHistoryTotal')}</dt>
                    <dd className="tabular-nums">{formatCurrency(order.total)}</dd>
                  </div>
                </dl>

                {(order.carrier !== null || order.trackingNumber !== null) && (
                  <div
                    className="mt-3 rounded-lg bg-surface-soft px-3 py-2 text-xs text-ink"
                    data-testid="profile-purchase-tracking"
                  >
                    <p className="font-semibold">{t('shop.purchaseHistoryTracking')}</p>
                    {order.carrier !== null && (
                      <p className="mt-1">
                        {t('shop.purchaseHistoryCarrier')}: {order.carrier}
                      </p>
                    )}
                    {order.trackingNumber !== null && (
                      <p className="mt-1">
                        {t('shop.purchaseHistoryTrackingNumber')}:{' '}
                        <span dir="ltr">{order.trackingNumber}</span>
                      </p>
                    )}
                  </div>
                )}

                {order.statusHistory.length > 0 && (
                  <div
                    className="mt-3 text-xs text-ink-muted"
                    data-testid="profile-purchase-status-history"
                  >
                    <p className="font-semibold text-ink">
                      {t('shop.purchaseHistoryStatusHistory')}
                    </p>
                    <ul className="mt-1 flex flex-col gap-1">
                      {order.statusHistory.map((event, index) => (
                        <li key={`${event.status}-${event.at}-${index}`}>
                          {t(`shop.admin.statuses.${event.status}`)} ·{' '}
                          <span dir="ltr">{formatDate(event.at)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {order.refunds.length > 0 && (
                  <div
                    className="mt-3 rounded-lg border border-line-soft px-3 py-2 text-xs text-ink"
                    data-testid="profile-purchase-refunds"
                  >
                    <p className="font-semibold">{t('shop.purchaseHistoryRefunds')}</p>
                    <ul className="mt-1 flex flex-col gap-1">
                      {order.refunds.map((refund, index) => (
                        <li
                          key={`${refund.refundedAt ?? 'refund'}-${index}`}
                          className="flex items-center justify-between gap-3"
                        >
                          <span className="tabular-nums">{formatCurrency(refund.amount)}</span>
                          {refund.refundedAt !== null && (
                            <span className="text-ink-muted" dir="ltr">
                              {formatDate(refund.refundedAt)}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1 flex items-center justify-between gap-3 border-t border-line-soft pt-1">
                      <span>{t('shop.purchaseHistoryRefundedTotal')}</span>
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(order.refundedTotal)}
                      </span>
                    </p>
                    {order.fullyRefunded ? (
                      <p className="mt-1 text-ink-muted">
                        {t('shop.purchaseHistoryFullyRefunded')}
                      </p>
                    ) : (
                      <p className="mt-1 text-ink-muted">
                        {t('shop.purchaseHistoryRemainingRefundable', {
                          amount: formatCurrency(order.remainingRefundable),
                        })}
                      </p>
                    )}
                  </div>
                )}

                {order.cancellationNoticeCount > 0 && (
                  <p
                    className="mt-3 text-xs text-ink-muted"
                    data-testid="profile-purchase-notice"
                  >
                    {order.cancellationNoticeCount === 1 &&
                    order.latestCancellationNoticeAt !== null
                      ? t('shop.purchaseHistoryNoticeOne', {
                          date: formatDate(order.latestCancellationNoticeAt),
                        })
                      : t('shop.purchaseHistoryNoticeMany', {
                          count: order.cancellationNoticeCount,
                        })}
                  </p>
                )}
              </li>
            ))}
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

      <div
        className="mt-5 border-t border-line-soft pt-4 text-xs leading-relaxed text-ink-muted"
        data-testid="profile-purchase-help"
      >
        <p>{t('shop.returns.body')}</p>
        <Link
          to="/shop/cancellation"
          className="mt-2 inline-flex font-semibold text-ink underline underline-offset-4 hover:text-ink-muted"
          data-testid="profile-purchase-cancellation-link"
        >
          {t('shop.cancellation.returnsLink')}
        </Link>
      </div>
    </section>
  )
}

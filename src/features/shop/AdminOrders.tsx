'use client'

import { useTranslation } from 'react-i18next'
import { Link, usePathname } from '@/router'
import { formatCurrency } from '@/lib/format'
import { MAX_ADMIN_ORDER_QUERY_LENGTH } from '@/server/shop/orderSearch'
import { refundShopOrder, updateFulfillmentStatus } from '@/server/shop/adminActions'
import { formatShippingAddress, type AdminOrderView } from './adminOrder'
import {
  SHOP_FULFILLMENT_STATUSES,
  type ShopFulfillmentStatus,
} from './fulfillment'
import { findShopDesign, type ShopSize } from './product'
import { AdminAnalytics } from './AdminAnalytics'
import { AdminStock } from './AdminStock'
import type { ShopAnalyticsSummary } from '@/server/shop/analytics'

/**
 * The admin fulfilment list. Every row is one PAID order; changing a status
 * posts to the server action, which re-checks the admin role, validates the
 * tracking fields and refuses unpaid orders even if this markup is edited in
 * the browser. Marking an order shipped emails the buyer once.
 */
export function AdminOrders({
  orders,
  stock,
  search,
  page,
  total,
  pageSize,
  analytics,
  productNames,
}: {
  orders: AdminOrderView[]
  stock: Record<ShopSize, number> | null
  search: { query: string; status: ShopFulfillmentStatus | null }
  page: number
  total: number
  pageSize: number
  analytics: ShopAnalyticsSummary | null
  productNames: Record<string, string>
}) {
  const { t, i18n } = useTranslation()
  const pathname = usePathname()
  const filtered = search.query !== '' || search.status !== null
  const pages = Math.max(1, Math.ceil(total / pageSize))

  function pageHref(target: number): string {
    const params = new URLSearchParams()
    if (search.query !== '') params.set('q', search.query)
    if (search.status !== null) params.set('status', search.status)
    if (analytics && analytics.days !== 7) params.set('days', String(analytics.days))
    if (target > 1) params.set('page', String(target))
    const query = params.toString()
    return query === '' ? pathname : `${pathname}?${query}`
  }
  const isEnglish = i18n.language.startsWith('en')
  const dateFormatter = new Intl.DateTimeFormat(isEnglish ? 'en-GB' : 'he-IL', {
    // The Hebrew short form is numeric (26.11.2026). A medium form mixes a
    // Hebrew month name into a date followed by a time, and the bidi algorithm
    // reorders the comma and year around it.
    dateStyle: isEnglish ? 'medium' : 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Jerusalem',
  })

  return (
    <main className="below-chrome min-h-screen bg-surface-page px-4 pb-20">
      <div className="mx-auto w-full max-w-[1100px] pt-8">
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-orders-title">
          {t('shop.admin.title')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          {t('shop.admin.intro')}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to={isEnglish ? '/en/admin/products' : '/admin/products'}
            className="inline-flex rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft"
          >
            {t('shop.admin.products.title')}
          </Link>
          <Link
            to={isEnglish ? '/en/admin/discounts' : '/admin/discounts'}
            className="inline-flex rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft"
          >
            {t('shop.admin.discounts.title')}
          </Link>
          <Link
            to={isEnglish ? '/en/admin/reviews' : '/admin/reviews'}
            className="inline-flex rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft"
          >
            {t('shop.admin.reviews.title')}
          </Link>
        </div>

        <AdminAnalytics summary={analytics} productNames={productNames} />

        <AdminStock stock={stock} />

        <form
          action={pathname}
          method="get"
          className="mt-6 grid gap-3 rounded-xl border border-line-soft bg-surface-card p-4 sm:grid-cols-[1fr_auto_auto] sm:items-end"
          data-testid="admin-orders-filter"
        >
          {analytics && analytics.days !== 7 && (
            <input type="hidden" name="days" value={analytics.days} />
          )}
          <label className="min-w-0 text-xs text-ink-muted">
            <span className="mb-1 block font-medium">{t('shop.admin.searchLabel')}</span>
            <input
              type="search"
              name="q"
              defaultValue={search.query}
              maxLength={MAX_ADMIN_ORDER_QUERY_LENGTH}
              placeholder={t('shop.admin.searchPlaceholder')}
              className="w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
              data-testid="admin-orders-search"
            />
          </label>
          <label className="text-xs text-ink-muted">
            <span className="mb-1 block font-medium">{t('shop.admin.statusFilter')}</span>
            <select
              name="status"
              defaultValue={search.status ?? ''}
              className="w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink sm:w-auto"
              data-testid="admin-orders-status"
            >
              <option value="">{t('shop.admin.allStatuses')}</option>
              {SHOP_FULFILLMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t(`shop.admin.statuses.${status}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="rounded-lg border border-line-strong bg-surface-raised px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-soft"
              data-testid="admin-orders-search-submit"
            >
              {t('shop.admin.searchAction')}
            </button>
            {filtered && (
              <a
                href={pathname}
                className="text-xs font-semibold text-ink underline underline-offset-4 hover:text-ink-muted"
                data-testid="admin-orders-search-clear"
              >
                {t('shop.admin.clearSearch')}
              </a>
            )}
          </div>
        </form>

        <p className="mt-6 text-xs text-ink-muted" data-testid="admin-orders-results">
          {t('shop.admin.results', { count: orders.length, total })}
        </p>

        {orders.length === 0 ? (
          <p
            className="mt-3 rounded-xl border border-line-soft bg-surface-card px-5 py-6 text-sm text-ink-muted"
            data-testid="admin-orders-empty"
          >
            {filtered ? t('shop.admin.noResults') : t('shop.admin.empty')}
          </p>
        ) : (
          <ul className="mt-6 grid gap-4" data-testid="admin-orders">
            {orders.map((order) => {
              const address = formatShippingAddress(order.shippingAddress)
              const statusId = `fulfillment-${order.referenceId}`
              const carrierId = `carrier-${order.referenceId}`
              const trackingId = `tracking-${order.referenceId}`
              return (
                <li
                  key={order.referenceId}
                  className="rounded-xl border border-line-soft bg-surface-card p-5"
                  data-testid="admin-order"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-ink-muted">
                        {t('shop.admin.reference')}
                      </p>
                      <p className="mt-1 break-all font-mono text-sm text-ink">
                        {order.referenceId}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-full border border-line-strong bg-surface-soft px-3 py-1 text-xs font-semibold text-ink"
                        data-testid="admin-order-status"
                        data-status={order.fulfillmentStatus}
                      >
                        {t(`shop.admin.statuses.${order.fulfillmentStatus}`)}
                      </span>
                      {order.refundId && (
                        <span
                          className="rounded-full border border-danger/40 bg-danger/10 px-3 py-1 text-xs font-semibold text-danger"
                          data-testid="admin-order-refunded"
                        >
                          {t('shop.admin.refundedBadge')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <dl className="space-y-2 text-sm">
                      <div className="flex justify-between gap-4">
                        <dt className="text-ink-muted">{t('shop.admin.items')}</dt>
                        <dd className="text-end text-ink" data-testid="admin-order-items">
                          {order.items.map((item) => (
                            <span key={`${item.productId}:${item.size}`} className="block">
                              {item.name ||
                                productNames[item.productId] ||
                                findShopDesign(item.productId)?.name ||
                                item.productId}{' '}
                              <span dir="ltr" className="text-ink-muted">
                                {item.size} × {item.quantity}
                              </span>
                            </span>
                          ))}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-ink-muted">{t('shop.admin.total')}</dt>
                        <dd className="font-semibold text-ink">{formatCurrency(order.total)}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-ink-muted">{t('shop.admin.buyer')}</dt>
                        <dd className="break-all text-end text-ink">
                          {order.buyerEmail ?? t('shop.admin.guest')}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-ink-muted">{t('shop.admin.paidAt')}</dt>
                        <dd className="text-end text-ink">
                          <span dir="ltr" className="inline-block">
                            {dateFormatter.format(new Date(order.paidAt))}
                          </span>
                        </dd>
                      </div>
                    </dl>

                    <div className="text-sm">
                      <p className="text-ink-muted">{t('shop.admin.shipTo')}</p>
                      <p className="mt-1 leading-relaxed text-ink">
                        {address || t('shop.admin.noAddress')}
                      </p>
                      {order.trackingNumber && (
                        <p className="mt-2 text-ink" data-testid="admin-order-tracking">
                          <span className="text-ink-muted">{t('shop.admin.trackingLabel')}: </span>
                          <span dir="ltr">{order.trackingNumber}</span>
                          {order.carrier && (
                            <span className="text-ink-muted"> · {order.carrier}</span>
                          )}
                        </p>
                      )}
                      {order.shippedNotifiedAt && (
                        <p className="mt-2 text-xs text-ink-muted" data-testid="admin-order-notified">
                          {t('shop.admin.notifiedAt', {
                            date: dateFormatter.format(new Date(order.shippedNotifiedAt)),
                          })}
                        </p>
                      )}
                    </div>
                  </div>

                  <form
                    action={updateFulfillmentStatus}
                    className="mt-4 flex flex-wrap items-end gap-3 border-t border-line-soft pt-4"
                  >
                    <input type="hidden" name="referenceId" value={order.referenceId} />
                    <div className="min-w-[160px] flex-1">
                      <label htmlFor={statusId} className="block text-xs font-medium text-ink-muted">
                        {t('shop.admin.fulfillment')}
                      </label>
                      <select
                        id={statusId}
                        name="status"
                        defaultValue={order.fulfillmentStatus}
                        className="mt-1 w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink"
                        data-testid="admin-order-select"
                      >
                        {SHOP_FULFILLMENT_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {t(`shop.admin.statuses.${status}`)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="min-w-[140px] flex-1">
                      <label htmlFor={carrierId} className="block text-xs font-medium text-ink-muted">
                        {t('shop.admin.carrierLabel')}
                        <span className="ms-1 font-normal">({t('shop.admin.carrierHint')})</span>
                      </label>
                      <input
                        id={carrierId}
                        name="carrier"
                        defaultValue={order.carrier ?? ''}
                        maxLength={40}
                        className="mt-1 w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink"
                        data-testid="admin-order-carrier"
                      />
                    </div>
                    <div className="min-w-[160px] flex-1">
                      <label htmlFor={trackingId} className="block text-xs font-medium text-ink-muted">
                        {t('shop.admin.trackingLabel')}
                        <span className="ms-1 font-normal">({t('shop.admin.carrierHint')})</span>
                      </label>
                      <input
                        id={trackingId}
                        name="trackingNumber"
                        defaultValue={order.trackingNumber ?? ''}
                        maxLength={64}
                        dir="ltr"
                        className="mt-1 w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink"
                        data-testid="admin-order-tracking-input"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-lg border border-line-strong bg-surface-raised px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-soft"
                      data-testid="admin-order-save"
                    >
                      {t('shop.admin.save')}
                    </button>
                    {order.fulfillmentUpdatedAt && (
                      <p className="w-full text-xs text-ink-muted">
                        {t('shop.admin.updatedAt', {
                          date: dateFormatter.format(new Date(order.fulfillmentUpdatedAt)),
                        })}
                      </p>
                    )}
                  </form>

                  <div className="mt-4 rounded-lg border border-line-soft p-4">
                    <p className="text-sm font-semibold text-ink">{t('shop.admin.refundTitle')}</p>
                    {order.refundId ? (
                      <div className="mt-2 space-y-1 text-sm text-ink" data-testid="admin-order-refund-info">
                        <p>
                          {t('shop.admin.refundAmount', {
                            amount: formatCurrency(order.refundAmount ?? order.total),
                          })}
                        </p>
                        {order.refundedAt && (
                          <p className="text-xs text-ink-muted">
                            {t('shop.admin.refundedAt', {
                              date: dateFormatter.format(new Date(order.refundedAt)),
                            })}
                            {order.refundedBy &&
                              ` · ${t('shop.admin.refundedBy', { email: order.refundedBy })}`}
                          </p>
                        )}
                        {order.refundStatus && (
                          <p className="text-xs text-ink-muted">
                            {t('shop.admin.refundStatus', { status: order.refundStatus })}
                          </p>
                        )}
                      </div>
                    ) : (
                      <form action={refundShopOrder} className="mt-3 space-y-3">
                        <input type="hidden" name="referenceId" value={order.referenceId} />
                        <p className="text-xs leading-relaxed text-ink-muted">
                          {t('shop.admin.refundIntro')}
                        </p>
                        <label className="flex items-start gap-2 text-xs text-ink">
                          <input
                            type="checkbox"
                            name="confirm"
                            value="yes"
                            required
                            className="mt-0.5"
                            data-testid="admin-order-refund-confirm"
                          />
                          <span>{t('shop.admin.refundConfirm')}</span>
                        </label>
                        <button
                          type="submit"
                          className="rounded-lg border border-danger/50 bg-danger/10 px-4 py-2 text-sm font-semibold text-danger hover:bg-danger/15"
                          data-testid="admin-order-refund-button"
                        >
                          {t('shop.admin.refundAction')}
                        </button>
                      </form>
                    )}
                  </div>

                  <div className="mt-4 border-t border-line-soft pt-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      {t('shop.admin.history')}
                    </p>
                    {order.fulfillmentHistory.length === 0 ? (
                      <p className="mt-1 text-sm text-ink-muted">{t('shop.admin.historyEmpty')}</p>
                    ) : (
                      <ol className="mt-2 space-y-1.5" data-testid="admin-order-history">
                        {order.fulfillmentHistory.map((event, index) => (
                          <li
                            key={`${event.at}-${index}`}
                            className="flex flex-wrap items-baseline gap-x-2 text-sm text-ink"
                          >
                            <span className="font-medium">
                              {t(`shop.admin.statuses.${event.status}`)}
                            </span>
                            <span className="text-xs text-ink-muted" dir="ltr">
                              {dateFormatter.format(new Date(event.at))}
                            </span>
                            {event.byEmail && (
                              <span className="text-xs text-ink-muted">
                                {t('shop.admin.historyBy', { email: event.byEmail })}
                              </span>
                            )}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {total > 0 && (
          <nav
            className="mt-6 flex flex-wrap items-center justify-between gap-3"
            aria-label={t('shop.admin.paginationLabel')}
            data-testid="admin-orders-pagination"
          >
            <p className="text-xs text-ink-muted">
              {t('shop.admin.pagination', { page, pages })}
            </p>
            <div className="flex gap-2">
              {page > 1 && (
                <a
                  href={pageHref(page - 1)}
                  className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft"
                  data-testid="admin-orders-previous"
                >
                  {t('shop.admin.previousPage')}
                </a>
              )}
              {page < pages && (
                <a
                  href={pageHref(page + 1)}
                  className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft"
                  data-testid="admin-orders-next"
                >
                  {t('shop.admin.nextPage')}
                </a>
              )}
            </div>
          </nav>
        )}
      </div>
    </main>
  )
}

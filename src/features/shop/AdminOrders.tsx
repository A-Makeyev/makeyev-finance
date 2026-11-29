'use client'

import { useTranslation } from 'react-i18next'
import { formatCurrency } from '@/lib/format'
import { updateFulfillmentStatus } from '@/server/shop/adminActions'
import { formatShippingAddress, type AdminOrderView } from './adminOrder'
import { SHOP_FULFILLMENT_STATUSES } from './fulfillment'
import { findShopDesign, type ShopSize } from './product'
import { AdminStock } from './AdminStock'

/**
 * The admin fulfilment list. Every row is one PAID order; changing a status
 * posts to the server action, which re-checks the admin role, validates the
 * tracking fields and refuses unpaid orders even if this markup is edited in
 * the browser. Marking an order shipped emails the buyer once.
 */
export function AdminOrders({
  orders,
  stock,
}: {
  orders: AdminOrderView[]
  stock: Record<ShopSize, number> | null
}) {
  const { t, i18n } = useTranslation()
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

        <AdminStock stock={stock} />

        {orders.length === 0 ? (
          <p
            className="mt-6 rounded-xl border border-line-soft bg-surface-card px-5 py-6 text-sm text-ink-muted"
            data-testid="admin-orders-empty"
          >
            {t('shop.admin.empty')}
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
                    <span
                      className="rounded-full border border-line-strong bg-surface-soft px-3 py-1 text-xs font-semibold text-ink"
                      data-testid="admin-order-status"
                      data-status={order.fulfillmentStatus}
                    >
                      {t(`shop.admin.statuses.${order.fulfillmentStatus}`)}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <dl className="space-y-2 text-sm">
                      <div className="flex justify-between gap-4">
                        <dt className="text-ink-muted">{t('shop.admin.items')}</dt>
                        <dd className="text-end text-ink" data-testid="admin-order-items">
                          {order.items.map((item) => (
                            <span key={`${item.productId}:${item.size}`} className="block">
                              {findShopDesign(item.productId)?.name ?? item.productId}{' '}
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
      </div>
    </main>
  )
}

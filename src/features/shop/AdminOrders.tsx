'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link, usePathname, useRouter } from '@/router'
import { AdminShell } from './AdminShell'
import { AppSelect } from '@/components/ui/AppSelect'
import { PendingContent } from '@/components/ui/PendingContent'
import { formatCurrency } from '@/lib/format'
import { MAX_ADMIN_ORDER_QUERY_LENGTH } from '@/server/shop/orderSearch'
import { refundShopOrder, resendOrderReceipt, updateFulfillmentStatus } from '@/server/shop/adminActions'
import {
  EMPTY_FULFILLMENT_ACTION_STATE,
} from './fulfillmentForm'
import {
  EMPTY_RECEIPT_ACTION_STATE,
} from './receiptForm'
import {
  EMPTY_REFUND_ACTION_STATE,
} from './refundForm'
import { formatShippingAddress, type AdminOrderView } from './adminOrder'
import {
  orderUrgency,
  SHOP_FULFILLMENT_STATUSES,
  type ShopFulfillmentStatus,
} from './fulfillment'

function OrderSubmitButton({
  label,
  testId,
  className,
}: {
  label: string
  testId: string
  className: string
}) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      aria-label={pending ? label : undefined}
      className={className}
      data-testid={testId}
    >
      <PendingContent pending={pending}>{label}</PendingContent>
    </button>
  )
}

function OrderActionError({
  message,
  prefix,
  testId,
}: {
  message: string
  prefix: string
  testId: string
}) {
  const { t } = useTranslation()
  if (message === '') return null
  const key = `${prefix}.${message}`
  const text = t(key)
  return (
    <p role="alert" className="text-sm text-danger" data-testid={testId}>
      {text === key ? t(`${prefix}.failed`) : text}
    </p>
  )
}

/**
 * The per-order receipt form. It keeps its own action state, so a mail
 * provider failure shows a message on the card instead of replacing the page.
 */
function ReceiptForm({ referenceId }: { referenceId: string }) {
  const { t } = useTranslation()
  const [state, action] = useActionState(
    resendOrderReceipt,
    EMPTY_RECEIPT_ACTION_STATE,
  )
  return (
    <form action={action} className="mt-2 space-y-2">
      <input type="hidden" name="referenceId" value={referenceId} />
      <p className="text-sm leading-relaxed text-ink-muted">
        {t('shop.admin.receiptIntro')}
      </p>
      <label className="flex items-start gap-2 text-sm text-ink">
        <input
          type="checkbox"
          name="confirm"
          value="yes"
          required
          className="mt-0.5"
          data-testid="admin-order-receipt-confirm"
        />
        <span>{t('shop.admin.receiptConfirm')}</span>
      </label>
      <OrderSubmitButton
        label={t('shop.admin.receiptAction')}
        testId="admin-order-receipt-button"
        className="relative inline-flex items-center justify-center rounded-lg border border-line-strong bg-surface-raised px-3 py-1.5 text-sm font-semibold text-ink hover:bg-surface-soft disabled:opacity-50"
      />
      <OrderActionError
        message={state.message}
        prefix="shop.admin.receiptErrors"
        testId="admin-order-receipt-error"
      />
    </form>
  )
}

/**
 * The fulfilment form for one paid order. It keeps its own action state, so
 * a validation or missing-order failure shows a message on the card instead
 * of replacing the whole admin page with an error screen.
 */
function FulfillmentForm({
  referenceId,
  status,
  carrier,
  trackingNumber,
  updatedAtText,
}: {
  referenceId: string
  status: ShopFulfillmentStatus
  carrier: string | null
  trackingNumber: string | null
  updatedAtText: string | null
}) {
  const { t } = useTranslation()
  const [state, action] = useActionState(
    updateFulfillmentStatus,
    EMPTY_FULFILLMENT_ACTION_STATE,
  )
  const statusId = `fulfillment-${referenceId}`
  const carrierId = `carrier-${referenceId}`
  const trackingId = `tracking-${referenceId}`

  return (
    <form
      action={action}
      className="grid gap-3 rounded-lg border border-line-soft bg-surface-soft/40 p-3"
    >
      <input type="hidden" name="referenceId" value={referenceId} />
      <div>
        <label htmlFor={statusId} className="block text-sm font-medium text-ink-muted">
          {t('shop.admin.fulfillment')}
        </label>
        <AppSelect
          selectId={statusId}
          name="status"
          defaultValue={status}
          testId="admin-order-select"
          className="mt-1 h-10 py-0 text-base"
        >
          {SHOP_FULFILLMENT_STATUSES.map((option) => (
            <option key={option} value={option}>
              {t(`shop.admin.statuses.${option}`)}
            </option>
          ))}
        </AppSelect>
      </div>
      <div>
        <label htmlFor={carrierId} className="block text-sm font-medium text-ink-muted">
          {t('shop.admin.carrierLabel')}
          <span className="ms-1 font-normal">({t('shop.admin.carrierHint')})</span>
        </label>
        <input
          id={carrierId}
          name="carrier"
          defaultValue={carrier ?? ''}
          maxLength={40}
          className="mt-1 w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink"
          data-testid="admin-order-carrier"
        />
      </div>
      <div>
        <label
          htmlFor={trackingId}
          className="block text-sm font-medium text-ink-muted"
        >
          {t('shop.admin.trackingLabel')}
          <span className="ms-1 font-normal">({t('shop.admin.carrierHint')})</span>
        </label>
        <input
          id={trackingId}
          name="trackingNumber"
          defaultValue={trackingNumber ?? ''}
          maxLength={64}
          className="mt-1 w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink"
          data-testid="admin-order-tracking-input"
        />
      </div>
      <OrderSubmitButton
        label={t('shop.admin.save')}
        testId="admin-order-save"
        className="relative inline-flex items-center justify-center rounded-lg border border-line-strong bg-surface-raised px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-soft disabled:opacity-50"
      />
      <OrderActionError
        message={state.message}
        prefix="shop.admin.fulfillmentErrors"
        testId="admin-order-fulfillment-error"
      />
      {updatedAtText && (
        <p className="text-sm text-ink-muted">{updatedAtText}</p>
      )}
    </form>
  )
}

/**
 * The partial-refund form for one paid order. It keeps its own action state,
 * so a PayPal or validation failure shows a message on the card instead of
 * replacing the whole admin page with an error screen.
 */
function RefundForm({
  referenceId,
  attemptId,
  remaining,
}: {
  referenceId: string
  attemptId: string
  remaining: number
}) {
  const { t } = useTranslation()
  const [state, action] = useActionState(
    refundShopOrder,
    EMPTY_REFUND_ACTION_STATE,
  )
  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="referenceId" value={referenceId} />
      <input type="hidden" name="attemptId" value={attemptId} />
      <p className="text-sm leading-relaxed text-ink-muted">
        {t('shop.admin.refundIntro')}
      </p>
      <p className="text-sm font-medium text-ink">
        {t('shop.admin.refundRemaining', {
          amount: formatCurrency(remaining),
        })}
      </p>
      <label
        htmlFor={`refund-amount-${referenceId}`}
        className="block text-sm font-medium text-ink-muted"
      >
        {t('shop.admin.refundAmountLabel')}
        <input
          id={`refund-amount-${referenceId}`}
          type="number"
          name="amount"
          inputMode="decimal"
          min="0.01"
          max={remaining}
          step="0.01"
          required
          dir="ltr"
          className="mt-1 w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink"
          data-testid="admin-order-refund-amount"
        />
      </label>
      <label className="flex items-start gap-2 text-sm text-ink">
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
      <OrderSubmitButton
        label={t('shop.admin.refundAction')}
        testId="admin-order-refund-button"
        className="relative inline-flex items-center justify-center rounded-lg border border-danger/50 bg-danger/10 px-4 py-2 text-base font-semibold text-danger transition-colors hover:bg-danger/15 disabled:opacity-50"
      />
      <OrderActionError
        message={state.message}
        prefix="shop.admin.refundErrors"
        testId="admin-order-refund-error"
      />
    </form>
  )
}

/**
 * The admin fulfilment list. Every row is one PAID order; changing a status
 * posts to the server action, which re-checks the admin role, validates the
 * tracking fields and refuses unpaid orders even if this markup is edited in
 * the browser. Marking an order shipped emails the buyer once.
 */
export function AdminOrders({
  orders,
  search,
  page,
  total,
  pageSize,
  productNames,
  mailConfigured,
  refundAttemptIds,
  now,
}: {
  orders: AdminOrderView[]
  search: { query: string; status: ShopFulfillmentStatus | null }
  page: number
  total: number
  pageSize: number
  productNames: Record<string, string>
  /** Server-side mail configuration; hides the receipt resend when mail is off. */
  mailConfigured: boolean
  /** One server-rendered idempotency id per order's refund form. */
  refundAttemptIds: Record<string, string>
  /** Server clock in ms, so urgency is the same in every render. */
  now: number
}) {
  const { t, i18n } = useTranslation()
  const pathname = usePathname()
  const router = useRouter()
  const [query, setQuery] = useState(search.query)
  const [status, setStatus] = useState(search.status ?? '')
  const filtered = search.query !== '' || search.status !== null
  const pages = Math.max(1, Math.ceil(total / pageSize))

  // Keep the latest router functions in a ref: the adapter returns a new object
  // on every render, so depending on it would re-run the navigation effect
  // endlessly. The refs let the effect depend only on the filter values.
  const routerRef = useRef(router)
  routerRef.current = router
  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname
  const didMount = useRef(false)

  // Filters apply as the admin types or picks a status, without a submit
  // button. A short debounce keeps one request for a word typed quickly, and
  // every change resets pagination to the first page.
  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true
      return
    }
    const timer = setTimeout(() => {
      const params = new URLSearchParams()
      const trimmed = query.trim()
      if (trimmed !== '') params.set('q', trimmed)
      if (status !== '') params.set('status', status)
      const queryString = params.toString()
      routerRef.current.replace(
        queryString === '' ? pathnameRef.current : `${pathnameRef.current}?${queryString}`,
      )
    }, 350)
    return () => clearTimeout(timer)
  }, [query, status])

  function pageHref(target: number): string {
    const params = new URLSearchParams()
    if (search.query !== '') params.set('q', search.query)
    if (search.status !== null) params.set('status', search.status)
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
    <AdminShell active="orders">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-orders-title">
          {t('shop.admin.title')}
        </h1>
      </div>

      <div
        className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end"
        data-testid="admin-orders-filter"
      >
        <label className="min-w-0 text-xs text-ink-muted">
          <span className="mb-1 block font-medium">{t('shop.admin.searchLabel')}</span>
          <input
            type="search"
            name="q"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={MAX_ADMIN_ORDER_QUERY_LENGTH}
            placeholder={t('shop.admin.searchPlaceholder')}
            className="w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
            data-testid="admin-orders-search"
          />
        </label>
        <label className="text-xs text-ink-muted">
          <span className="mb-1 block font-medium">{t('shop.admin.statusFilter')}</span>
          <AppSelect
            name="status"
            value={status}
            onChange={setStatus}
            testId="admin-orders-status"
            className="h-9 py-0 text-sm sm:w-auto"
          >
            <option value="">{t('shop.admin.allStatuses')}</option>
            {SHOP_FULFILLMENT_STATUSES.map((option) => (
              <option key={option} value={option}>
                {t(`shop.admin.statuses.${option}`)}
              </option>
            ))}
          </AppSelect>
        </label>
        <div className="flex flex-wrap items-center gap-2 sm:pb-2">
          {(query !== '' || status !== '') && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setStatus('')
              }}
              className="text-sm font-semibold text-ink underline underline-offset-4 hover:text-ink-muted"
              data-testid="admin-orders-search-clear"
            >
              {t('shop.admin.clearSearch')}
            </button>
          )}
        </div>
      </div>

      {/* Counts and pages sit above the list: the cards are tall, so a
            pager at the very bottom is out of sight. */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted" data-testid="admin-orders-results">
          {t('shop.admin.results', { count: orders.length, total })}
        </p>
        {total > 0 && (
          <nav
            className="flex flex-wrap items-center gap-3"
            aria-label={t('shop.admin.paginationLabel')}
            data-testid="admin-orders-pagination"
          >
            <p className="text-sm text-ink-muted">{t('shop.admin.pagination', { page, pages })}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {page > 1 && (
                <Link
                  to={pageHref(page - 1)}
                  className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft"
                  data-testid="admin-orders-previous"
                >
                  {t('shop.admin.previousPage')}
                </Link>
              )}
              {/* Numbered pages, so a jump to page 3 is one click instead of
                    two next clicks. The current page is a plain label. */}
              {Array.from({ length: pages }, (_, index) => index + 1).map((number) =>
                number === page ? (
                  <span
                    key={number}
                    aria-current="page"
                    className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-ink px-2 text-xs font-semibold tabular-nums text-surface-page"
                    data-testid={`admin-orders-page-${number}`}
                  >
                    {number}
                  </span>
                ) : (
                  <Link
                    key={number}
                    to={pageHref(number)}
                    className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg border border-line-strong bg-surface-card px-2 text-xs font-semibold tabular-nums text-ink hover:bg-surface-soft"
                    data-testid={`admin-orders-page-${number}`}
                  >
                    {number}
                  </Link>
                ),
              )}
              {page < pages && (
                <Link
                  to={pageHref(page + 1)}
                  className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft"
                  data-testid="admin-orders-next"
                >
                  {t('shop.admin.nextPage')}
                </Link>
              )}
            </div>
          </nav>
        )}
      </div>

      {orders.length === 0 ? (
        <p
          className="mt-3 rounded-xl border border-line-soft bg-surface-card px-5 py-6 text-base text-ink-muted"
          data-testid="admin-orders-empty"
        >
          {filtered ? t('shop.admin.noResults') : t('shop.admin.empty')}
        </p>
      ) : (
        /* items-start: a taller card must not stretch its neighbour. */
        <ul className="mt-6 grid items-start gap-4 lg:grid-cols-2" data-testid="admin-orders">
          {orders.map((order) => {
            const address = formatShippingAddress(order.shippingAddress)
            const urgency = orderUrgency(order.fulfillmentStatus, order.paidAt, now)
            return (
              <li
                key={order.referenceId}
                // The urgency shows as a red bar on the start edge of the
                // card, not as a red frame: the frame fought with the card
                // border and made the whole list look like an error.
                className={`rounded-xl border border-line-soft bg-surface-card p-4 ${
                  urgency === 'normal' ? '' : 'border-s-4 border-s-danger'
                }`}
                data-testid="admin-order"
                data-urgency={urgency}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm uppercase tracking-wide text-ink-muted">
                      {t('shop.admin.reference')}
                    </p>
                    <p className="mt-1 break-all font-mono text-base text-ink">
                      {order.referenceId}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full border border-line-strong bg-surface-soft px-3 py-1 text-sm font-semibold text-ink"
                      data-testid="admin-order-status"
                      data-status={order.fulfillmentStatus}
                    >
                      {t(`shop.admin.statuses.${order.fulfillmentStatus}`)}
                    </span>
                    {urgency !== 'normal' && (
                      <span
                        className={
                          urgency === 'late'
                            ? 'rounded-full border border-danger/70 bg-danger/15 px-3 py-1 text-sm font-semibold text-danger'
                            : 'rounded-full border border-danger/40 bg-danger/5 px-3 py-1 text-sm font-medium text-danger'
                        }
                        data-testid="admin-order-urgency"
                      >
                        {t(
                          urgency === 'late'
                            ? 'shop.admin.urgencyLate'
                            : 'shop.admin.urgencySoon',
                        )}
                      </span>
                    )}
                    {order.fullyRefunded && (
                      <span
                        className="rounded-full border border-danger/40 bg-danger/10 px-3 py-1 text-sm font-semibold text-danger"
                        data-testid="admin-order-refunded"
                      >
                        {t('shop.admin.refundedBadge')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Details and the fulfilment form share one row: the card is
                    half the page wide, so stacking them made it twice as tall
                    as it needed to be. The form sits opposite the items list,
                    and each field keeps its own label above it. */}
                <div className="mt-4 grid gap-4 md:grid-cols-2 md:items-start lg:grid-cols-1 xl:grid-cols-2">
                  <div className="grid gap-3">
                    <dl className="space-y-2.5 text-base">
                      <div>
                        <dt className="text-sm text-ink-muted">{t('shop.admin.items')}</dt>
                        <dd className="mt-0.5 text-ink" data-testid="admin-order-items">
                          {order.items.map((item) => (
                            <span key={`${item.productId}:${item.size}`} className="block">
                              {item.name ||
                                productNames[item.productId] ||
                                item.productId}{' '}
                              <span dir="ltr" className="text-ink-muted">
                                {item.size} × {item.quantity}
                              </span>
                            </span>
                          ))}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-sm text-ink-muted">{t('shop.admin.total')}</dt>
                        <dd className="mt-0.5 font-semibold text-ink">
                          {formatCurrency(order.total)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-sm text-ink-muted">{t('shop.admin.buyer')}</dt>
                        <dd className="mt-0.5 break-all text-ink">
                          {order.buyerEmail ?? t('shop.admin.guest')}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-sm text-ink-muted">{t('shop.admin.paidAt')}</dt>
                        <dd className="mt-0.5 text-ink">
                          <span dir="ltr" className="inline-block">
                            {dateFormatter.format(new Date(order.paidAt))}
                          </span>
                        </dd>
                      </div>
                    </dl>

                    <div
                      className="rounded-lg border border-line-soft bg-surface-soft/40 p-3"
                      data-testid="admin-order-receipt"
                    >
                      <p className="text-sm font-semibold text-ink">
                        {t('shop.admin.receiptTitle')}
                      </p>
                      {order.receiptNotifiedAt ? (
                        <p
                          className="mt-1 text-sm text-ink-muted"
                          data-testid="admin-order-receipt-sent"
                        >
                          {t('shop.admin.receiptSentAt', {
                            date: dateFormatter.format(new Date(order.receiptNotifiedAt)),
                          })}
                        </p>
                      ) : !mailConfigured ? (
                        <p
                          className="mt-1 text-sm text-ink-muted"
                          data-testid="admin-order-receipt-disabled"
                        >
                          {t('shop.admin.receiptMailDisabled')}
                        </p>
                      ) : (
                        <ReceiptForm referenceId={order.referenceId} />
                      )}
                    </div>

                    {order.cancellationRequests.length > 0 && (
                      <div
                        className="rounded-lg border border-danger/40 bg-danger/5 p-3"
                        data-testid="admin-order-cancellation"
                      >
                        <p className="text-sm font-semibold text-ink">
                          {t('shop.admin.cancellationTitle')}
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                          {t('shop.admin.cancellationHint')}
                        </p>
                        <ul className="mt-2 space-y-2 text-sm text-ink">
                          {order.cancellationRequests.map((notice, index) => (
                            <li
                              key={`${notice.receivedAt}-${index}`}
                              className="space-y-0.5 border-t border-line-soft pt-2 first:border-t-0 first:pt-0"
                              data-testid="admin-order-cancellation-item"
                            >
                              <p className="text-ink-muted">
                                {t('shop.admin.cancellationReceivedAt', {
                                  date: dateFormatter.format(new Date(notice.receivedAt)),
                                })}
                              </p>
                              <p>{t('shop.admin.cancellationName', { name: notice.name })}</p>
                              <p>
                                {t('shop.admin.cancellationIdLabel', {
                                  idNumber: notice.idNumber,
                                })}
                              </p>
                              {notice.reason && (
                                <p className="whitespace-pre-wrap break-words">
                                  {t('shop.admin.cancellationReason', { reason: notice.reason })}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="text-base">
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
                        <p className="mt-2 text-sm text-ink-muted" data-testid="admin-order-notified">
                          {t('shop.admin.notifiedAt', {
                            date: dateFormatter.format(new Date(order.shippedNotifiedAt)),
                          })}
                        </p>
                      )}
                    </div>
                  </div>

                  <FulfillmentForm
                    referenceId={order.referenceId}
                    status={order.fulfillmentStatus}
                    carrier={order.carrier ?? null}
                    trackingNumber={order.trackingNumber ?? null}
                    updatedAtText={
                      order.fulfillmentUpdatedAt
                        ? t('shop.admin.updatedAt', {
                            date: dateFormatter.format(
                              new Date(order.fulfillmentUpdatedAt),
                            ),
                          })
                        : null
                    }
                  />
                </div>

                <div className="mt-4 rounded-lg border border-line-soft">
                  <div className="p-4">
                    <p className="text-base font-semibold text-ink">
                      {t('shop.admin.refundTitle')}
                    </p>
                    {order.refunds.length > 0 && (
                      <div className="mt-2 space-y-2 text-base text-ink">
                        <p className="font-medium" data-testid="admin-order-refund-total">
                          {t('shop.admin.refundedTotal', {
                            amount: formatCurrency(order.refundedTotal),
                          })}
                        </p>
                        <p className="text-sm font-semibold text-ink-muted">
                          {t('shop.admin.refundHistory')}
                        </p>
                        <ul className="space-y-2" data-testid="admin-order-refund-info">
                          {order.refunds.map((refund, index) => (
                            <li
                              key={`${refund.refundId}-${index}`}
                              className="space-y-0.5 border-t border-line-soft pt-2 first:border-t-0 first:pt-0"
                              data-testid="admin-order-refund-entry"
                            >
                              <p>
                                {t('shop.admin.refundAmount', {
                                  amount: formatCurrency(refund.amount),
                                })}
                              </p>
                              <div className="flex flex-wrap gap-x-2 text-sm text-ink-muted">
                                {refund.refundedAt && (
                                  <span>
                                    {t('shop.admin.refundedAt', {
                                      date: dateFormatter.format(new Date(refund.refundedAt)),
                                    })}
                                  </span>
                                )}
                                {refund.byEmail && (
                                  <span>
                                    {t('shop.admin.refundedBy', { email: refund.byEmail })}
                                  </span>
                                )}
                              </div>
                              {refund.status && (
                                <p className="text-sm text-ink-muted">
                                  {t('shop.admin.refundStatus', { status: refund.status })}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {order.remainingRefundable > 0 && (
                      <RefundForm
                        referenceId={order.referenceId}
                        attemptId={refundAttemptIds[order.referenceId] ?? ''}
                        remaining={order.remainingRefundable}
                      />
                    )}
                  </div>
                </div>

                <div className="border-t border-line-soft p-4">
                  <p className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
                    {t('shop.admin.history')}
                  </p>
                  {order.fulfillmentHistory.length === 0 ? (
                    <p className="mt-1 text-base text-ink-muted">{t('shop.admin.historyEmpty')}</p>
                  ) : (
                    <ol className="mt-2 space-y-1.5" data-testid="admin-order-history">
                      {order.fulfillmentHistory.map((event, index) => (
                        <li
                          key={`${event.at}-${index}`}
                          className="flex flex-wrap items-baseline gap-x-2 text-base text-ink"
                        >
                          <span className="font-medium">
                            {t(`shop.admin.statuses.${event.status}`)}
                          </span>
                          <span className="text-sm text-ink-muted" dir="ltr">
                            {dateFormatter.format(new Date(event.at))}
                          </span>
                          {event.byEmail && (
                            <span className="text-sm text-ink-muted">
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
    </AdminShell>
  )
}

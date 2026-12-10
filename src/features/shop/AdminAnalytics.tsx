'use client'

import { useTranslation } from 'react-i18next'
import { FaDownload } from 'react-icons/fa'
import { usePathname, useSearchParams } from '@/router'
import type { ShopAnalyticsSummary } from '@/server/shop/analytics'
import type { ShopOrderStats } from '@/server/shop/repo'
import { formatCurrency } from '@/lib/format'
import { SHOP_FULFILLMENT_STATUSES, type ShopFulfillmentStatus } from './fulfillment'
import { findShopDesign } from './product'

const RANGES = [7, 30, 90] as const

/** Status colours for the donut. Distinct in both themes and paired with text. */
const STATUS_COLOURS: Record<ShopFulfillmentStatus, string> = {
  unfulfilled: 'var(--admin-accent)',
  packed: '#e0a93a',
  shipped: '#2f9e6f',
}

function percent(numerator: number, denominator: number): string {
  if (denominator <= 0) return '-'
  return `${((numerator / denominator) * 100).toFixed(1)}%`
}

function csvCell(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`
}

/**
 * The shop dashboard. A KPI strip answers "how much and how many", the column
 * chart shows the daily shape, the donut splits fulfilment status, and the
 * funnel shows where visitors drop off. Every chart also states its numbers in
 * text, so nothing is chart-only.
 *
 * Counters and orders are separate reads: the counters carry views and bag
 * adds, the orders carry revenue and status. Both use the same window, chosen
 * with ordinary links so the range survives a reload.
 */
export function AdminAnalytics({
  summary,
  orderStats,
  productNames,
}: {
  summary: ShopAnalyticsSummary | null
  orderStats: ShopOrderStats | null
  productNames: Record<string, string>
}) {
  const { t, i18n } = useTranslation()
  const pathname = usePathname()
  const [params] = useSearchParams()
  const isEnglish = i18n.language.startsWith('en')
  const dateFormatter = new Intl.DateTimeFormat(isEnglish ? 'en-GB' : 'he-IL', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  })

  function rangeHref(days: number): string {
    const next = new URLSearchParams(params.toString())
    next.set('days', String(days))
    next.delete('page')
    return `${pathname}?${next.toString()}`
  }

  function exportCsv() {
    if (!summary) return
    const rows: Array<Array<string | number>> = [
      [t('shop.admin.analytics.title'), summary.since, summary.until, `${summary.days}d`],
      [],
      [t('shop.admin.analytics.revenue'), orderStats?.revenue ?? ''],
      [t('shop.admin.analytics.orders'), orderStats?.orders ?? ''],
      [t('shop.admin.analytics.averageOrderValue'), orderStats?.averageOrderValue ?? ''],
      [t('shop.admin.analytics.views'), summary.totals.product_view],
      [t('shop.admin.analytics.addToBag'), summary.totals.add_to_bag],
      [t('shop.admin.analytics.checkouts'), summary.totals.checkout_start],
      [t('shop.admin.analytics.purchases'), summary.totals.purchase],
      [],
      [t('shop.admin.analytics.conversionTitle')],
      [
        t('shop.admin.analytics.viewToBag'),
        percent(summary.totals.add_to_bag, summary.totals.product_view),
      ],
      [
        t('shop.admin.analytics.bagToPurchase'),
        percent(summary.totals.purchase, summary.totals.add_to_bag),
      ],
      [
        t('shop.admin.analytics.viewToPurchase'),
        percent(summary.totals.purchase, summary.totals.product_view),
      ],
      [],
      [t('shop.admin.analytics.statusTitle')],
      ...(orderStats
        ? SHOP_FULFILLMENT_STATUSES.map((status) => [
            t(`shop.admin.statuses.${status}`),
            orderStats.statusCounts[status],
          ])
        : []),
      [],
      [t('shop.admin.analytics.dailyTitle')],
      [t('shop.admin.analytics.day'), t('shop.admin.analytics.orders'), t('shop.admin.analytics.revenue')],
      ...(orderStats?.daily.map((row) => [row.day, row.orders, row.revenue]) ?? []),
      [],
      [
        t('shop.admin.analytics.design'),
        t('shop.admin.analytics.views'),
        t('shop.admin.analytics.addToBag'),
      ],
      ...summary.topDesigns.map((row) => [
        productNames[row.productId] ?? findShopDesign(row.productId)?.name ?? row.productId,
        row.views,
        row.addToBag,
      ]),
    ]
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
    // The BOM keeps Hebrew readable when the file opens in Excel.
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `shop-analytics-${summary.since}-${summary.until}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (!summary) {
    return (
      <section
        className="mt-6 rounded-xl border border-line-soft bg-surface-card p-5"
        data-testid="admin-analytics"
        data-state="unavailable"
      >
        <h2 className="text-base font-semibold text-ink">{t('shop.admin.analytics.title')}</h2>
        <p className="mt-2 text-sm text-ink-muted" role="status">
          {t('shop.admin.analytics.unavailable')}
        </p>
      </section>
    )
  }

  const metrics = [
    {
      key: 'revenue',
      value: orderStats ? formatCurrency(orderStats.revenue) : '-',
      hint: t('shop.admin.analytics.revenueHint'),
      testid: 'admin-analytics-revenue',
    },
    {
      key: 'orders',
      value: orderStats?.orders ?? '-',
      hint: t('shop.admin.analytics.ordersHint'),
      testid: 'admin-analytics-orders',
    },
    {
      key: 'averageOrderValue',
      value: orderStats ? formatCurrency(orderStats.averageOrderValue) : '-',
      hint: t('shop.admin.analytics.aovHint'),
      testid: 'admin-analytics-aov',
    },
    {
      key: 'views',
      value: summary.totals.product_view,
      hint: t('shop.admin.analytics.viewsHint'),
      testid: 'admin-analytics-views',
    },
  ] as const

  const funnelMax = Math.max(
    summary.totals.product_view,
    summary.totals.add_to_bag,
    summary.totals.checkout_start,
    summary.totals.purchase,
    1,
  )
  const topViews = summary.topDesigns.reduce((max, row) => Math.max(max, row.views), 0)
  const daily = orderStats?.daily ?? []
  const dailyMax = Math.max(1, ...daily.map((row) => row.revenue))
  const totalOrders = orderStats?.orders ?? 0
  const donutStops = (() => {
    if (!orderStats || totalOrders === 0) return 'var(--surface-soft)'
    let cursor = 0
    const stops: string[] = []
    for (const status of SHOP_FULFILLMENT_STATUSES) {
      const share = (orderStats.statusCounts[status] / totalOrders) * 100
      if (share <= 0) continue
      stops.push(`${STATUS_COLOURS[status]} ${cursor}% ${cursor + share}%`)
      cursor += share
    }
    return stops.length > 0 ? `conic-gradient(${stops.join(', ')})` : 'var(--surface-soft)'
  })()

  return (
    <section
      className="mt-6 rounded-xl border border-line-soft bg-surface-card p-5"
      data-testid="admin-analytics"
      data-state="ready"
      data-days={summary.days}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">{t('shop.admin.analytics.title')}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-ink-muted" dir="ltr">
            {dateFormatter.format(new Date(`${summary.since}T00:00:00Z`))} -{' '}
            {dateFormatter.format(new Date(`${summary.until}T00:00:00Z`))}
          </p>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-raised px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-soft"
            data-testid="admin-analytics-export"
          >
            <FaDownload className="h-3 w-3" aria-hidden />
            {t('shop.admin.analytics.exportCsv')}
          </button>
        </div>
      </div>
      <p className="mt-2 max-w-2xl text-xs leading-relaxed text-ink-muted">
        {t('shop.admin.analytics.intro', { days: summary.days })}
      </p>

      <nav
        className="mt-4 flex flex-wrap items-center gap-2"
        aria-label={t('shop.admin.analytics.rangeLabel')}
        data-testid="admin-analytics-range"
      >
        {RANGES.map((days) => {
          const active = summary.days === days
          return (
            <a
              key={days}
              href={rangeHref(days)}
              aria-current={active ? 'true' : undefined}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-ink bg-ink text-surface-card'
                  : 'border-line-strong bg-surface-card text-ink hover:bg-surface-soft'
              }`}
              data-testid={`admin-analytics-range-${days}`}
            >
              {t(`shop.admin.analytics.range${days}`)}
            </a>
          )
        })}
      </nav>

      {/* KPI strip: the four numbers an owner checks first. */}
      <dl className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map((metric) => (
          <div
            key={metric.key}
            className="rounded-lg border border-line-soft bg-surface-soft px-3 py-3"
            data-testid={metric.testid}
          >
            <dt className="text-xs text-ink-muted">{t(`shop.admin.analytics.${metric.key}`)}</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-ink">{metric.value}</dd>
            <p className="mt-0.5 text-[11px] text-ink-muted">{metric.hint}</p>
          </div>
        ))}
      </dl>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {/* Daily revenue: columns, with the same numbers in a collapsible table. */}
        <div
          className="rounded-lg border border-line-soft bg-surface-soft p-4"
          data-testid="admin-analytics-daily-chart"
        >
          <h3 className="text-sm font-semibold text-ink">
            {t('shop.admin.analytics.dailyTitle')}
          </h3>
          <p className="mt-1 text-xs text-ink-muted">{t('shop.admin.analytics.dailyIntro')}</p>
          {daily.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">{t('shop.admin.analytics.noActivity')}</p>
          ) : (
            <>
              <div
                className="mt-4 flex h-40 items-end gap-1"
                role="img"
                aria-label={t('shop.admin.analytics.dailyTitle')}
              >
                {daily.map((row) => {
                  const height = row.revenue <= 0 ? 3 : Math.max(6, (row.revenue / dailyMax) * 100)
                  return (
                    <span
                      key={row.day}
                      className="group relative flex-1 rounded-t bg-[var(--admin-accent)] transition-opacity hover:opacity-80"
                      style={{ height: `${height}%` }}
                      title={`${dateFormatter.format(new Date(`${row.day}T00:00:00Z`))} · ${formatCurrency(row.revenue)} · ${row.orders}`}
                    >
                      <span className="sr-only">
                        {`${row.day}: ${row.orders} ${t('shop.admin.analytics.orders')}, ${formatCurrency(row.revenue)}`}
                      </span>
                    </span>
                  )
                })}
              </div>
              <p className="mt-2 flex justify-between text-[11px] text-ink-muted" dir="ltr">
                <span>{dateFormatter.format(new Date(`${daily[0].day}T00:00:00Z`))}</span>
                <span>
                  {dateFormatter.format(new Date(`${daily[daily.length - 1].day}T00:00:00Z`))}
                </span>
              </p>
              <details className="mt-2 text-xs text-ink-muted">
                <summary className="cursor-pointer font-semibold text-ink">
                  {t('shop.admin.analytics.tableView')}
                </summary>
                <div className="mt-2 max-h-40 overflow-y-auto">
                  <table className="w-full border-collapse text-start">
                    <thead>
                      <tr className="text-ink-muted">
                        <th scope="col" className="py-1 text-start font-medium">
                          {t('shop.admin.analytics.day')}
                        </th>
                        <th scope="col" className="py-1 text-end font-medium">
                          {t('shop.admin.analytics.orders')}
                        </th>
                        <th scope="col" className="py-1 text-end font-medium">
                          {t('shop.admin.analytics.revenue')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {daily.map((row) => (
                        <tr key={row.day} className="border-t border-line-soft">
                          <td className="py-1" dir="ltr">
                            {row.day}
                          </td>
                          <td className="py-1 text-end tabular-nums">{row.orders}</td>
                          <td className="py-1 text-end tabular-nums">
                            {formatCurrency(row.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          )}
        </div>

        {/* Fulfilment donut: status split with a text legend. */}
        <div
          className="rounded-lg border border-line-soft bg-surface-soft p-4"
          data-testid="admin-analytics-status-chart"
        >
          <h3 className="text-sm font-semibold text-ink">
            {t('shop.admin.analytics.statusTitle')}
          </h3>
          <p className="mt-1 text-xs text-ink-muted">{t('shop.admin.analytics.statusIntro')}</p>
          <div className="mt-3 flex flex-wrap items-center gap-5">
            <div
              className="relative h-32 w-32 shrink-0 rounded-full"
              style={{ background: donutStops }}
              role="img"
              aria-label={t('shop.admin.analytics.statusTitle')}
            >
              <div className="absolute inset-[22%] flex flex-col items-center justify-center rounded-full bg-surface-soft text-center">
                <span className="text-lg font-bold tabular-nums text-ink">{totalOrders}</span>
                <span className="text-[10px] leading-tight text-ink-muted">
                  {t('shop.admin.analytics.orders')}
                </span>
              </div>
            </div>
            <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
              {SHOP_FULFILLMENT_STATUSES.map((status) => {
                const count = orderStats?.statusCounts[status] ?? 0
                return (
                  <li key={status} className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2 text-ink">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: STATUS_COLOURS[status] }}
                      />
                      <span className="truncate">{t(`shop.admin.statuses.${status}`)}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-ink-muted">
                      {count} · {percent(count, totalOrders)}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>

      <div
        className="mt-5 rounded-lg border border-line-soft bg-surface-soft p-4"
        data-testid="admin-analytics-funnel-chart"
      >
        <h3 className="text-sm font-semibold text-ink">
          {t('shop.admin.analytics.funnelTitle')}
        </h3>
        <p className="mt-1 text-xs text-ink-muted">
          {t('shop.admin.analytics.funnelIntro')}
        </p>
        <ul className="mt-3 grid gap-3">
          {(
            [
              { key: 'views', value: summary.totals.product_view },
              { key: 'addToBag', value: summary.totals.add_to_bag },
              { key: 'checkouts', value: summary.totals.checkout_start },
              { key: 'purchases', value: summary.totals.purchase },
            ] as const
          ).map((step) => (
            <li key={step.key}>
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="font-medium text-ink">
                  {t(`shop.admin.analytics.${step.key}`)}
                </span>
                <span className="tabular-nums text-ink-muted">{step.value}</span>
              </div>
              {/* The bar is decoration; the value above states the number. */}
              <div
                className="mt-1 h-2.5 overflow-hidden rounded-full bg-surface-card"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-[var(--admin-accent)]"
                  style={{ width: `${Math.round((step.value / funnelMax) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5" data-testid="admin-analytics-conversions">
        <h3 className="text-sm font-semibold text-ink">
          {t('shop.admin.analytics.conversionTitle')}
        </h3>
        <p className="mt-1 text-xs text-ink-muted">
          {t('shop.admin.analytics.conversionIntro')}
        </p>
        <dl className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              {
                key: 'viewToBag',
                value: percent(summary.totals.add_to_bag, summary.totals.product_view),
              },
              {
                key: 'bagToPurchase',
                value: percent(summary.totals.purchase, summary.totals.add_to_bag),
              },
              {
                key: 'viewToPurchase',
                value: percent(summary.totals.purchase, summary.totals.product_view),
              },
            ] as const
          ).map((row) => (
            <div
              key={row.key}
              className="rounded-lg border border-line-soft bg-surface-soft px-3 py-3"
              data-testid={`admin-analytics-${row.key}`}
            >
              <dt className="text-xs text-ink-muted">
                {t(`shop.admin.analytics.${row.key}`)}
              </dt>
              <dd className="mt-1 text-xl font-bold tabular-nums text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-5">
        <h3 className="text-sm font-semibold text-ink">
          {t('shop.admin.analytics.topDesigns')}
        </h3>
        {summary.topDesigns.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">{t('shop.admin.analytics.noActivity')}</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line-soft text-start text-xs text-ink-muted">
                  <th scope="col" className="py-2 pe-3 text-start font-medium">
                    {t('shop.admin.analytics.design')}
                  </th>
                  <th scope="col" className="px-3 py-2 text-end font-medium">
                    {t('shop.admin.analytics.views')}
                  </th>
                  <th scope="col" className="ps-3 py-2 text-end font-medium">
                    {t('shop.admin.analytics.addToBag')}
                  </th>
                </tr>
              </thead>
              <tbody data-testid="admin-analytics-top-designs">
                {summary.topDesigns.map((row) => (
                  <tr key={row.productId} className="border-b border-line-soft last:border-0">
                    <td className="py-2 pe-3 text-ink">
                      {productNames[row.productId] ??
                        findShopDesign(row.productId)?.name ??
                        row.productId}
                    </td>
                    <td className="px-3 py-2 text-end tabular-nums text-ink">
                      <span className="block">{row.views}</span>
                      <span
                        className="ms-auto mt-1 block h-1 w-24 max-w-full overflow-hidden rounded-full bg-surface-soft"
                        aria-hidden="true"
                      >
                        <span
                          className="block h-full rounded-full bg-[var(--admin-accent)]"
                          style={{
                            width: `${topViews === 0 ? 0 : Math.round((row.views / topViews) * 100)}%`,
                          }}
                        />
                      </span>
                    </td>
                    <td className="ps-3 py-2 text-end tabular-nums text-ink">
                      {row.addToBag}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

'use client'

import { useTranslation } from 'react-i18next'
import { FaDownload } from 'react-icons/fa'
import { usePathname, useSearchParams } from '@/router'
import type { ShopAnalyticsSummary } from '@/server/shop/analytics'
import { findShopDesign } from './product'

const RANGES = [7, 30, 90] as const

function percent(numerator: number, denominator: number): string {
  if (denominator <= 0) return '-'
  return `${((numerator / denominator) * 100).toFixed(1)}%`
}

function csvCell(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`
}

/**
 * Aggregate shop activity for the admin. It renders counts only: the query
 * never reads orders, buyers or visitor identifiers, and the panel says so.
 * Dates are UTC because the counters use UTC day buckets.
 *
 * The 7/30/90 selector is a normal link, so the chosen range survives a reload
 * and can be bookmarked. Conversion rates are derived from the same totals;
 * CSV export writes exactly the range currently shown.
 */
export function AdminAnalytics({
  summary,
  productNames,
}: {
  summary: ShopAnalyticsSummary | null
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
      [t('shop.admin.analytics.rangeLabel'), summary.since, summary.until],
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

  const stats = [
    { key: 'views', value: summary.totals.product_view, testid: 'admin-analytics-views' },
    { key: 'addToBag', value: summary.totals.add_to_bag, testid: 'admin-analytics-add-to-bag' },
    {
      key: 'checkouts',
      value: summary.totals.checkout_start,
      testid: 'admin-analytics-checkouts',
    },
    { key: 'purchases', value: summary.totals.purchase, testid: 'admin-analytics-purchases' },
  ] as const

  const conversions = [
    {
      key: 'viewToBag',
      value: percent(summary.totals.add_to_bag, summary.totals.product_view),
      testid: 'admin-analytics-view-to-bag',
    },
    {
      key: 'bagToPurchase',
      value: percent(summary.totals.purchase, summary.totals.add_to_bag),
      testid: 'admin-analytics-bag-to-purchase',
    },
    {
      key: 'viewToPurchase',
      value: percent(summary.totals.purchase, summary.totals.product_view),
      testid: 'admin-analytics-view-to-purchase',
    },
  ] as const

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

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.key}
            className="rounded-lg border border-line-soft bg-surface-soft px-3 py-3"
            data-testid={stat.testid}
          >
            <dt className="text-xs text-ink-muted">{t(`shop.admin.analytics.${stat.key}`)}</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-ink">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-5" data-testid="admin-analytics-conversions">
        <h3 className="text-sm font-semibold text-ink">
          {t('shop.admin.analytics.conversionTitle')}
        </h3>
        <p className="mt-1 text-xs text-ink-muted">
          {t('shop.admin.analytics.conversionIntro')}
        </p>
        <dl className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {conversions.map((row) => (
            <div
              key={row.key}
              className="rounded-lg border border-line-soft bg-surface-soft px-3 py-3"
              data-testid={row.testid}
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
                  <th scope="col" className="py-2 px-3 text-end font-medium">
                    {t('shop.admin.analytics.views')}
                  </th>
                  <th scope="col" className="py-2 ps-3 text-end font-medium">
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
                    <td className="py-2 px-3 text-end tabular-nums text-ink">{row.views}</td>
                    <td className="py-2 ps-3 text-end tabular-nums text-ink">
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

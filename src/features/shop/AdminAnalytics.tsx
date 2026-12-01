'use client'

import { useTranslation } from 'react-i18next'
import type { ShopAnalyticsSummary } from '@/server/shop/analytics'
import { findShopDesign } from './product'

/**
 * Aggregate shop activity for the admin. It renders counts only: the query
 * never reads orders, buyers or visitor identifiers, and the panel says so.
 * Dates are UTC because the counters use UTC day buckets.
 */
export function AdminAnalytics({ summary }: { summary: ShopAnalyticsSummary | null }) {
  const { t, i18n } = useTranslation()
  const isEnglish = i18n.language.startsWith('en')
  const dateFormatter = new Intl.DateTimeFormat(isEnglish ? 'en-GB' : 'he-IL', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  })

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

  return (
    <section
      className="mt-6 rounded-xl border border-line-soft bg-surface-card p-5"
      data-testid="admin-analytics"
      data-state="ready"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-ink">{t('shop.admin.analytics.title')}</h2>
        <p className="text-xs text-ink-muted" dir="ltr">
          {dateFormatter.format(new Date(`${summary.since}T00:00:00Z`))} -{' '}
          {dateFormatter.format(new Date(`${summary.until}T00:00:00Z`))}
        </p>
      </div>
      <p className="mt-2 max-w-2xl text-xs leading-relaxed text-ink-muted">
        {t('shop.admin.analytics.intro', { days: summary.days })}
      </p>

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
                      {findShopDesign(row.productId)?.name ?? row.productId}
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

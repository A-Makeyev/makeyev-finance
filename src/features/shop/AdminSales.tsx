'use client'

import { useTranslation } from 'react-i18next'
import type { ShopAnalyticsSummary } from '@/server/shop/analytics'
import type { ShopOrderStats } from '@/server/shop/repo'
import { AdminShell } from './AdminShell'
import { AdminAnalytics } from './AdminAnalytics'

/**
 * The sales page: the same dashboard the orders page used to carry, now with
 * its own entry in the admin rail, so an owner looking for revenue and graphs
 * does not have to know they live above the order list.
 */
export function AdminSales({
  summary,
  orderStats,
  productNames,
}: {
  summary: ShopAnalyticsSummary | null
  orderStats: ShopOrderStats | null
  productNames: Record<string, string>
}) {
  const { t } = useTranslation()

  return (
    <AdminShell active="analytics">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-sales-title">
          {t('shop.admin.analytics.pageTitle')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          {t('shop.admin.analytics.pageIntro')}
        </p>
      </div>

      <AdminAnalytics
        summary={summary}
        orderStats={orderStats}
        productNames={productNames}
      />
    </AdminShell>
  )
}

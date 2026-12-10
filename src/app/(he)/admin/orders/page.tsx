import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminOrders } from '@/features/shop/AdminOrders'
import { toAdminOrderViews } from '@/features/shop/adminOrder'
import { requireAdminSession } from '@/server/auth/admin'
import { getShopOrderStats, searchPaidShopOrders } from '@/server/shop/repo'
import { parseAdminOrderSearch } from '@/server/shop/orderSearch'
import { getAdminProductDocs } from '@/server/shop/products'
import {
  getShopAnalyticsSummary,
  parseAnalyticsDays,
} from '@/server/shop/analytics'
import { he } from '@/i18n/he'

export const metadata: Metadata = {
  title: he.translation.shop.admin.metaTitle,
  robots: { index: false, follow: false },
}

/** Reads the request's session, so it is never prerendered at build time. */
export const dynamic = 'force-dynamic'

/** Admin-only fulfilment list. The page check and the action's own check are both real gates. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[]
    status?: string | string[]
    page?: string | string[]
    days?: string | string[]
  }>
}) {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/login?next=/admin/orders' : '/client')
  }

  const resolvedSearch = await searchParams
  const search = parseAdminOrderSearch(resolvedSearch)
  const analyticsDays = parseAnalyticsDays(resolvedSearch.days)
  const result = await searchPaidShopOrders({
    query: search.query,
    status: search.status,
    page: search.page,
  })
  const orders = toAdminOrderViews(result.orders)
  const productDocs = await getAdminProductDocs().catch(() => [])
  const productNames = Object.fromEntries(
    productDocs.map((product) => [product.slug, product.name]),
  )
  const analytics = await getShopAnalyticsSummary(analyticsDays).catch((error: unknown) => {
    console.error(
      `[shop] admin analytics lookup failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return null
  })
  // The order-side dashboard shares the analytics window, so both halves
  // describe the same dates. A failure here must not hide the order list.
  const analyticsWindow = analytics ?? {
    since: new Date(Date.now() - (analyticsDays - 1) * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10),
    until: new Date().toISOString().slice(0, 10),
  }
  const orderStats = await getShopOrderStats(analyticsWindow.since, analyticsWindow.until).catch(
    (error: unknown) => {
      console.error(
        `[shop] admin order stats failed: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      )
      return null
    },
  )

  return (
    <LocaleShell>
      <AdminOrders
        orders={orders}
        search={{ query: search.query, status: search.status }}
        page={result.page}
        total={result.total}
        pageSize={result.pageSize}
        analytics={analytics}
        orderStats={orderStats}
        productNames={productNames}
      />
    </LocaleShell>
  )
}

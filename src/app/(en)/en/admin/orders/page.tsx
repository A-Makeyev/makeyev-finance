import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminOrders } from '@/features/shop/AdminOrders'
import { toAdminOrderViews } from '@/features/shop/adminOrder'
import { requireAdminSession } from '@/server/auth/admin'
import { searchPaidShopOrders } from '@/server/shop/repo'
import { parseAdminOrderSearch } from '@/server/shop/orderSearch'
import { getStockSnapshot } from '@/server/shop/stock'
import { getShopAnalyticsSummary } from '@/server/shop/analytics'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.admin.metaTitle,
  robots: { index: false, follow: false },
}

/** Reads the request's session, so it is never prerendered at build time. */
export const dynamic = 'force-dynamic'

/** Admin-only fulfilment list (English mirror). */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[]
    status?: string | string[]
    page?: string | string[]
  }>
}) {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/en/login?next=/admin/orders' : '/en/client')
  }

  const search = parseAdminOrderSearch(await searchParams)
  const result = await searchPaidShopOrders({
    query: search.query,
    status: search.status,
    page: search.page,
  })
  const orders = toAdminOrderViews(result.orders)
  // A stock read failure must not take the order list down with it.
  const stock = await getStockSnapshot().catch((error: unknown) => {
    console.error(
      `[shop] admin stock lookup failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return null
  })
  const analytics = await getShopAnalyticsSummary(7).catch((error: unknown) => {
    console.error(
      `[shop] admin analytics lookup failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return null
  })

  return (
    <LocaleShell>
      <AdminOrders
        orders={orders}
        stock={stock}
        search={{ query: search.query, status: search.status }}
        page={result.page}
        total={result.total}
        pageSize={result.pageSize}
        analytics={analytics}
      />
    </LocaleShell>
  )
}

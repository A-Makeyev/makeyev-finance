import type { Metadata } from 'next'
import { randomUUID } from 'node:crypto'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminOrders } from '@/features/shop/AdminOrders'
import { toAdminOrderViews } from '@/features/shop/adminOrder'
import { requireAdminSession } from '@/server/auth/admin'
import { searchPaidShopOrders } from '@/server/shop/repo'
import { parseAdminOrderSearch } from '@/server/shop/orderSearch'
import { getAdminProductDocs } from '@/server/shop/products'
import { canSendMail } from '@/server/mail/config'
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
  }>
}) {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/login?next=/admin/orders' : '/client')
  }

  const resolvedSearch = await searchParams
  const search = parseAdminOrderSearch(resolvedSearch)
  const result = await searchPaidShopOrders({
    query: search.query,
    status: search.status,
    page: search.page,
  })
  const orders = toAdminOrderViews(result.orders)
  const refundAttemptIds = Object.fromEntries(
    orders.map((order) => [order.referenceId, randomUUID()]),
  )
  const productDocs = await getAdminProductDocs().catch(() => [])
  const productNames = Object.fromEntries(
    productDocs.map((product) => [product.slug, product.name]),
  )
  return (
    <LocaleShell>
      <AdminOrders
        orders={orders}
        search={{ query: search.query, status: search.status }}
        page={result.page}
        total={result.total}
        pageSize={result.pageSize}
        productNames={productNames}
        mailConfigured={canSendMail()}
        refundAttemptIds={refundAttemptIds}
        now={Date.now()}
      />
    </LocaleShell>
  )
}

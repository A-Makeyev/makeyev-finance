import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminOrders } from '@/features/shop/AdminOrders'
import { toAdminOrderViews } from '@/features/shop/adminOrder'
import { requireAdminSession } from '@/server/auth/admin'
import { listPaidShopOrders } from '@/server/shop/repo'
import { getStockSnapshot } from '@/server/shop/stock'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.admin.metaTitle,
  robots: { index: false, follow: false },
}

/** Reads the request's session, so it is never prerendered at build time. */
export const dynamic = 'force-dynamic'

/** Admin-only fulfilment list (English mirror). */
export default async function Page() {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/en/login?next=/admin/orders' : '/en/client')
  }

  const orders = toAdminOrderViews(await listPaidShopOrders())
  // A stock read failure must not take the order list down with it.
  const stock = await getStockSnapshot().catch((error: unknown) => {
    console.error(
      `[shop] admin stock lookup failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return null
  })

  return (
    <LocaleShell>
      <AdminOrders orders={orders} stock={stock} />
    </LocaleShell>
  )
}

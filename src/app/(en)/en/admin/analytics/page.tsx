import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminSales } from '@/features/shop/AdminSales'
import { requireAdminSession } from '@/server/auth/admin'
import { getShopOrderStats } from '@/server/shop/repo'
import { getAdminProductDocs } from '@/server/shop/products'
import {
  getShopAnalyticsSummary,
  parseAnalyticsDays,
} from '@/server/shop/analytics'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.admin.metaTitle,
  robots: { index: false, follow: false },
}

/** Reads the request's session, so it is never prerendered at build time. */
export const dynamic = 'force-dynamic'

/** Admin-only sales dashboard. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ days?: string | string[] }>
}) {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/en/login?next=/en/admin/analytics' : '/en/client')
  }

  const resolvedSearch = await searchParams
  const days = parseAnalyticsDays(resolvedSearch.days)
  const productDocs = await getAdminProductDocs().catch(() => [])
  const productNames = Object.fromEntries(
    productDocs.map((product) => [product.slug, product.name]),
  )
  const analytics = await getShopAnalyticsSummary(days).catch((error: unknown) => {
    console.error(
      `[shop] admin analytics lookup failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return null
  })
  const range = analytics ?? {
    since: new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10),
    until: new Date().toISOString().slice(0, 10),
  }
  const orderStats = await getShopOrderStats(range.since, range.until).catch(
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
      <AdminSales
        summary={analytics}
        orderStats={orderStats}
        productNames={productNames}
      />
    </LocaleShell>
  )
}

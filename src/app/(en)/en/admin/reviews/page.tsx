import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminReviews } from '@/features/shop/AdminReviews'
import { isShopReviewStatus } from '@/features/shop/reviews'
import { requireAdminSession } from '@/server/auth/admin'
import { getAdminProductDocs } from '@/server/shop/products'
import { listAdminShopReviews } from '@/server/shop/reviews'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.admin.reviews.metaTitle,
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>
}) {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/en/login?next=/admin/reviews' : '/en/client')
  }

  const resolved = await searchParams
  const status = isShopReviewStatus(resolved.status) ? resolved.status : null
  const reviews = await listAdminShopReviews(status).catch((error: unknown) => {
    console.error(
      `[shop] admin review lookup failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return []
  })
  const productDocs = await getAdminProductDocs().catch(() => [])
  const productNames = Object.fromEntries(
    productDocs.map((product) => [product.slug, product.name]),
  )

  return (
    <LocaleShell>
      <AdminReviews reviews={reviews} status={status} productNames={productNames} />
    </LocaleShell>
  )
}

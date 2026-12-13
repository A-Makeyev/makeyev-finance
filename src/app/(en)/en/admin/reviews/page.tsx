import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminReviews } from '@/features/shop/AdminReviews'
import { isShopReviewStatus } from '@/features/shop/reviews'
import { requireAdminSession } from '@/server/auth/admin'
import { getAdminProductDocs } from '@/server/shop/products'
import {
  getAdminShopReviewStatusCounts,
  listAdminShopReviews,
} from '@/server/shop/reviews'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.admin.reviews.metaTitle,
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string | string[]
    product?: string | string[]
    photos?: string | string[]
    page?: string | string[]
  }>
}) {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/en/login?next=/admin/reviews' : '/en/client')
  }

  const resolved = await searchParams
  const status = isShopReviewStatus(resolved.status) ? resolved.status : null
  const pageValue = Array.isArray(resolved.page) ? resolved.page[0] : resolved.page
  const page = Math.max(1, Number.parseInt(pageValue ?? '1', 10) || 1)
  const productDocs = await getAdminProductDocs().catch(() => [])
  const productNames = Object.fromEntries(
    productDocs.map((product) => [product.slug, product.name]),
  )
  // First gallery photo per design, so each review card shows the shirt it is
  // about instead of a wall of text.
  const productImages = Object.fromEntries(
    productDocs.map((product) => [product.slug, product.gallery[0] ?? '']),
  )
  const rawProduct = Array.isArray(resolved.product) ? resolved.product[0] : resolved.product
  // Only a real design can scope the list; an unknown slug widens it back to all.
  const productId = rawProduct && productNames[rawProduct] ? rawProduct : null
  const rawPhotos = Array.isArray(resolved.photos) ? resolved.photos[0] : resolved.photos
  const hasPhotos = rawPhotos === '1'
  const statusCounts = await getAdminShopReviewStatusCounts().catch(() => ({
    published: 0,
    hidden: 0,
    deleted: 0,
  }))
  const result = await listAdminShopReviews(status, {
    productId,
    page,
    hasPhotos,
  }).catch(
    (error: unknown) => {
      console.error(
        `[shop] admin review lookup failed: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      )
      return { reviews: [], total: 0, page: 1, pageSize: 20 }
    },
  )

  return (
    <LocaleShell>
      <AdminReviews
        reviews={result.reviews}
        status={status}
        productId={productId}
        hasPhotos={hasPhotos}
        page={result.page}
        total={result.total}
        pageSize={result.pageSize}
        productNames={productNames}
        productImages={productImages}
        statusCounts={statusCounts}
      />
    </LocaleShell>
  )
}

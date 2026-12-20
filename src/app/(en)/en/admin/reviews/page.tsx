import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminReviews } from '@/features/shop/AdminReviews'
import {
  isShopReviewStatus,
  MAX_ADMIN_REVIEW_QUERY_LENGTH,
} from '@/features/shop/reviews'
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
    rating?: string | string[]
    sort?: string | string[]
    q?: string | string[]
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
  const rawRating = Array.isArray(resolved.rating) ? resolved.rating[0] : resolved.rating
  const parsedRating = Number.parseInt(rawRating ?? '', 10)
  const rating = parsedRating >= 1 && parsedRating <= 5 ? parsedRating : null
  const rawSort = Array.isArray(resolved.sort) ? resolved.sort[0] : resolved.sort
  const sort = rawSort === 'likes' || rawSort === 'dislikes' ? rawSort : null
  const rawQuery = Array.isArray(resolved.q) ? resolved.q[0] : resolved.q
  const query = (rawQuery ?? '').trim().slice(0, MAX_ADMIN_REVIEW_QUERY_LENGTH)
  // The design name is not stored on the review, so match it against the
  // catalogue first and pass the matching slugs to the review query.
  const needle = query.toLowerCase()
  const queryProductIds =
    needle === ''
      ? undefined
      : productDocs
          .filter(
            (product) =>
              product.name.toLowerCase().includes(needle) ||
              product.slug.toLowerCase().includes(needle),
          )
          .map((product) => product.slug)
  const statusCounts = await getAdminShopReviewStatusCounts().catch(() => ({
    published: 0,
    hidden: 0,
    deleted: 0,
  }))
  const result = await listAdminShopReviews(status, {
    productId,
    page,
    hasPhotos,
    rating,
    sort: sort ?? undefined,
    query,
    queryProductIds,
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
        rating={rating}
        sort={sort}
        query={query}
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

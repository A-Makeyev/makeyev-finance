'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FaStar, FaThumbsDown, FaThumbsUp } from 'react-icons/fa'
import { Link, usePathname, useRouter } from '@/router'
import { AdminShell, AdminStatGrid } from './AdminShell'
import { FadeList } from '@/components/ui/Fade'
import {
  ConfirmModerationForm,
  ModerationActionForm,
} from './ModerationControls'
import {
  deleteShopReviewAction,
  hideShopReviewAction,
  unhideShopReviewAction,
} from '@/server/shop/adminActions'
import {
  MAX_ADMIN_REVIEW_QUERY_LENGTH,
  SHOP_REVIEW_STATUSES,
  type ShopReviewStatus,
} from './reviews'
import type { ShopReviewAdminItem } from '@/server/shop/reviews'
import { ShopImage } from './ShopImage'
import { ShopStars } from './ShopReviews'
import { ReviewPhotos } from './ReviewPhotos'

const SECONDARY_BUTTON =
  'inline-flex rounded-lg border border-line-strong px-3.5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft'

/**
 * Admin moderation list for buyer reviews. Actions re-check the admin role.
 * The list is paginated and can be narrowed to one design, so a shop with
 * hundreds of reviews still opens quickly and one product's feedback can be
 * read together instead of scrolling the whole history.
 */
export function AdminReviews({
  reviews,
  status,
  productId,
  hasPhotos,
  rating,
  sort,
  query,
  page,
  total,
  pageSize,
  productNames,
  productImages,
  statusCounts,
}: {
  reviews: ShopReviewAdminItem[]
  status: ShopReviewStatus | null
  productId: string | null
  hasPhotos: boolean
  rating: number | null
  sort: 'likes' | 'dislikes' | null
  query: string
  page: number
  total: number
  pageSize: number
  productNames: Record<string, string>
  /** First gallery photo per design, shown on each review card. */
  productImages: Record<string, string>
  /** Totals per status, shown as the same summary cards the products page uses. */
  statusCounts: Record<ShopReviewStatus, number>
}) {
  const { t, i18n } = useTranslation()
  const pathname = usePathname()
  const router = useRouter()
  const isEnglish = i18n.language.startsWith('en')
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const dateFormatter = new Intl.DateTimeFormat(isEnglish ? 'en-GB' : 'he-IL', {
    // The Hebrew short form is numeric (26.11.2026). A medium form mixes a
    // Hebrew month name into a date followed by a time, and the bidi algorithm
    // reorders the comma and year around it.
    dateStyle: isEnglish ? 'medium' : 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Jerusalem',
  })
  const [queryInput, setQueryInput] = useState(query)

  // Keep the latest router and filters in refs: the adapter returns a new
  // object every render, and the debounced navigation must keep filters set
  // after the timer started. The effect depends only on the typed query.
  const routerRef = useRef(router)
  routerRef.current = router
  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname
  const filtersRef = useRef({ status, productId, hasPhotos, rating, sort })
  filtersRef.current = { status, productId, hasPhotos, rating, sort }
  const didMount = useRef(false)

  // The search applies while the admin types, without a submit button. Every
  // change returns to the first page, and the other filters stay in the URL.
  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true
      return
    }
    const timer = setTimeout(() => {
      const params = new URLSearchParams()
      const trimmed = queryInput.trim()
      const latest = filtersRef.current
      if (trimmed !== '') params.set('q', trimmed)
      if (latest.status !== null) params.set('status', latest.status)
      if (latest.productId !== null) params.set('product', latest.productId)
      if (latest.hasPhotos) params.set('photos', '1')
      if (latest.rating !== null) params.set('rating', String(latest.rating))
      if (latest.sort !== null) params.set('sort', latest.sort)
      const queryString = params.toString()
      routerRef.current.replace(
        queryString === ''
          ? pathnameRef.current
          : `${pathnameRef.current}?${queryString}`,
      )
    }, 350)
    return () => clearTimeout(timer)
  }, [queryInput])

  function pageHref(target: number): string {
    const params = new URLSearchParams()
    if (query !== '') params.set('q', query)
    if (status !== null) params.set('status', status)
    if (productId !== null) params.set('product', productId)
    if (hasPhotos) params.set('photos', '1')
    if (rating !== null) params.set('rating', String(rating))
    if (sort !== null) params.set('sort', sort)
    if (target > 1) params.set('page', String(target))
    const queryString = params.toString()
    return queryString === '' ? pathname : `${pathname}?${queryString}`
  }

  /** A status tab's link, keeping the product and photo filters. */
  function statusHref(next: ShopReviewStatus | null): string {
    const params = new URLSearchParams()
    if (query !== '') params.set('q', query)
    if (next !== null) params.set('status', next)
    if (productId !== null) params.set('product', productId)
    if (hasPhotos) params.set('photos', '1')
    if (rating !== null) params.set('rating', String(rating))
    if (sort !== null) params.set('sort', sort)
    const queryString = params.toString()
    return queryString === '' ? pathname : `${pathname}?${queryString}`
  }

  /** A star-rating filter or sort link, keeping every other active filter. */
  function filterHref(changes: {
    rating?: number | null
    sort?: 'likes' | 'dislikes' | null
  }): string {
    const params = new URLSearchParams()
    if (query !== '') params.set('q', query)
    if (status !== null) params.set('status', status)
    if (productId !== null) params.set('product', productId)
    if (hasPhotos) params.set('photos', '1')
    const nextRating = changes.rating === undefined ? rating : changes.rating
    const nextSort = changes.sort === undefined ? sort : changes.sort
    if (nextRating !== null) params.set('rating', String(nextRating))
    if (nextSort !== null) params.set('sort', nextSort)
    const queryString = params.toString()
    return queryString === '' ? pathname : `${pathname}?${queryString}`
  }

  const statusTabs: Array<{ key: ShopReviewStatus | null; label: string; count: number }> = [
    {
      key: null,
      label: t('shop.admin.reviews.allStatuses'),
      count: statusCounts.published + statusCounts.hidden + statusCounts.deleted,
    },
    ...SHOP_REVIEW_STATUSES.map((option) => ({
      key: option,
      label: t(`shop.admin.reviews.statuses.${option}`),
      count: statusCounts[option],
    })),
  ]

  return (
    <AdminShell active="reviews">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-reviews-title">
          {t('shop.admin.reviews.title')}
        </h1>
      </div>

      <div className="mt-5" data-testid="admin-reviews-stats">
        <AdminStatGrid
          stats={[
            {
              label: t('shop.admin.stats.publishedReviews'),
              value: statusCounts.published,
              testid: 'admin-stat-published-reviews',
            },
            {
              label: t('shop.admin.stats.hiddenReviews'),
              value: statusCounts.hidden,
              testid: 'admin-stat-hidden-reviews',
            },
            {
              label: t('shop.admin.stats.deletedReviews'),
              value: statusCounts.deleted,
              testid: 'admin-stat-deleted-reviews',
            },
          ]}
        />
      </div>

      {/* Status filters as pill tabs with their counts, the same control the
          products list uses. They sit directly under the stats, since the
          product/photo filter card was removed. */}
      <div className="mt-5 flex flex-wrap gap-2" data-testid="admin-reviews-tabs">
        {statusTabs.map((option) => {
          const selected = status === option.key
          return (
            <Link
              key={option.key ?? 'all'}
              to={statusHref(option.key)}
              aria-current={selected ? 'page' : undefined}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                selected
                  ? 'border-ink bg-ink text-surface-page'
                  : 'border-line-strong text-ink hover:bg-surface-soft'
              }`}
              data-testid={`admin-reviews-tab-${option.key ?? 'all'}`}
            >
              {option.label} ({option.count})
            </Link>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="block w-full text-xs text-ink-muted sm:w-[calc(50%-0.375rem)] xl:w-[calc(33.333%-0.5rem)]">
          <span className="mb-1 block font-medium">
            {t('shop.admin.reviews.searchLabel')}
          </span>
          <input
            type="search"
            name="q"
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
            maxLength={MAX_ADMIN_REVIEW_QUERY_LENGTH}
            placeholder={t('shop.admin.reviews.searchPlaceholder')}
            className="w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
            data-testid="admin-reviews-search"
          />
        </label>
        {queryInput !== '' && (
          <button
            type="button"
            onClick={() => setQueryInput('')}
            className="pb-2 text-sm font-semibold text-ink underline underline-offset-4 hover:text-ink-muted"
            data-testid="admin-reviews-search-clear"
          >
            {t('shop.admin.reviews.clearSearch')}
          </button>
        )}
      </div>

      <div
        className="mt-4 flex flex-wrap items-center gap-2"
        data-testid="admin-reviews-rating-filters"
      >
        <Link
          to={filterHref({ rating: null })}
          aria-current={rating === null ? 'page' : undefined}
          className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
            rating === null
              ? 'border-ink bg-ink text-surface-page'
              : 'border-line-strong text-ink hover:bg-surface-soft'
          }`}
          data-testid="admin-reviews-rating-all"
        >
          {t('shop.admin.reviews.allRatings')}
        </Link>
        {[5, 4, 3, 2, 1].map((star) => {
          const active = rating === star
          return (
            <Link
              key={star}
              to={filterHref({ rating: active ? null : star })}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-ink bg-ink text-surface-page'
                  : 'border-line-strong text-ink hover:bg-surface-soft'
              }`}
              data-testid={`admin-reviews-rating-${star}`}
            >
              <FaStar className="h-3 w-3" aria-hidden />
              {t('shop.admin.reviews.starOption', { count: star })}
            </Link>
          )
        })}
      </div>

      <div
        className="mt-2 flex flex-wrap items-center gap-2"
        data-testid="admin-reviews-sort"
      >
        <span className="text-xs font-medium text-ink-muted">
          {t('shop.admin.reviews.sortLabel')}:
        </span>
        {(
          [
            { key: null, label: t('shop.admin.reviews.sortNewest') },
            { key: 'likes' as const, label: t('shop.admin.reviews.sortLikes') },
            { key: 'dislikes' as const, label: t('shop.admin.reviews.sortDislikes') },
          ]
        ).map((option) => {
          const active = sort === option.key
          return (
            <Link
              key={option.key ?? 'newest'}
              to={filterHref({ sort: option.key })}
              aria-current={active ? 'page' : undefined}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-ink bg-ink text-surface-page'
                  : 'border-line-strong text-ink hover:bg-surface-soft'
              }`}
              data-testid={`admin-reviews-sort-${option.key ?? 'newest'}`}
            >
              {option.label}
            </Link>
          )
        })}
      </div>

      <h2 className="mt-7 text-lg font-semibold text-ink">
        {t('shop.admin.reviews.count', { count: total })}
      </h2>

      {/* Two cards per row from the phone width up, so the list stays short. */}
      {reviews.length === 0 ? (
        <p
          className="mt-3 rounded-xl border border-line-soft bg-surface-card px-5 py-6 text-sm text-ink-muted"
          data-testid="admin-reviews-empty"
        >
          {query !== ''
            ? t('shop.admin.reviews.noMatches')
            : t('shop.admin.reviews.empty')}
        </p>
      ) : (
        <FadeList
          items={reviews}
          keyOf={(review) => review.id}
          className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
          testId="admin-reviews"
          itemClassName={(review) =>
            `flex h-full min-w-0 flex-col rounded-xl border border-line-soft p-4 ${
              review.status === 'deleted' ? 'bg-surface-soft' : 'bg-surface-card'
            }`
          }
          itemProps={(review) => ({
            'data-testid': 'admin-review',
            'data-status': review.status,
          })}
          render={(review) => {
            const image = productImages[review.productId] ?? ''
            return (
              <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  {/* The shirt the review is about, so the list reads as
                      products and not as a wall of text. */}
                  {image !== '' && (
                    <span
                      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line-soft bg-surface-soft"
                      data-testid="admin-review-image"
                    >
                      <ShopImage
                        src={image}
                        alt=""
                        fill
                        sizes="64px"
                        className="object-contain p-1"
                      />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {productNames[review.productId] || review.productId}
                    </p>
                    <p className="mt-1 text-sm text-ink-muted">
                      {t('shop.admin.reviews.buyer')}: {review.userName}
                    </p>
                  </div>
                </div>
                <span
                  className="rounded-full border border-line-strong bg-surface-soft px-3 py-1 text-xs font-semibold text-ink"
                  data-testid="admin-review-status"
                >
                  {t(`shop.admin.reviews.statuses.${review.status}`)}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <ShopStars value={review.rating} className="h-3.5 w-3.5" />
                <span className="text-sm font-semibold text-ink">{review.rating}/5</span>
                <span className="text-xs text-ink-muted">
                  {dateFormatter.format(new Date(review.createdAt))}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                <span
                  className="inline-flex items-center gap-1.5 tabular-nums"
                  data-testid="admin-review-likes"
                >
                  <FaThumbsUp className="h-3 w-3" aria-hidden />
                  {review.likes} {t('shop.admin.reviews.likes')}
                </span>
                <span
                  className="inline-flex items-center gap-1.5 tabular-nums"
                  data-testid="admin-review-dislikes"
                >
                  <FaThumbsDown className="h-3 w-3" aria-hidden />
                  {review.dislikes} {t('shop.admin.reviews.dislikes')}
                </span>
              </div>

              {review.title && (
                <h3 className="mt-3 text-base font-semibold text-ink">{review.title}</h3>
              )}
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-muted">
                {review.body || t('shop.admin.reviews.noText')}
              </p>

              <ReviewPhotos
                photos={review.photos}
                testId="admin-review-photos"
                imageClassName="h-20 w-20 object-cover"
              />

              {review.hiddenBy && (
                <p className="mt-3 text-xs text-ink-muted">
                  {t('shop.admin.reviews.hiddenBy')}: {review.hiddenBy}
                  {review.hiddenReason ? ` · ${review.hiddenReason}` : ''}
                </p>
              )}

              <div className="mt-auto flex flex-wrap items-start gap-3 pt-4">
                {review.status === 'published' && (
                  <ModerationActionForm
                    action={hideShopReviewAction}
                    id={review.id}
                    label={t('shop.admin.reviews.hide')}
                    buttonClassName={SECONDARY_BUTTON}
                    errorPrefix="shop.admin.reviews.actionErrors"
                    errorTestId="admin-review-hide-error"
                  />
                )}

                {review.status === 'hidden' && review.hiddenBy !== 'system:refund' && (
                  <ModerationActionForm
                    action={unhideShopReviewAction}
                    id={review.id}
                    label={t('shop.admin.reviews.unhide')}
                    buttonClassName={SECONDARY_BUTTON}
                    buttonTestId="admin-review-unhide"
                    errorPrefix="shop.admin.reviews.actionErrors"
                    errorTestId="admin-review-unhide-error"
                  />
                )}

                {review.status !== 'deleted' && (
                  <ConfirmModerationForm
                    action={deleteShopReviewAction}
                    id={review.id}
                    confirmTitle={t('shop.admin.reviews.deleteConfirmTitle')}
                    confirmBody={t('shop.admin.reviews.deleteConfirm')}
                    confirmLabel={t('shop.admin.reviews.delete')}
                    cancelLabel={t('shop.admin.discounts.cancel')}
                    className="inline-flex"
                    buttonClassName="inline-flex rounded-lg border border-line-strong px-3.5 py-2 text-sm font-semibold text-danger transition-colors hover:border-danger/40 hover:bg-danger/10"
                    buttonContent={t('shop.admin.reviews.delete')}
                    buttonTestId="admin-review-delete"
                    dialogTestId="admin-review-delete-dialog"
                    errorPrefix="shop.admin.reviews.actionErrors"
                    errorTestId="admin-review-delete-error"
                  />
                )}
              </div>
              </>
            )
          }}
        />
      )}

      {total > 0 && (
        <nav
          className="mt-6 flex flex-wrap items-center justify-between gap-3"
          aria-label={t('shop.admin.paginationLabel')}
          data-testid="admin-reviews-pagination"
        >
          <p className="text-xs text-ink-muted">
            {t('shop.admin.pagination', { page, pages })}
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                to={pageHref(page - 1)}
                className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft"
                data-testid="admin-reviews-previous"
              >
                {t('shop.admin.previousPage')}
              </Link>
            )}
            {page < pages && (
              <Link
                to={pageHref(page + 1)}
                className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft"
                data-testid="admin-reviews-next"
              >
                {t('shop.admin.nextPage')}
              </Link>
            )}
          </div>
        </nav>
      )}
    </AdminShell>
  )
}

'use client'

import { useTranslation } from 'react-i18next'
import { Link, usePathname } from '@/router'
import { ConfirmForm } from '@/components/ui/ConfirmDialog'
import { AdminShell, AdminStatGrid } from './AdminShell'
import { AppSelect } from '@/components/ui/AppSelect'
import { FadeList } from '@/components/ui/Fade'
import {
  deleteShopReviewAction,
  hideShopReviewAction,
  unhideShopReviewAction,
} from '@/server/shop/adminActions'
import {
  SHOP_REVIEW_STATUSES,
  type ShopReviewStatus,
} from './reviews'
import type { ShopReviewAdminItem } from '@/server/shop/reviews'
import { findShopDesign } from './product'
import { ShopImage } from './ShopImage'
import { ShopStars } from './ShopReviews'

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
  const isEnglish = i18n.language.startsWith('en')
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const dateFormatter = new Intl.DateTimeFormat(isEnglish ? 'en-GB' : 'he-IL', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jerusalem',
  })

  function pageHref(target: number): string {
    const params = new URLSearchParams()
    if (status !== null) params.set('status', status)
    if (productId !== null) params.set('product', productId)
    if (hasPhotos) params.set('photos', '1')
    if (target > 1) params.set('page', String(target))
    const query = params.toString()
    return query === '' ? pathname : `${pathname}?${query}`
  }

  /** A status tab's link, keeping the product and photo filters. */
  function statusHref(next: ShopReviewStatus | null): string {
    const params = new URLSearchParams()
    if (next !== null) params.set('status', next)
    if (productId !== null) params.set('product', productId)
    if (hasPhotos) params.set('photos', '1')
    const query = params.toString()
    return query === '' ? pathname : `${pathname}?${query}`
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

  const products = Object.entries(productNames)
    .map(([slug, name]) => ({ slug, name }))
    .sort((a, b) => a.name.localeCompare(b.name, i18n.language))

  return (
    <AdminShell active="reviews">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-reviews-title">
          {t('shop.admin.reviews.title')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          {t('shop.admin.reviews.intro')}
        </p>
      </div>

      <div className="mt-5" data-testid="admin-reviews-stats">
        <AdminStatGrid
          compact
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

      <form
        action={pathname}
        method="get"
        className="mt-5 grid gap-3 rounded-xl border border-line-soft bg-surface-card p-4 sm:grid-cols-2 sm:items-end xl:grid-cols-3"
        data-testid="admin-reviews-filter"
      >
        <input type="hidden" name="status" value={status ?? ''} />
        <label className="min-w-0 text-xs text-ink-muted">
          <span className="mb-1 block font-medium">{t('shop.admin.reviews.productFilter')}</span>
          <AppSelect name="product" defaultValue={productId ?? ''} testId="admin-reviews-product">
            <option value="">{t('shop.admin.reviews.allProducts')}</option>
            {products.map((product) => (
              <option key={product.slug} value={product.slug}>
                {product.name}
              </option>
            ))}
          </AppSelect>
        </label>
        <label className="text-xs text-ink-muted">
          <span className="mb-1 block font-medium">
            {t('shop.admin.reviews.photosFilter')}
          </span>
          <AppSelect name="photos" defaultValue={hasPhotos ? '1' : ''} testId="admin-reviews-photos">
            <option value="">{t('shop.admin.reviews.allPhotos')}</option>
            <option value="1">{t('shop.admin.reviews.withPhotos')}</option>
          </AppSelect>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={SECONDARY_BUTTON}>
            {t('shop.admin.searchAction')}
          </button>
          {(status !== null || productId !== null || hasPhotos) && (
            <a
              href={pathname}
              className="text-xs font-semibold text-ink underline underline-offset-4"
              data-testid="admin-reviews-clear"
            >
              {t('shop.admin.clearSearch')}
            </a>
          )}
        </div>
      </form>

      {/* Status filters as pill tabs with their counts, the same control the
          products list uses. They sit under the other filters. */}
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

      <h2 className="mt-7 text-lg font-semibold text-ink">
        {t('shop.admin.reviews.count', { count: total })}
      </h2>

      {/* Two cards per row from the phone width up, so the list stays short. */}
      {reviews.length === 0 ? (
        <p
          className="mt-3 rounded-xl border border-line-soft bg-surface-card px-5 py-6 text-sm text-ink-muted"
          data-testid="admin-reviews-empty"
        >
          {t('shop.admin.reviews.empty')}
        </p>
      ) : (
        <FadeList
          items={reviews}
          keyOf={(review) => review.id}
          className="mt-4 grid gap-3 min-[480px]:grid-cols-2"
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
                      {productNames[review.productId] ||
                        findShopDesign(review.productId)?.name ||
                        review.productId}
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

              {review.title && (
                <h3 className="mt-3 text-base font-semibold text-ink">{review.title}</h3>
              )}
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-muted">
                {review.body || t('shop.admin.reviews.noText')}
              </p>

              {review.photos.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2" data-testid="admin-review-photos">
                  {review.photos.map((url) => (
                    <li key={url}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="block overflow-hidden rounded-lg border border-line-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                      >
                        <img
                          src={url}
                          alt=""
                          loading="lazy"
                          className="h-20 w-20 object-cover"
                        />
                      </a>
                    </li>
                  ))}
                </ul>
              )}

              {review.hiddenBy && (
                <p className="mt-3 text-xs text-ink-muted">
                  {t('shop.admin.reviews.hiddenBy')}: {review.hiddenBy}
                  {review.hiddenReason ? ` · ${review.hiddenReason}` : ''}
                </p>
              )}

              <div className="mt-auto flex flex-wrap items-end gap-3 pt-4">
                {review.status === 'published' && (
                  <form
                    action={hideShopReviewAction}
                    className="flex min-w-0 flex-1 flex-wrap items-end gap-2"
                  >
                    <input type="hidden" name="id" value={review.id} />
                    <label className="min-w-0 flex-1 text-xs text-ink-muted">
                      <span className="mb-1 block font-medium">
                        {t('shop.admin.reviews.reason')}
                      </span>
                      <input
                        type="text"
                        name="reason"
                        maxLength={200}
                        className="w-full min-w-0 rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-sm text-ink"
                      />
                    </label>
                    <button type="submit" className={SECONDARY_BUTTON}>
                      {t('shop.admin.reviews.hide')}
                    </button>
                  </form>
                )}

                {review.status === 'hidden' && review.hiddenBy !== 'system:refund' && (
                  <form action={unhideShopReviewAction}>
                    <input type="hidden" name="id" value={review.id} />
                    <button type="submit" className={SECONDARY_BUTTON} data-testid="admin-review-unhide">
                      {t('shop.admin.reviews.unhide')}
                    </button>
                  </form>
                )}

                {review.status !== 'deleted' && (
                  <ConfirmForm
                    action={deleteShopReviewAction}
                    confirmTitle={t('shop.admin.reviews.deleteConfirmTitle')}
                    confirmBody={t('shop.admin.reviews.deleteConfirm')}
                    confirmLabel={t('shop.admin.reviews.delete')}
                    cancelLabel={t('shop.admin.discounts.cancel')}
                    className="inline-flex"
                    buttonClassName="inline-flex rounded-lg border border-danger/40 px-3.5 py-2 text-sm font-semibold text-danger transition-colors hover:bg-danger/10"
                    buttonContent={t('shop.admin.reviews.delete')}
                    buttonTestId="admin-review-delete"
                    dialogTestId="admin-review-delete-dialog"
                  >
                    <input type="hidden" name="id" value={review.id} />
                  </ConfirmForm>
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
              <a
                href={pageHref(page - 1)}
                className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft"
                data-testid="admin-reviews-previous"
              >
                {t('shop.admin.previousPage')}
              </a>
            )}
            {page < pages && (
              <a
                href={pageHref(page + 1)}
                className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft"
                data-testid="admin-reviews-next"
              >
                {t('shop.admin.nextPage')}
              </a>
            )}
          </div>
        </nav>
      )}
    </AdminShell>
  )
}

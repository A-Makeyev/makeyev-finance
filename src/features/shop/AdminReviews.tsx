'use client'

import { useTranslation } from 'react-i18next'
import { Link, usePathname } from '@/router'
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
import { ShopStars } from './ShopReviews'

const SECONDARY_BUTTON =
  'inline-flex rounded-lg border border-line-strong px-3.5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft'

/** Admin moderation list for buyer reviews. Actions re-check the admin role. */
export function AdminReviews({
  reviews,
  status,
  productNames,
}: {
  reviews: ShopReviewAdminItem[]
  status: ShopReviewStatus | null
  productNames: Record<string, string>
}) {
  const { t, i18n } = useTranslation()
  const pathname = usePathname()
  const isEnglish = i18n.language.startsWith('en')
  const dateFormatter = new Intl.DateTimeFormat(isEnglish ? 'en-GB' : 'he-IL', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jerusalem',
  })

  return (
    <main className="below-chrome min-h-screen bg-surface-page px-4 pb-20">
      <div className="mx-auto w-full max-w-[1100px] pt-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-reviews-title">
              {t('shop.admin.reviews.title')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
              {t('shop.admin.reviews.intro')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={isEnglish ? '/en/admin/orders' : '/admin/orders'} className={SECONDARY_BUTTON}>
              {t('shop.admin.reviews.backToOrders')}
            </Link>
            <Link
              to={isEnglish ? '/en/admin/products' : '/admin/products'}
              className={SECONDARY_BUTTON}
            >
              {t('shop.admin.products.title')}
            </Link>
            <Link
              to={isEnglish ? '/en/admin/discounts' : '/admin/discounts'}
              className={SECONDARY_BUTTON}
            >
              {t('shop.admin.discounts.title')}
            </Link>
          </div>
        </div>

        <form
          action={pathname}
          method="get"
          className="mt-6 flex flex-wrap items-end gap-3 rounded-xl border border-line-soft bg-surface-card p-4"
          data-testid="admin-reviews-filter"
        >
          <label className="text-xs text-ink-muted">
            <span className="mb-1 block font-medium">
              {t('shop.admin.reviews.statusFilter')}
            </span>
            <select
              name="status"
              defaultValue={status ?? ''}
              className="rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink"
              data-testid="admin-reviews-status"
            >
              <option value="">{t('shop.admin.reviews.allStatuses')}</option>
              {SHOP_REVIEW_STATUSES.map((option) => (
                <option key={option} value={option}>
                  {t(`shop.admin.reviews.statuses.${option}`)}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={SECONDARY_BUTTON}>
            {t('shop.admin.searchAction')}
          </button>
          {status !== null && (
            <a href={pathname} className="text-xs font-semibold text-ink underline underline-offset-4">
              {t('shop.admin.clearSearch')}
            </a>
          )}
        </form>

        <h2 className="mt-7 text-lg font-semibold text-ink">
          {t('shop.admin.reviews.count', { count: reviews.length })}
        </h2>

        {reviews.length === 0 ? (
          <p
            className="mt-3 rounded-xl border border-line-soft bg-surface-card px-5 py-6 text-sm text-ink-muted"
            data-testid="admin-reviews-empty"
          >
            {t('shop.admin.reviews.empty')}
          </p>
        ) : (
          <ul className="mt-4 space-y-4" data-testid="admin-reviews">
            {reviews.map((review) => (
              <li
                key={review.id}
                className="rounded-xl border border-line-soft bg-surface-card p-5"
                data-testid="admin-review"
                data-status={review.status}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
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

                {review.hiddenBy && (
                  <p className="mt-3 text-xs text-ink-muted">
                    {t('shop.admin.reviews.hiddenBy')}: {review.hiddenBy}
                    {review.hiddenReason ? ` · ${review.hiddenReason}` : ''}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-end gap-3">
                  {review.status === 'published' && (
                    <form action={hideShopReviewAction} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="id" value={review.id} />
                      <label className="text-xs text-ink-muted">
                        <span className="mb-1 block font-medium">
                          {t('shop.admin.reviews.reason')}
                        </span>
                        <input
                          type="text"
                          name="reason"
                          maxLength={200}
                          className="w-56 rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-sm text-ink"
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
                    <form
                      action={deleteShopReviewAction}
                      onSubmit={(event) => {
                        if (!window.confirm(t('shop.admin.reviews.deleteConfirm'))) {
                          event.preventDefault()
                        }
                      }}
                    >
                      <input type="hidden" name="id" value={review.id} />
                      <button
                        type="submit"
                        className="inline-flex rounded-lg border border-danger/40 px-3.5 py-2 text-sm font-semibold text-danger transition-colors hover:bg-danger/10"
                        data-testid="admin-review-delete"
                      >
                        {t('shop.admin.reviews.delete')}
                      </button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}

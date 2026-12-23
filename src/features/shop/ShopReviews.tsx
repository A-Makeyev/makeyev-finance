'use client'

import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FaCheckCircle,
  FaImage,
  FaPen,
  FaRegStar,
  FaStar,
  FaStarHalfAlt,
  FaThumbsDown,
  FaThumbsUp,
  FaTrashAlt,
} from 'react-icons/fa'
import { Link, usePathname } from '@/router'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Fade } from '@/components/ui/Fade'
import { initialsFor } from '@/lib/avatar'
import {
  SHOP_REVIEW_MAX_BODY,
  SHOP_REVIEW_MAX_PHOTOS,
  SHOP_REVIEW_MAX_TITLE,
  shopStarFills,
  type ShopRatingSummary,
  type ShopReviewView,
} from './reviews'
import type { ShopReviewsState } from './useShopReviews'
import { getReviewVoterId } from './reviewVoter'
import { ReviewPhotos } from './ReviewPhotos'

function formatAverage(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)
}

function formatCount(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value)
}

/** Reviews per page in the product page's list; pagination starts after five. */
const REVIEW_PAGE_SIZE = 5

/**
 * Five stars filled to the nearest half, so a 3.5 average shows a half star
 * instead of rounding up to four or down to three. Decorative beside a text
 * value. The half glyph is mirrored under RTL (see `.shop-half-star`), because
 * the row itself runs right-to-left there.
 */
export function ShopStars({
  value,
  className = 'h-4 w-4',
}: {
  value: number
  className?: string
}) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden>
      {shopStarFills(value).map((units, index) => {
        const star = index + 1
        if (units === 2) {
          return <FaStar key={star} className={`${className} text-[var(--shop-star)]`} />
        }
        if (units === 1) {
          return (
            <FaStarHalfAlt
              key={star}
              className={`shop-half-star ${className} text-[var(--shop-star)]`}
            />
          )
        }
        return (
          <FaRegStar
            key={star}
            className={`${className} -translate-y-[1px] text-ink-muted/40`}
          />
        )
      })}
    </span>
  )
}

/** Compact aggregate shown near the product title and in the card meta. */
export function ShopRatingSummary({ summary }: { summary: ShopRatingSummary | null }) {
  const { t, i18n } = useTranslation()
  if (!summary || summary.count === 0) return null
  const average = formatAverage(summary.average, i18n.language)
  const count = formatCount(summary.count, i18n.language)
  return (
    <div
      className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink"
      data-testid="shop-rating-summary"
    >
      <ShopStars value={summary.average} className="h-3.5 w-3.5" />
      <span className="font-semibold">{average}</span>
      <span className="text-ink-muted">({count})</span>
      <span className="sr-only">
        {t('shop.reviews.ratingValue', { rating: average })}
      </span>
    </div>
  )
}

function ReviewAvatar({ review }: { review: ShopReviewView }) {
  if (review.userImage) {
    return (
      <img
        src={review.userImage}
        alt=""
        referrerPolicy="no-referrer"
        className="avatar-ring h-6 w-6 shrink-0 rounded-full border border-line-strong object-cover"
      />
    )
  }
  const initials = initialsFor(review.userName)
  return (
    <span
      aria-hidden
      className="avatar-ring flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface-soft text-[10px] font-semibold text-ink"
    >
      {initials || '•'}
    </span>
  )
}

function ReviewCard({
  review,
  dateFormatter,
  own = false,
  pending = false,
  voting = false,
  onEdit,
  onDelete,
  onVote,
}: {
  review: ShopReviewView
  dateFormatter: Intl.DateTimeFormat
  own?: boolean
  pending?: boolean
  voting?: boolean
  onEdit?: () => void
  onDelete?: () => void
  onVote?: (value: 'like' | 'dislike') => void
}) {
  const { t, i18n } = useTranslation()
  const average = formatAverage(review.rating, i18n.language)
  return (
    <article
      className={`rounded-xl border border-line-soft bg-surface-card p-3 sm:p-4 h-full ${
        review.authorDeleted ? 'opacity-60 saturate-50' : ''
      }`}
      data-testid={own ? 'shop-own-review' : 'shop-review'}
      data-deleted={review.authorDeleted ? 'true' : undefined}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        <div className="min-w-0 flex-1">
          <div className="-ms-1 flex min-w-0 items-center gap-2">
            <ReviewAvatar review={review} />
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
              <p className="font-semibold text-ink">{review.userName}</p>
              {review.authorDeleted && (
                <span className="text-xs text-ink-muted">
                  ({t('shop.reviews.deletedAccount')})
                </span>
              )}
              {review.hidden && (
                <span
                  className="text-xs font-medium text-ink-muted"
                  title={t('shop.reviews.hiddenReview')}
                  data-testid="shop-review-hidden"
                >
                  {t('shop.reviews.hiddenBadge')}
                </span>
              )}
            </div>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1 text-[var(--shop-accent)]">
              <FaCheckCircle className="h-3 w-3" aria-hidden />
              {t('shop.reviews.verifiedBuyer')}
            </span>
            <span aria-hidden>·</span>
            <span>{dateFormatter.format(new Date(review.createdAt))}</span>
            {review.editedAt && (
              <>
                <span aria-hidden>·</span>
                <span>{t('shop.reviews.edited')}</span>
              </>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <ShopStars value={review.rating} className="h-3.5 w-3.5" />
            <span className="sr-only">
              {t('shop.reviews.ratingValue', { rating: average })}
            </span>
          </div>
          <div className="mt-1.5 min-w-0">
            {review.title && (
              <h4 className="text-base font-semibold text-ink">{review.title}</h4>
            )}
            {review.body ? (
              <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-ink-muted">
                {review.body}
              </p>
            ) : (
              <p className="mt-1 text-[15px] italic text-ink-muted">
                {t('shop.reviews.noText')}
              </p>
            )}
          </div>
        </div>
        {/* Photos sit at the top against the edge; on the owner's card they
            go under the edit/delete buttons instead of fighting them. */}
        {((own && (onEdit || onDelete)) || review.photos.length > 0) && (
          <div className="flex shrink-0 flex-col items-end gap-2">
            {own && (onEdit || onDelete) && (
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {onEdit && (
                  <button
                    type="button"
                    onClick={onEdit}
                    className="inline-flex h-6 items-center gap-1 rounded-full border border-line-strong px-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                    data-testid="shop-review-edit"
                  >
                    <FaPen className="h-2.5 w-2.5" aria-hidden />
                    {t('shop.reviews.editReview')}
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    onClick={onDelete}
                    disabled={pending}
                    className="inline-flex h-6 items-center gap-1 rounded-full border border-line-strong px-2 text-xs font-semibold text-danger transition-colors hover:border-danger hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                    data-testid="shop-review-delete"
                  >
                    <FaTrashAlt className="h-2.5 w-2.5" aria-hidden />
                    {t('shop.reviews.deleteReview')}
                  </button>
                )}
              </div>
            )}
            <ReviewPhotos
              photos={review.photos}
              testId="shop-review-photos"
              className="flex max-w-[11rem] flex-wrap items-center justify-end gap-2 sm:max-w-[13rem]"
              imageClassName="relative z-10 h-20 w-20 object-contain p-2 sm:h-24 sm:w-24"
              aside={
                <div className="min-w-0">
                  <div className="-ms-1.5 flex items-center gap-2">
                    <ReviewAvatar review={review} />
                    <p className="min-w-0 truncate font-semibold text-ink">{review.userName}</p>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1 text-[var(--shop-accent)]">
                      <FaCheckCircle className="h-3 w-3" aria-hidden />
                      {t('shop.reviews.verifiedBuyer')}
                    </span>
                    <span aria-hidden>·</span>
                    <span>{dateFormatter.format(new Date(review.createdAt))}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <ShopStars value={review.rating} className="h-3.5 w-3.5" />
                    <span className="sr-only">
                      {t('shop.reviews.ratingValue', { rating: average })}
                    </span>
                  </div>
                  {review.title && (
                    <h4 className="mt-2 text-base font-semibold text-ink">{review.title}</h4>
                  )}
                  {review.body && (
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink-muted">
                      {review.body}
                    </p>
                  )}
                </div>
              }
            />
          </div>
        )}
      </div>
      {onVote && (
        <div className="mt-3 flex items-center gap-2 border-t border-line-soft pt-3">
          <button
            type="button"
            onClick={() => onVote('like')}
            disabled={voting}
            aria-pressed={review.viewerVote === 'like'}
            aria-label={t('shop.reviews.like')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:cursor-not-allowed disabled:opacity-50 ${
              review.viewerVote === 'like'
                ? 'border-ink bg-ink text-surface-card'
                : 'border-line-strong bg-surface-card text-ink hover:bg-surface-soft'
            }`}
            data-testid="shop-review-like"
          >
            <FaThumbsUp className="h-3 w-3" aria-hidden />
            <span className="tabular-nums">{formatCount(review.likes, i18n.language)}</span>
          </button>
          <button
            type="button"
            onClick={() => onVote('dislike')}
            disabled={voting}
            aria-pressed={review.viewerVote === 'dislike'}
            aria-label={t('shop.reviews.dislike')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:cursor-not-allowed disabled:opacity-50 ${
              review.viewerVote === 'dislike'
                ? 'border-ink bg-ink text-surface-card'
                : 'border-line-strong bg-surface-card text-ink hover:bg-surface-soft'
            }`}
            data-testid="shop-review-dislike"
          >
            <FaThumbsDown className="h-3 w-3" aria-hidden />
            <span className="tabular-nums">{formatCount(review.dislikes, i18n.language)}</span>
          </button>
        </div>
      )}
    </article>
  )
}

function ReviewForm({
  slug,
  initial,
  onCancel,
  onSave,
}: {
  slug: string
  initial?: ShopReviewView | null
  onCancel: () => void
  onSave: (input: {
    rating: number
    title: string
    body: string
    photos: string[]
  }) => Promise<string | null>
}) {
  const { t, i18n } = useTranslation()
  const [rating, setRating] = useState(initial?.rating ?? 0)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [body, setBody] = useState(initial?.body ?? '')
  const [photos, setPhotos] = useState<string[]>(initial?.photos ?? [])
  const [uploading, setUploading] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  async function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length === 0) return
    const room = SHOP_REVIEW_MAX_PHOTOS - photos.length
    if (room <= 0) {
      setPhotoError(t('shop.reviews.photos.limit', { max: SHOP_REVIEW_MAX_PHOTOS }))
      return
    }
    setUploading(true)
    setPhotoError(null)
    const uploaded: string[] = []
    try {
      for (const file of files.slice(0, room)) {
        const data = new FormData()
        data.append('file', file)
        data.append('slug', slug)
        const response = await fetch('/api/shop/reviews/photos', {
          method: 'POST',
          body: data,
        })
        const payload = (await response.json().catch(() => null)) as
          | { url?: string; error?: string }
          | null
        if (!response.ok || !payload?.url) {
          setPhotoError(
            payload?.error === 'invalid'
              ? t('shop.reviews.photos.invalid')
              : t('shop.reviews.photos.error'),
          )
          break
        }
        uploaded.push(payload.url)
      }
      if (uploaded.length > 0) setPhotos((current) => [...current, ...uploaded])
      if (files.length > room) {
        setPhotoError(t('shop.reviews.photos.limit', { max: SHOP_REVIEW_MAX_PHOTOS }))
      }
    } catch {
      if (uploaded.length > 0) setPhotos((current) => [...current, ...uploaded])
      setPhotoError(t('shop.reviews.photos.error'))
    } finally {
      setUploading(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (rating < 1) {
      setError(t('shop.reviews.errors.invalid'))
      return
    }
    setPending(true)
    setError(null)
    const result = await onSave({
      rating,
      title: title.trim(),
      body: body.trim(),
      photos,
    })
    if (result) {
      setError(result)
      setPending(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mt-4 rounded-2xl border border-line-soft bg-surface-card p-4 sm:p-5"
      data-testid="shop-review-form"
    >
      <fieldset disabled={pending}>
        <legend className="text-sm font-semibold text-ink">
          {t('shop.reviews.ratingLabel')}
        </legend>
        <div className="mt-2 flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <label
              key={star}
              className="cursor-pointer rounded-md p-1 text-[var(--shop-star)] transition-transform hover:scale-110 focus-within:ring-2 focus-within:ring-ink focus-within:ring-offset-2 focus-within:ring-offset-surface-card"
              data-testid={`shop-review-rating-${star}`}
            >
              <input
                type="radio"
                name="shop-review-rating"
                value={star}
                checked={rating === star}
                onChange={() => setRating(star)}
                className="sr-only"
              />
              {star <= rating ? (
                <FaStar className="h-7 w-7" aria-hidden />
              ) : (
                <FaRegStar className="h-7 w-7 text-ink-muted/40" aria-hidden />
              )}
              <span className="sr-only">{t('shop.reviews.stars', { count: star })}</span>
            </label>
          ))}
        </div>
        {rating > 0 && (
          <p className="mt-1 text-xs text-ink-muted">
            {t('shop.reviews.ratingValue', {
              rating: formatAverage(rating, i18n.language),
            })}
          </p>
        )}

        <label className="mt-4 block text-sm font-medium text-ink">
          {t('shop.reviews.titleLabel')}
          <input
            type="text"
            value={title}
            maxLength={SHOP_REVIEW_MAX_TITLE}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={t('shop.reviews.titlePlaceholder')}
            className="mt-1 w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-start text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            data-testid="shop-review-title"
          />
          <span className="mt-1 block text-end text-xs text-ink-muted">
            {t('shop.reviews.characters', {
              count: title.length,
              max: SHOP_REVIEW_MAX_TITLE,
            })}
          </span>
        </label>

        <label className="mt-3 block text-sm font-medium text-ink">
          {t('shop.reviews.bodyLabel')}
          <textarea
            value={body}
            maxLength={SHOP_REVIEW_MAX_BODY}
            rows={4}
            onChange={(event) => setBody(event.target.value)}
            placeholder={t('shop.reviews.bodyPlaceholder')}
            className="mt-1 w-full resize-y rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-start text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            data-testid="shop-review-body"
          />
          <span className="mt-1 block text-end text-xs text-ink-muted">
            {t('shop.reviews.characters', {
              count: body.length,
              max: SHOP_REVIEW_MAX_BODY,
            })}
          </span>
        </label>

        <div className="mt-4">
          <span className="block text-sm font-medium text-ink">
            {t('shop.reviews.photos.label')}
          </span>
          <span className="mt-1 block text-xs text-ink-muted">
            {t('shop.reviews.photos.hint', { max: SHOP_REVIEW_MAX_PHOTOS })}
          </span>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {photos.map((url) => (
              <div key={url} className="relative">
                <img
                  src={url}
                  alt=""
                  className="h-20 w-20 rounded-lg border border-line-soft object-cover"
                />
                <button
                  type="button"
                  onClick={() =>
                    setPhotos((current) => current.filter((photo) => photo !== url))
                  }
                  aria-label={t('shop.reviews.photos.remove')}
                  className="absolute -end-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-line-strong bg-surface-card text-xs font-bold text-ink shadow-sm hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                  data-testid="shop-review-photo-remove"
                >
                  ×
                </button>
              </div>
            ))}
            {photos.length < SHOP_REVIEW_MAX_PHOTOS && (
              <label
                className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong text-center text-xs font-medium text-ink-muted transition-colors hover:bg-surface-soft focus-within:ring-2 focus-within:ring-ink"
                data-testid="shop-review-photo-add"
              >
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  disabled={pending || uploading}
                  onChange={addPhotos}
                  className="sr-only"
                />
                {uploading
                  ? t('shop.reviews.photos.uploading')
                  : t('shop.reviews.photos.add')}
              </label>
            )}
          </div>
          {photoError && (
            <p className="mt-2 text-sm text-danger" role="alert">
              {photoError}
            </p>
          )}
        </div>
      </fieldset>

      {error && (
        <p className="mt-3 text-sm text-danger" role="alert" data-testid="shop-review-error">
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={pending || uploading || rating < 1}
          className="inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card"
          data-testid="shop-review-submit"
        >
          {initial ? t('shop.reviews.save') : t('shop.reviews.submit')}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="rounded-full border border-line-strong px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t('shop.reviews.cancel')}
        </button>
      </div>
    </form>
  )
}

/** Placeholder shown while the buyer reviews request is in flight. It follows
 * the loaded layout: rating summary and filters share the top row, and the
 * review cards span the full width beneath them. */
function ShopReviewsSkeleton({ label, count }: { label: string; count: number | null }) {
  const cards =
    count === null ? 3 : Math.min(Math.max(count, 0), REVIEW_PAGE_SIZE)
  return (
    <div className="mt-4" data-testid="shop-reviews-skeleton" aria-busy="true">
      <div className="grid grid-cols-2 items-stretch gap-4 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] sm:gap-8 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
        <div className="min-w-0 px-2 sm:px-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <div className="shop-skeleton h-4 w-24 rounded-full" />
            <div className="shop-skeleton h-4 w-24 rounded-full" />
          </div>
          <div className="mt-3 space-y-1.5 sm:max-w-72 lg:max-w-none">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center gap-2">
                <div className="shop-skeleton h-3 w-10 shrink-0 rounded-full" />
                <div className="shop-skeleton h-3 flex-1 rounded-sm" />
                <div className="shop-skeleton h-3 w-8 shrink-0 rounded-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="min-w-0 px-2 sm:px-3">
          <div className="shop-skeleton h-4 w-24 rounded-full" />
          <div className="shop-skeleton mt-3 h-9 w-full max-w-sm rounded-lg" />
          <div className="mt-2 flex flex-wrap items-center gap-2 py-1">
            {[0, 1, 2, 3, 4, 5, 6].map((chip) => (
              <div
                key={chip}
                className={`shop-skeleton h-8 rounded-full ${
                  chip === 0 ? 'w-12' : chip === 6 ? 'w-24' : 'w-10'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
      <div className="mt-8 min-w-0 space-y-4">
        <div className="mb-4 flex items-center justify-between px-2 sm:px-3">
          <div className="shop-skeleton h-4 w-24 rounded-full" />
          <div className="flex gap-2">
            <div className="shop-skeleton h-8 w-20 rounded-full" />
            <div className="shop-skeleton h-8 w-16 rounded-full" />
          </div>
        </div>
        {Array.from({ length: cards }, (_, index) => index).map((card) => (
          <div
            key={card}
            className="rounded-xl border border-line-soft bg-surface-card p-3 sm:p-4"
          >
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <div className="shop-skeleton h-6 w-6 shrink-0 rounded-full" />
                  <div className="shop-skeleton h-3.5 w-28 rounded-full" />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <div className="shop-skeleton h-3 w-16 rounded-full" />
                  <div className="shop-skeleton h-3 w-20 rounded-full" />
                </div>
                <div className="mt-1 flex gap-1">
                  {[0, 1, 2, 3, 4].map((star) => (
                    <div key={star} className="shop-skeleton h-3.5 w-3.5 rounded-sm" />
                  ))}
                </div>
                <div className="mt-1.5 space-y-1.5">
                  <div className="shop-skeleton h-4 w-1/2 rounded-full" />
                  <div className="shop-skeleton h-3 w-full rounded-full" />
                  <div className="shop-skeleton h-3 w-4/5 rounded-full" />
                </div>
              </div>
              <div className="shop-skeleton h-20 w-20 shrink-0 rounded-xl sm:h-24 sm:w-24" />
            </div>
          </div>
        ))}
      </div>
      <p className="sr-only" role="status">
        {label}
      </p>
    </div>
  )
}

/** The product page's full reviews section. */
export function ShopReviews({ slug, state }: { slug: string; state: ShopReviewsState }) {
  const { t, i18n } = useTranslation()
  const pathname = usePathname()
  const [mode, setMode] = useState<'idle' | 'write' | 'edit'>('idle')
  const [deleting, setDeleting] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const locale = i18n.language.startsWith('en') ? 'en-GB' : 'he-IL'
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'Asia/Jerusalem',
  })
  const [page, setPage] = useState(1)
  // The list filters: every star count, and reviews that carry photos. Both
  // narrow the list the pager runs over, so a page never shows fewer than it
  // says. Changing a filter goes back to the first page.
  const [ratingFilter, setRatingFilter] = useState<number | null>(null)
  const [photosOnly, setPhotosOnly] = useState(false)
  const [voteSort, setVoteSort] = useState<'none' | 'liked' | 'disliked'>('none')
  const [votingId, setVotingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const summary = state.summary
  const summaryRating =
    summary && summary.count > 0
      ? formatAverage(summary.average, i18n.language)
      : formatCount(0, i18n.language)
  const own = state.ownReview
  const otherReviews = state.reviews.filter((review) => review.id !== own?.id)
  // The signed-in buyer's own review joins the list first, except while it is
  // open in the edit form above it.
  const allReviews = own && mode !== 'edit' ? [own, ...otherReviews] : otherReviews
  const needle = search.trim().toLowerCase()
  const filteredReviews = allReviews.filter(
    (review) =>
      (ratingFilter === null || review.rating === ratingFilter) &&
      (!photosOnly || review.photos.length > 0) &&
      (needle === '' ||
        review.userName.toLowerCase().includes(needle) ||
        review.title.toLowerCase().includes(needle) ||
        review.body.toLowerCase().includes(needle)),
  )
  if (voteSort === 'liked') {
    filteredReviews.sort((a, b) => b.likes - a.likes || b.createdAt.localeCompare(a.createdAt))
  } else if (voteSort === 'disliked') {
    filteredReviews.sort((a, b) => b.dislikes - a.dislikes || b.createdAt.localeCompare(a.createdAt))
  }
  const filterActive =
    ratingFilter !== null || photosOnly || voteSort !== 'none' || needle !== ''
  async function castVote(review: ShopReviewView, value: 'like' | 'dislike') {
    if (votingId !== null) return
    setVotingId(review.id)
    try {
      const next = review.viewerVote === value ? null : value
      const response = await fetch(`/api/shop/reviews/${encodeURIComponent(review.id)}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: next, voterId: getReviewVoterId() || undefined }),
      })
      if (!response.ok) return
      const payload = (await response.json()) as {
        likes: number
        dislikes: number
        viewerVote: 'like' | 'dislike' | null
      }
      state.applyVote(review.id, payload)
    } catch {
      // Voting is best-effort; the next click retries.
    } finally {
      setVotingId(null)
    }
  }
  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / REVIEW_PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageReviews = filteredReviews.slice(
    (currentPage - 1) * REVIEW_PAGE_SIZE,
    currentPage * REVIEW_PAGE_SIZE,
  )

  const filterButtonClass = (active: boolean, star = false) =>
    `inline-flex h-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border text-sm font-semibold transition-colors ${
      star ? 'w-10 px-0' : 'px-3'
    } ${
      active
        ? 'border-ink bg-ink text-surface-card'
        : 'border-line-strong bg-surface-card text-ink hover:bg-surface-soft'
    }`

  function mapError(code: string | undefined): string {
    switch (code) {
      case 'blocked':
        return t('shop.reviews.errors.blocked')
      case 'already_reviewed':
        return t('shop.reviews.errors.already_reviewed')
      case 'not_eligible':
        return t('shop.reviews.errors.not_eligible')
      case 'rate_limited':
        return t('shop.reviews.errors.rate_limited')
      case 'invalid':
        return t('shop.reviews.errors.invalid')
      case 'not_found':
        return t('shop.reviews.errors.not_found')
      default:
        return t('shop.reviews.errors.unavailable')
    }
  }

  async function saveReview(input: {
    rating: number
    title: string
    body: string
    photos: string[]
  }): Promise<string | null> {
    const editing = mode === 'edit' && own
    try {
      const response = await fetch(
        editing
          ? `/api/shop/reviews/${encodeURIComponent(own.id)}`
          : `/api/shop/products/${encodeURIComponent(slug)}/reviews`,
        {
          method: editing ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        },
      )
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null
        return mapError(payload?.error)
      }
      setMode('idle')
      state.reload()
      return null
    } catch {
      return t('shop.reviews.errors.unavailable')
    }
  }

  async function removeReview() {
    if (!own) return
    setDeleteOpen(false)
    setDeleting(true)
    setDeleteError(null)
    try {
      const response = await fetch(`/api/shop/reviews/${encodeURIComponent(own.id)}`, {
        method: 'DELETE',
      })
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null
        setDeleteError(mapError(payload?.error))
        return
      }
      state.reload()
    } catch {
      setDeleteError(t('shop.reviews.errors.unavailable'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="mt-16" data-testid="shop-reviews">
      <div className="flex flex-wrap items-end justify-between gap-3 px-2 sm:px-3">
        <h2 className="flex flex-wrap items-baseline gap-x-1.5 text-xl font-bold tracking-tight text-ink sm:text-2xl">
          <span>{t('shop.reviews.heading')}</span>
          {summary && summary.count > 0 && (
            <span className="font-medium tabular-nums text-ink-muted">
              ({formatCount(summary.count, i18n.language)})
            </span>
          )}
        </h2>
        {state.eligible && !own && mode === 'idle' && (
          <button
            type="button"
            onClick={() => setMode('write')}
            className="inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
            data-testid="shop-review-write"
          >
            {t('shop.reviews.writeReview')}
          </button>
        )}
      </div>

      {!state.loading && state.error && (
        <p className="mt-4 text-sm text-ink-muted">
          {t('shop.reviews.loadError')}{' '}
          <button
            type="button"
            onClick={state.reload}
            className="font-semibold text-ink underline underline-offset-4"
          >
            {t('shop.reviews.retry')}
          </button>
        </p>
      )}

      {state.loading ? (
        <ShopReviewsSkeleton label={t('shop.reviews.loading')} count={summary?.count ?? null} />
      ) : (
      /* The rating panel and the filter controls share one top row; the
          reviews themselves sit below at full width. The panel stays even with
          no reviews, so the empty product still shows the five-star scale. */
      <div className="mt-4">
        <div className="grid grid-cols-2 items-stretch gap-4 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] sm:gap-8 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
          <div className="min-w-0 px-2 sm:px-3">
          {!state.error && (summary !== null || !state.loading) && (
            <div data-testid="shop-review-summary">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <ShopStars value={summary?.average ?? 0} className="h-4 w-4" />
                <span className="text-sm font-semibold text-ink">
                  {t('shop.reviews.ratingValue', {
                    rating: summaryRating,
                  })}
                </span>
              </div>
              <div className="mt-3 space-y-1.5 sm:max-w-72 lg:max-w-none">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count =
                    summary?.distribution[String(star) as '1' | '2' | '3' | '4' | '5'] ?? 0
                  const percent =
                    summary && summary.count > 0
                      ? Math.round((count / summary.count) * 100)
                      : 0
                  return (
                    <div
                      key={star}
                      role="img"
                      className="flex items-center gap-2"
                      aria-label={t('shop.reviews.distributionRow', {
                        stars: star,
                        count,
                      })}
                    >
                      <span
                        className="inline-flex w-10 shrink-0 items-center gap-1 text-xs tabular-nums text-ink-muted"
                        aria-hidden
                      >
                        <FaStar
                          className="h-2.5 w-2.5 shrink-0 text-[var(--shop-star)]"
                        />
                        {formatCount(star, i18n.language)}
                      </span>
                      <span
                        className="h-3 min-w-0 flex-1 overflow-hidden rounded-sm border border-line-strong bg-surface-soft"
                        aria-hidden
                      >
                        <span
                          className="block h-full bg-[var(--shop-star)]"
                          style={{ width: `${percent}%` }}
                        />
                      </span>
                      <span
                        className="w-10 shrink-0 text-end text-xs tabular-nums text-ink-muted"
                        aria-hidden
                      >
                        {formatCount(percent, i18n.language)}%
                      </span>
                    </div>
                  )
                })}
              </div>

            </div>
          )}
        </div>

          {/* The filter controls sit beside the rating panel in the same row. */}
          {allReviews.length > 0 && (
            <div className="flex h-full min-w-0 flex-col">
              <h3 className="text-sm font-semibold text-ink">
                {t('shop.reviews.filterLabel')}
              </h3>
              <label className="mt-3 block max-w-sm text-xs text-ink-muted">
                <span className="sr-only">{t('shop.reviews.searchLabel')}</span>
                <div className="relative">
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value)
                      setPage(1)
                    }}
                    maxLength={80}
                    placeholder={t('shop.reviews.searchPlaceholder')}
                    className="shop-reviews-search h-9 w-full rounded-lg border border-line-strong bg-surface-card px-3 pe-9 text-base text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                    data-testid="shop-reviews-search"
                  />
                  {search !== '' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('')
                        setPage(1)
                      }}
                      aria-label={t('shop.reviews.searchClear')}
                      className="absolute end-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-lg leading-none text-ink-muted hover:bg-surface-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                      data-testid="shop-reviews-search-clear"
                    >
                      ×
                    </button>
                  )}
                </div>
              </label>
              <div
                className="mt-2 flex flex-wrap items-center gap-2 py-2"
                role="group"
                aria-label={t('shop.reviews.filterLabel')}
                data-testid="shop-reviews-filters"
              >
                <button
                  type="button"
                  aria-pressed={!filterActive}
                  onClick={() => {
                    setRatingFilter(null)
                    setPhotosOnly(false)
                    setVoteSort('none')
                    setSearch('')
                    setPage(1)
                  }}
                  className={filterButtonClass(!filterActive)}
                  data-testid="shop-reviews-filter-all"
                >
                  {t('shop.reviews.filterAll')}
                </button>
                {[5, 4, 3, 2, 1].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-pressed={ratingFilter === star}
                    onClick={() => {
                      setRatingFilter(ratingFilter === star ? null : star)
                      setPage(1)
                    }}
                    className={filterButtonClass(ratingFilter === star, true)}
                    data-testid={`shop-reviews-filter-${star}`}
                  >
                    <FaStar className="h-3 w-3 shrink-0 text-[var(--shop-star)]" aria-hidden />
                    <span className="text-xs font-medium tabular-nums">{star}</span>
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={photosOnly}
                  onClick={() => {
                    setPhotosOnly((current) => !current)
                    setPage(1)
                  }}
                  className={filterButtonClass(photosOnly)}
                  data-testid="shop-reviews-filter-photos"
                >
                  <FaImage className="h-3.5 w-3.5 mx-1 shrink-0" aria-hidden />
                  {t('shop.reviews.filterPhotos')}
                </button>
              </div>
              <div
                className="flex flex-wrap items-center gap-2 pb-2"
                role="group"
                aria-label={t('shop.reviews.sortByVotes')}
                data-testid="shop-reviews-vote-filters"
              >
                <button
                  type="button"
                  aria-pressed={voteSort === 'liked'}
                  onClick={() => {
                    setVoteSort((current) => (current === 'liked' ? 'none' : 'liked'))
                    setPage(1)
                  }}
                  className={filterButtonClass(voteSort === 'liked')}
                  data-testid="shop-reviews-filter-most-liked"
                >
                  <FaThumbsUp className="h-3.5 w-3.5 mx-1 mb-0.5 shrink-0" aria-hidden />
                  {t('shop.reviews.filterMostLiked')}
                </button>
                <button
                  type="button"
                  aria-pressed={voteSort === 'disliked'}
                  onClick={() => {
                    setVoteSort((current) => (current === 'disliked' ? 'none' : 'disliked'))
                    setPage(1)
                  }}
                  className={filterButtonClass(voteSort === 'disliked')}
                  data-testid="shop-reviews-filter-most-disliked"
                >
                  <FaThumbsDown className="h-3.5 w-3.5 mx-1 mt-0.5 shrink-0" aria-hidden />
                  {t('shop.reviews.filterMostDisliked')}
                </button>
              </div>
            </div>
          )}
        </div>

        <Fade show={!state.signedIn && !state.loading && !state.error}>
          {!state.signedIn && !state.loading && !state.error && (
            <p className="mt-4 text-sm text-ink-muted" data-testid="shop-review-signin">
              <Link
                to={`/login?next=${encodeURIComponent(pathname)}`}
                className="font-semibold text-ink px-1 hover:underline"
              >
                {t('shop.reviews.signIn')}
              </Link>
              {t('shop.reviews.signInHint')}
            </p>
          )}
        </Fade>

        <div className="mt-8 min-w-0">
          <Fade show={mode === 'write'}>
            <ReviewForm
              slug={slug}
              onCancel={() => setMode('idle')}
              onSave={saveReview}
            />
          </Fade>
          <Fade show={mode === 'edit' && Boolean(own)}>
            {own && (
              <ReviewForm
                key={own.id}
                slug={slug}
                initial={own}
                onCancel={() => setMode('idle')}
                onSave={saveReview}
              />
            )}
          </Fade>

          <Fade show={Boolean(deleteError)}>
            {deleteError && (
              <p className="mt-3 text-sm text-danger" role="alert">
                {deleteError}
              </p>
            )}
          </Fade>

          <Fade show={allReviews.length > 0}>
            <>
              {/* Pagination lives at the top of the review column, so the cards
                  start directly under it instead of below an empty summary. It
                  only appears once the reviews exceed one page. */}
              {totalPages > 1 && (
                <div
                  className="mb-4 flex flex-wrap items-center justify-between gap-2 px-2 sm:px-3"
                  data-testid="shop-reviews-pagination"
                >
                  <p className="text-sm text-ink-muted" aria-live="polite">
                    {t('shop.reviews.pagination', {
                      page: currentPage,
                      pages: totalPages,
                    })}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPage(currentPage - 1)}
                      disabled={currentPage === 1}
                      className="rounded-full border border-line-strong bg-surface-card px-4 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-40"
                      data-testid="shop-reviews-previous"
                    >
                      {t('shop.reviews.previousPage')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      className="rounded-full border border-line-strong bg-surface-card px-4 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-40"
                      data-testid="shop-reviews-next"
                    >
                      {t('shop.reviews.nextPage')}
                    </button>
                  </div>
                </div>
              )}
              {/* One review per row at every width. The list renders plainly
                  instead of fading rows in and out, so live search does not
                  flash stale cards while the results narrow. */}
              {filteredReviews.length === 0 ? (
                <p className="text-sm text-ink-muted" data-testid="shop-reviews-filter-empty">
                  {t('shop.reviews.filterEmpty')}
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-4" data-testid="shop-reviews-list">
                  {pageReviews.map((review) => (
                    <li key={review.id} className="h-full min-w-0">
                      {review.id === own?.id ? (
                        <ReviewCard
                          review={review}
                          dateFormatter={dateFormatter}
                          own
                          pending={deleting}
                          voting={votingId === review.id}
                          onEdit={state.eligible ? () => setMode('edit') : undefined}
                          onDelete={() => setDeleteOpen(true)}
                          onVote={(value) => void castVote(review, value)}
                        />
                      ) : (
                        <ReviewCard
                          review={review}
                          dateFormatter={dateFormatter}
                          voting={votingId === review.id}
                          onVote={(value) => void castVote(review, value)}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          </Fade>
        </div>
      </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t('shop.reviews.deleteConfirmTitle')}
        body={t('shop.reviews.deleteConfirm')}
        confirmLabel={t('shop.reviews.deleteReview')}
        cancelLabel={t('shop.reviews.cancel')}
        onConfirm={() => void removeReview()}
        pending={deleting}
        testId="shop-review-delete-dialog"
      />
    </section>
  )
}

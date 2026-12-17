'use client'

import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AppModal } from '@/components/ui/AppModal'

/**
 * Review photo thumbnails; clicking one opens a gallery modal. The modal keeps
 * every photo attached to the review in a side column so the buyer can toggle
 * between them (same pattern as the product gallery), beside the review's own
 * details when the caller passes them in.
 */
export function ReviewPhotos({
  photos,
  testId,
  imageClassName,
  className = 'mt-3 flex flex-wrap gap-2',
  aside,
}: {
  photos: string[]
  testId: string
  imageClassName?: string
  className?: string
  aside?: ReactNode
}) {
  const { t, i18n } = useTranslation()
  const [activeIndex, setActiveIndex] = useState(0)
  const [open, setOpen] = useState(false)

  if (photos.length === 0) return null
  const active = photos[Math.min(activeIndex, photos.length - 1)]

  return (
    <>
      <ul className={className} data-testid={testId}>
        {photos.map((url, index) => (
          <li key={`${url}-${index}`}>
            <button
              type="button"
              onClick={() => {
                setActiveIndex(index)
                setOpen(true)
              }}
              aria-label={t('shop.reviews.photos.view')}
              className="shop-tile-surface shop-photo-tile relative block overflow-hidden rounded-xl border border-line-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              data-testid={`${testId}-button`}
            >
              <img
                src={url}
                alt=""
                loading="lazy"
                className={imageClassName ?? 'h-20 w-20 object-cover sm:h-24 sm:w-24'}
              />
            </button>
          </li>
        ))}
      </ul>
      <AppModal
        open={open}
        onOpenChange={setOpen}
        dir={i18n.dir()}
        testId={`${testId}-modal`}
        contentClassName="max-w-[min(94vw,980px)] p-3 pt-12 sm:p-4 sm:pt-12"
      >
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,270px)]">
          <div className="flex min-w-0 items-center justify-center rounded-xl bg-surface-soft">
            <img
              src={active}
              alt=""
              className="max-h-[65vh] w-full rounded-xl object-contain"
              data-testid={`${testId}-modal-image`}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            {aside}
            {photos.length > 1 && (
              <ul
                className="flex flex-wrap gap-2"
                data-testid={`${testId}-modal-thumbs`}
              >
                {photos.map((url, index) => {
                  const isActive = index === activeIndex
                  return (
                    <li key={`${url}-modal-${index}`}>
                      <button
                        type="button"
                        onClick={() => setActiveIndex(index)}
                        aria-pressed={isActive}
                        aria-label={t('shop.gallery.label', {
                          current: index + 1,
                          total: photos.length,
                        })}
                        className={`relative block h-16 w-16 overflow-hidden rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                          isActive
                            ? 'border-ink ring-1 ring-ink'
                            : 'border-line-strong hover:border-ink'
                        }`}
                        data-testid={`${testId}-modal-thumb-${index}`}
                      >
                        <img
                          src={url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      </AppModal>
    </>
  )
}

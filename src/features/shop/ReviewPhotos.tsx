'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa'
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
  const rtl = i18n.dir() === 'rtl'

  useEffect(() => {
    if (!open || photos.length < 2) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const forward = event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')
      setActiveIndex((current) =>
        forward
          ? (current + 1) % photos.length
          : (current - 1 + photos.length) % photos.length,
      )
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, photos.length, rtl])

  if (photos.length === 0) return null
  const active = photos[Math.min(activeIndex, photos.length - 1)]
  const PreviousIcon = rtl ? FaChevronRight : FaChevronLeft
  const NextIcon = rtl ? FaChevronLeft : FaChevronRight
  const next = () => setActiveIndex((current) => (current + 1) % photos.length)
  const previous = () =>
    setActiveIndex((current) => (current - 1 + photos.length) % photos.length)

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
              className="shop-tile-surface shop-photo-tile shop-review-photo relative block overflow-hidden rounded-xl border border-line-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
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
        contentClassName="w-[min(96vw,1200px)] max-w-[min(96vw,1200px)] max-h-[92vh] p-3 pt-12 sm:p-4 sm:pt-12"
      >
        {photos.length > 1 && (
          <div
            className="pointer-events-none absolute start-4 top-[2px] z-10 flex h-[44px] items-center"
            data-testid={`${testId}-modal-counter`}
          >
            <span className="text-sm font-semibold text-ink-muted">
              {t('shop.gallery.counter', {
                current: Math.min(activeIndex, photos.length - 1) + 1,
                total: photos.length,
              })}
            </span>
          </div>
        )}
        <div className="grid gap-0 md:grid-cols-[minmax(0,1fr)_minmax(0,270px)]">
          <div className="relative flex min-w-0 items-center justify-center overflow-hidden rounded-xl bg-surface-soft md:justify-end">
            <img
              src={active}
              alt=""
              className="max-h-[80vh] max-w-full rounded-xl object-contain"
              data-testid={`${testId}-modal-image`}
            />
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={previous}
                  aria-label={t('shop.gallery.previous')}
                  className="absolute start-2 top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-line-strong bg-surface-card/90 text-ink shadow-md backdrop-blur transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink sm:h-12 sm:w-12"
                  data-testid={`${testId}-modal-previous`}
                >
                  <PreviousIcon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={next}
                  aria-label={t('shop.gallery.next')}
                  className="absolute end-2 top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-line-strong bg-surface-card/90 text-ink shadow-md backdrop-blur transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink sm:h-12 sm:w-12"
                  data-testid={`${testId}-modal-next`}
                >
                  <NextIcon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden />
                </button>
              </>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-4 mr-4">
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
                        className={`shop-review-photo group relative block h-16 w-16 overflow-hidden rounded-lg border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                          isActive
                            ? 'border-ink ring-1 ring-ink'
                            : 'border-line-strong'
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

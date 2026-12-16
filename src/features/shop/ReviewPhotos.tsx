'use client'

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AppModal } from '@/components/ui/AppModal'

/** Review photo thumbnails; clicking one opens the photo in a modal. */
export function ReviewPhotos({
  photos,
  testId,
  imageClassName,
  className = 'mt-3 flex flex-wrap gap-2',
}: {
  photos: string[]
  testId: string
  imageClassName?: string
  className?: string
}) {
  const { t, i18n } = useTranslation()
  const [active, setActive] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  if (photos.length === 0) return null

  return (
    <>
      <ul className={className} data-testid={testId}>
        {photos.map((url, index) => (
          <li key={`${url}-${index}`}>
            <button
              type="button"
              onClick={() => {
                setActive(url)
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
        contentClassName="max-w-[min(92vw,900px)] p-3 pt-12 sm:p-4 sm:pt-12"
      >
        {active && (
          <img
            src={active}
            alt=""
            className="max-h-[78vh] w-full rounded object-contain"
          />
        )}
      </AppModal>
    </>
  )
}

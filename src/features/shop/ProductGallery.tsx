'use client'

import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { useTranslation } from 'react-i18next'
import { FaChevronLeft, FaChevronRight, FaExpand, FaTimes } from 'react-icons/fa'
import { SHOP_IMAGE_HEIGHT, SHOP_IMAGE_WIDTH, type ShopDesign } from './product'
import { ShopImage } from './ShopImage'

/** Slide labels for the photos a design actually has, in gallery order. */
type SlideKey = 'back' | 'front' | 'detail'

/** The label for a gallery source, so a one-sided design is not mislabeled. */
function slideKeyFor(src: string): SlideKey {
  if (src.endsWith('-back.png')) return 'back'
  if (src.endsWith('-front.png')) return 'front'
  return 'detail'
}

/** A horizontal touch gesture has to clear this many pixels to change slide. */
const SWIPE_MIN = 48
/** ...and be this much more horizontal than vertical, so scrolling never slides. */
const SWIPE_DOMINANCE = 1.2
/**
 * The product's back, front and print slides. The back leads because it carries
 * the large print.
 *
 * Clicking the photo opens the large centered viewer, where the slides can be
 * browsed with the arrows, thumbnails, keyboard or a swipe. The slider remains
 * a plain button row so it works from the keyboard and on touch.
 *
 * The photography is transparent PNG, so it sits directly on the page surface
 * with only the frame's border around it.
 */
export function ProductGallery({ design }: { design: ShopDesign }) {
  const { t, i18n } = useTranslation()
  const rtl = i18n.dir() === 'rtl'
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(false)
  const swallowClick = useRef(false)
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  const slides: readonly SlideKey[] = design.gallery.map(slideKeyFor)
  const slide = slides[index] ?? 'front'
  const altFor = (key: SlideKey) => `${design.name}, ${t(`shop.gallery.${key}`)}`

  // Warm every slide as soon as the page mounts. Without this, changing the
  // slide swaps `src` to a file the browser has never fetched, so the frame
  // stays blank until that request lands. The thumbnails alone are not enough:
  // they are small variants, not the full-size photo.
  useEffect(() => {
    for (const src of design.gallery) {
      const image = new window.Image()
      image.src = src
    }
  }, [design.gallery])

  const next = () => setIndex((current) => (current + 1) % slides.length)
  const previous = () =>
    setIndex((current) => (current - 1 + slides.length) % slides.length)

  function beginSwipe(event: React.TouchEvent) {
    // A two-finger gesture (pinch, browser zoom) is not a slide change.
    if (event.touches.length !== 1) {
      touchStart.current = null
      return
    }
    const touch = event.touches[0]
    touchStart.current = { x: touch.clientX, y: touch.clientY }
  }

  function finishSwipe(event: React.TouchEvent, blockClick: boolean) {
    const start = touchStart.current
    touchStart.current = null
    if (!start) return
    const touch = event.changedTouches[0]
    if (!touch) return
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * SWIPE_DOMINANCE) return

    // Forward is the direction the next slide enters from: right-to-left in
    // LTR, left-to-right in RTL.
    if (rtl ? dx > 0 : dx < 0) next()
    else previous()

    // A swipe ends in a click on the image button. Cancel that click at the
    // source where the browser allows it, and keep a very short fallback for
    // engines whose touch listener is passive - long enough to catch the
    // gesture's own click, short enough that a deliberate next tap still
    // opens the viewer.
    if (blockClick) {
      if (event.cancelable) event.preventDefault()
      swallowClick.current = true
      window.setTimeout(() => {
        swallowClick.current = false
      }, 120)
    }
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      if (rtl) next()
      else previous()
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      if (rtl) previous()
      else next()
    }
  }

  function openViewer() {
    if (swallowClick.current) {
      swallowClick.current = false
      return
    }
    setOpen(true)
  }

  const NextIcon = rtl ? FaChevronLeft : FaChevronRight
  const PreviousIcon = rtl ? FaChevronRight : FaChevronLeft

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <div className="shop-tile-surface shop-photo-tile relative overflow-hidden rounded-3xl">
          <button
            type="button"
            onClick={openViewer}
            className="relative block w-full touch-pan-y overflow-hidden"
            aria-label={t('shop.gallery.openModal')}
            data-testid="shop-gallery-main"
            onTouchStart={beginSwipe}
            onTouchEnd={(event) => finishSwipe(event, true)}
            onTouchCancel={() => {
              touchStart.current = null
            }}
          >
            <ShopImage
              src={design.gallery[index]}
              alt={altFor(slide)}
              width={SHOP_IMAGE_WIDTH}
              height={SHOP_IMAGE_HEIGHT}
              sizes="(max-width: 640px) 100vw, 60vw"
              loading="eager"
              preload
              withLoader
              wrapperClassName="relative block w-full"
              className="h-[68vh] max-h-[560px] min-h-[300px] w-full object-contain sm:h-[72vh] sm:max-h-[660px] lg:aspect-[3/4] lg:h-auto lg:max-h-none"
              data-testid="shop-gallery-image"
            />

            <span className="pointer-events-none absolute bottom-3 start-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-soft-black shadow-sm">
              {t('shop.gallery.counter', { current: index + 1, total: slides.length })}
            </span>
          </button>

          {/* Separate from the image button, so opening the large view never
              also toggles a hover state. */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="absolute end-3 top-3 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full bg-black/40 text-white shadow-sm backdrop-blur-sm transition-opacity hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
            aria-label={t('shop.gallery.openModal')}
            data-testid="shop-gallery-open"
          >
            <FaExpand className="h-6 w-6" aria-hidden />
          </button>
        </div>

        <button
          type="button"
          onClick={previous}
          aria-label={t('shop.gallery.previous')}
          className="absolute start-3 top-1/2 z-20 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white shadow-sm backdrop-blur-sm transition-opacity hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
          data-testid="shop-gallery-previous-inline"
        >
          <PreviousIcon className="h-6 w-6" aria-hidden />
        </button>
        <button
          type="button"
          onClick={next}
          aria-label={t('shop.gallery.next')}
          className="absolute end-3 top-1/2 z-20 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white shadow-sm backdrop-blur-sm transition-opacity hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
          data-testid="shop-gallery-next-inline"
        >
          <NextIcon className="h-6 w-6" aria-hidden />
        </button>
      </div>

      <div className="flex gap-2">
        {slides.map((key, slideIndex) => {
          const active = slideIndex === index
          return (
            <button
              key={key}
              type="button"
              onClick={() => setIndex(slideIndex)}
              aria-pressed={active}
              aria-label={t('shop.gallery.label', {
                current: slideIndex + 1,
                total: slides.length,
              })}
              className={`shop-tile-surface shop-photo-tile relative aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-xl border transition-colors sm:w-24 ${
                active
                  ? 'border-soft-black ring-1 ring-soft-black'
                  : 'border-line hover:border-line-strong'
              }`}
              data-testid={`shop-gallery-thumb-${slideIndex}`}
            >
              <ShopImage
                src={design.gallery[slideIndex]}
                alt=""
                width={SHOP_IMAGE_WIDTH}
                height={SHOP_IMAGE_HEIGHT}
                sizes="96px"
                loading={active ? 'eager' : 'lazy'}
                className="relative z-10 h-full w-full object-contain p-1"
              />
            </button>
          )
        })}
      </div>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="shop-overlay fixed inset-0 z-[1300] bg-black/80 backdrop-blur-sm" />
          <Dialog.Content
            className="fixed left-1/2 top-1/2 z-[1301] flex h-[94vh] max-h-[94vh] w-[min(96vw,1240px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#101010] text-white shadow-2xl outline-none data-[state=open]:animate-[app-modal-pop-in_260ms_cubic-bezier(0.34,1.3,0.64,1)_forwards] data-[state=closed]:animate-[app-modal-pop-out_150ms_ease-in_forwards]"
            aria-describedby={undefined}
            onKeyDown={onKeyDown}
            data-testid="shop-gallery-viewer"
          >
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <Dialog.Title className="truncate text-base font-semibold sm:text-lg">
                  {design.name}
                </Dialog.Title>
                <p className="mt-0.5 text-sm text-white/70">
                  {t('shop.gallery.counter', {
                    current: index + 1,
                    total: slides.length,
                  })}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Dialog.Close
                  className="inline-flex h-11 w-11 items-center justify-center text-white transition-opacity hover:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#101010]"
                  aria-label={t('shop.gallery.close')}
                  data-testid="shop-gallery-close"
                >
                  <FaTimes className="h-6 w-6" aria-hidden />
                </Dialog.Close>
              </div>
            </div>

            <div
              className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black/40"
              onTouchStart={beginSwipe}
              onTouchEnd={(event) => finishSwipe(event, false)}
              onTouchCancel={() => {
                touchStart.current = null
              }}
              data-testid="shop-gallery-viewer-canvas"
            >
              <ShopImage
                src={design.gallery[index]}
                alt={altFor(slide)}
                width={SHOP_IMAGE_WIDTH}
                height={SHOP_IMAGE_HEIGHT}
                sizes="(max-width: 640px) 94vw, 1200px"
                draggable={false}
                withLoader
                wrapperClassName="relative flex max-h-full max-w-full items-center justify-center"
                className="max-h-full max-w-full select-none object-contain"
                data-testid="shop-gallery-viewer-image"
              />
            </div>

            <div className="border-t border-white/10 px-4 py-3 sm:px-5">
              <div className="flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={previous}
                  aria-label={t('shop.gallery.previous')}
                  className="inline-flex h-12 w-12 items-center justify-center text-white transition-opacity hover:opacity-60"
                  data-testid="shop-gallery-previous"
                >
                  <PreviousIcon className="h-6 w-6" aria-hidden />
                </button>

                <div className="flex gap-2">
                  {slides.map((key, slideIndex) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setIndex(slideIndex)}
                      aria-pressed={slideIndex === index}
                      aria-label={t('shop.gallery.label', {
                        current: slideIndex + 1,
                        total: slides.length,
                      })}
                      className={`h-16 w-14 overflow-hidden rounded-md border transition-opacity ${
                        slideIndex === index
                          ? 'border-white opacity-100'
                          : 'border-white/30 opacity-60 hover:opacity-100'
                      }`}
                      data-testid={`shop-gallery-viewer-thumb-${slideIndex}`}
                    >
                      <ShopImage
                        src={design.gallery[slideIndex]}
                        alt=""
                        width={SHOP_IMAGE_WIDTH}
                        height={SHOP_IMAGE_HEIGHT}
                        sizes="44px"
                        className="h-full w-full object-contain p-0.5"
                      />
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={next}
                  aria-label={t('shop.gallery.next')}
                  className="inline-flex h-12 w-12 items-center justify-center text-white transition-opacity hover:opacity-60"
                  data-testid="shop-gallery-next"
                >
                  <NextIcon className="h-6 w-6" aria-hidden />
                </button>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import * as Dialog from '@radix-ui/react-dialog'
import { useTranslation } from 'react-i18next'
import {
  FaChevronLeft,
  FaChevronRight,
  FaRegTimesCircle,
  FaSearchMinus,
  FaSearchPlus,
} from 'react-icons/fa'
import { SHOP_IMAGE_HEIGHT, SHOP_IMAGE_WIDTH, type ShopDesign } from './product'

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
 * the large print. The main frame opens a full screen viewer where the photo
 * can be zoomed and panned; the slider itself is a plain button row so it works
 * from the keyboard and on touch.
 *
 * All photography is rendered on the same light product surface (bg-product),
 * which is deliberately light in both themes: the transparent photo shows the
 * frame's neutral tile, so the shirt reads as a product shot rather than a
 * picture with a coloured panel behind it.
 */
export function ProductGallery({ design }: { design: ShopDesign }) {
  const { t, i18n } = useTranslation()
  const rtl = i18n.dir() === 'rtl'
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const swallowNextClick = useRef(false)

  const slides: readonly SlideKey[] = design.gallery.map(slideKeyFor)
  const slide = slides[index] ?? 'front'
  const altFor = (key: SlideKey) => `${design.name}, ${t(`shop.gallery.${key}`)}`

  useEffect(() => {
    setZoomed(false)
  }, [index, open])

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
    // gesture's own click, short enough that a deliberate next tap opens the
    // viewer normally.
    if (blockClick) {
      if (event.cancelable) event.preventDefault()
      swallowNextClick.current = true
      window.setTimeout(() => {
        swallowNextClick.current = false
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

  const NextIcon = rtl ? FaChevronLeft : FaChevronRight
  const PreviousIcon = rtl ? FaChevronRight : FaChevronLeft

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[72px_1fr] sm:items-start sm:gap-4">
      <div className="order-2 flex gap-2 sm:order-none sm:col-start-1 sm:row-start-1 sm:flex-col">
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
              className={`relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-xl border bg-product transition-colors sm:w-full ${
                active
                  ? 'border-soft-black ring-1 ring-soft-black'
                  : 'border-line-soft hover:border-line-strong'
              }`}
              data-testid={`shop-gallery-thumb-${key}`}
            >
              <Image
                src={design.gallery[slideIndex]}
                alt=""
                width={SHOP_IMAGE_WIDTH}
                height={SHOP_IMAGE_HEIGHT}
                sizes="72px"
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </button>
          )
        })}
      </div>

      <div className="relative sm:col-start-2 sm:row-start-1">
        <button
          type="button"
          onClick={() => {
            if (swallowNextClick.current) {
              swallowNextClick.current = false
              return
            }
            setOpen(true)
          }}
          className="group relative block w-full touch-pan-y overflow-hidden rounded-3xl border border-line-soft bg-product"
          aria-label={t('shop.gallery.open')}
          data-testid="shop-gallery-main"
          onTouchStart={beginSwipe}
          onTouchEnd={(event) => finishSwipe(event, true)}
          onTouchCancel={() => {
            touchStart.current = null
          }}
        >
          <Image
            src={design.gallery[index]}
            alt={altFor(slide)}
            width={SHOP_IMAGE_WIDTH}
            height={SHOP_IMAGE_HEIGHT}
            sizes="(max-width: 640px) 100vw, 60vw"
            className="aspect-[4/5] w-full object-contain transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            data-testid="shop-gallery-image"
          />
          <span
            className="pointer-events-none absolute end-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-soft-black shadow-sm transition-transform group-hover:scale-105"
            aria-hidden
          >
            <FaSearchPlus className="h-4 w-4" />
          </span>
          <span className="pointer-events-none absolute bottom-3 start-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-soft-black shadow-sm">
            {t('shop.gallery.counter', { current: index + 1, total: slides.length })}
          </span>
        </button>

        <button
          type="button"
          onClick={previous}
          aria-label={t('shop.gallery.previous')}
          className="absolute start-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-soft-black shadow-sm transition-colors hover:bg-white"
          data-testid="shop-gallery-previous-inline"
        >
          <PreviousIcon className="h-4 w-4" aria-hidden />
        </button>
        <button
          type="button"
          onClick={next}
          aria-label={t('shop.gallery.next')}
          className="absolute end-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-soft-black shadow-sm transition-colors hover:bg-white"
          data-testid="shop-gallery-next-inline"
        >
          <NextIcon className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[1300] bg-black/85 backdrop-blur-sm" />
          <Dialog.Content
            className="fixed inset-0 z-[1301] flex flex-col bg-black/95 text-white outline-none"
            aria-describedby={undefined}
            onKeyDown={onKeyDown}
            data-testid="shop-gallery-viewer"
          >
            <div className="flex items-start justify-between gap-4 px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <Dialog.Title className="truncate text-sm font-semibold sm:text-base">
                  {design.name}
                </Dialog.Title>
                <p className="mt-0.5 text-xs text-white/60">
                  {t(`shop.gallery.${slide}`)} ·{' '}
                  {t('shop.gallery.counter', { current: index + 1, total: slides.length })}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomed((value) => !value)}
                  aria-pressed={zoomed}
                  aria-label={zoomed ? t('shop.gallery.zoomOut') : t('shop.gallery.zoomIn')}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
                  data-testid="shop-gallery-zoom"
                >
                  {zoomed ? (
                    <FaSearchMinus className="h-4 w-4" aria-hidden />
                  ) : (
                    <FaSearchPlus className="h-4 w-4" aria-hidden />
                  )}
                </button>
                <Dialog.Close
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
                  aria-label={t('shop.gallery.close')}
                  data-testid="shop-gallery-close"
                >
                  <FaRegTimesCircle className="h-4 w-4" aria-hidden />
                </Dialog.Close>
              </div>
            </div>

            <div
              className={`flex flex-1 overflow-auto px-3 pb-3 sm:px-16 ${
                zoomed
                  ? 'items-start justify-start'
                  : 'touch-pan-y items-center justify-center'
              }`}
              data-testid="shop-gallery-viewer-canvas"
              onTouchStart={(event) => {
                // While zoomed the same gesture pans the photo, so it must not
                // also change the slide.
                if (!zoomed) beginSwipe(event)
              }}
              onTouchEnd={(event) => {
                if (!zoomed) finishSwipe(event, false)
              }}
              onTouchCancel={() => {
                touchStart.current = null
              }}
            >
              <Image
                src={design.gallery[index]}
                alt={altFor(slide)}
                width={SHOP_IMAGE_WIDTH}
                height={SHOP_IMAGE_HEIGHT}
                sizes="(max-width: 640px) 175vw, 130vw"
                className={
                  zoomed
                    ? 'w-[175%] max-w-none rounded-md sm:w-[130%]'
                    : 'max-h-full max-w-full object-contain'
                }
                data-testid="shop-gallery-viewer-image"
              />
            </div>

            <div className="flex flex-col gap-3 px-4 py-3 sm:px-6">
              <div className="flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={previous}
                  aria-label={t('shop.gallery.previous')}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white transition-colors hover:bg-white/10"
                  data-testid="shop-gallery-previous"
                >
                  <PreviousIcon className="h-4 w-4" aria-hidden />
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
                      className={`h-14 w-11 overflow-hidden rounded-md border bg-product transition-opacity ${
                        slideIndex === index
                          ? 'border-white opacity-100'
                          : 'border-white/30 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <Image
                        src={design.gallery[slideIndex]}
                        alt=""
                        width={SHOP_IMAGE_WIDTH}
                        height={SHOP_IMAGE_HEIGHT}
                        sizes="44px"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={next}
                  aria-label={t('shop.gallery.next')}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white transition-colors hover:bg-white/10"
                  data-testid="shop-gallery-next"
                >
                  <NextIcon className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

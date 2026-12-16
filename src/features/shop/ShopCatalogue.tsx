'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { useTranslation } from 'react-i18next'
import {
  FaArrowLeft,
  FaArrowRight,
  FaChevronLeft,
  FaChevronRight,
  FaSearch,
  FaTimes,
} from 'react-icons/fa'
import { Link } from '@/router'
import {
  SHOP_COLOUR_SWATCH,
  SHOP_COLOURS,
  SHOP_IMAGE_HEIGHT,
  SHOP_IMAGE_WIDTH,
  SHOP_RATING_FILTERS,
  filterShopDesigns,
  pickShopHero,
  shopThemeName,
  shopThemeOptions,
  sortShopDesigns,
  type ShopDesign,
  type ShopSize,
  type ShopSort,
  type ShopTheme,
} from './product'
import {
  EMPTY_SHOP_FILTERS,
  hasShopFilters,
  parseShopFilters,
  serializeShopFilters,
  type ShopFilters,
} from './filters'
import { ProductCard } from './ProductCard'
import { ShopCatalogueSkeleton } from './ShopCatalogueSkeleton'
import { AppSelect } from '@/components/ui/AppSelect'
import { FadeList } from '@/components/ui/Fade'

/**
 * Designs per catalogue page. A multiple of the three-column grid so every
 * page ends on a full row instead of one or two orphaned cards.
 */
const PAGE_SIZE = 15

function readPage(search: string): number {
  const raw = new URLSearchParams(search).get('page')
  const parsed = raw === null ? 1 : Number.parseInt(raw, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1
}

function FilterChip({
  active,
  onClick,
  testId,
  swatch,
  children,
}: {
  active: boolean
  onClick: () => void
  testId: string
  swatch?: string
  children: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-testid={testId}
      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card ${
        active
          ? 'border-ink bg-ink text-surface-card'
          : 'border-line-strong bg-surface-card text-ink hover:bg-surface-soft'
      }`}
    >
      {swatch && (
        <span
          aria-hidden
          className="h-3 w-3 shrink-0 rounded-full ring-1 ring-[var(--shop-swatch-ring)]"
          style={{ backgroundColor: swatch }}
        />
      )}
      {children}
    </button>
  )
}

interface ShopCatalogueProps {
  designs: readonly ShopDesign[]
  unitPrice: number | null
  stock?: Record<ShopSize, number> | null
  /** A theme landing page: the theme is fixed and its chips are hidden. */
  lockedTheme?: ShopTheme
  /**
   * The rotating hero pool, selected on the server so the first render and
   * hydration use the same designs. When omitted, the featured design plus
   * the next catalogue designs are used, with no client-side reshuffle.
   */
  heroDesigns?: readonly ShopDesign[]
}

/**
 * The collection index: a compact editorial hero, then the design grid. The
 * filters live in the URL, so a filtered view can be linked, reopened and
 * walked back with the browser buttons. They are applied on the client rather
 * than the server so the full catalogue stays in the HTML for search engines
 * and the curated grid order is never rebuilt.
 */
export function ShopCatalogue({
  designs: catalogue,
  unitPrice,
  stock = null,
  lockedTheme,
  heroDesigns,
}: ShopCatalogueProps) {
  const { t, i18n } = useTranslation()
  const [filters, setFilters] = useState<ShopFilters>(
    lockedTheme ? { ...EMPTY_SHOP_FILTERS, theme: lockedTheme } : EMPTY_SHOP_FILTERS,
  )
  const [page, setPage] = useState(1)
  const [heroStep, setHeroStep] = useState(0)
  // The first hero photo and its stacked shirt must both load before the logo
  // fades out and the hero and catalogue appear together.
  const [mainLoaded, setMainLoaded] = useState(false)
  const [stackLoaded, setStackLoaded] = useState(false)
  const [logoHidden, setLogoHidden] = useState(false)
  const [contentShown, setContentShown] = useState(false)
  // Crossfades the loading skeleton into the mounted catalogue.
  const [skeletonOverlay, setSkeletonOverlay] = useState(true)
  const [skeletonFade, setSkeletonFade] = useState(false)
  const heroImage = useRef<HTMLImageElement>(null)
  const stackImage = useRef<HTMLImageElement>(null)
  // The hero shows the brand mark and shirts together from the start.
  // All images are visible immediately; no staged fade.
  const [heroPool] = useState<ShopDesign[]>(() => {
    if (heroDesigns && heroDesigns.length > 0) return heroDesigns.slice()
    const lead = pickShopHero(catalogue)
    if (!lead) return []
    return [lead, ...catalogue.filter((design) => design.slug !== lead.slug)].slice(0, 5)
  })

  // Read the deep link after hydration, then follow back/forward. A theme page
  // always reapplies its own theme even if the URL names another one.
  useEffect(() => {
    function applyUrl() {
      const fromUrl = parseShopFilters(window.location.search)
      setFilters(lockedTheme ? { ...fromUrl, theme: lockedTheme } : fromUrl)
      setPage(readPage(window.location.search))
    }
    applyUrl()
    window.addEventListener('popstate', applyUrl)
    return () => window.removeEventListener('popstate', applyUrl)
  }, [lockedTheme])

  useEffect(() => {
    if (heroImage.current?.complete) setMainLoaded(true)
    if (stackImage.current?.complete) setStackLoaded(true)
  }, [])

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setSkeletonFade(true))
    const timer = window.setTimeout(() => setSkeletonOverlay(false), 320)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [])

  const firstDesign = heroPool[0]
  const heroImagesReady =
    firstDesign === undefined ||
    (mainLoaded && (firstDesign.gallery[1] === undefined || stackLoaded))

  useEffect(() => {
    if (lockedTheme) return
    if (firstDesign === undefined) {
      setContentShown(true)
      return
    }
    if (!heroImagesReady) return
    setLogoHidden(true)
    // Let the logo finish fading out before the hero and cards fade in.
    const timer = window.setTimeout(() => setContentShown(true), 350)
    return () => window.clearTimeout(timer)
  }, [lockedTheme, firstDesign, heroImagesReady])

  /**
   * Filter clicks create history entries; typing replaces the current one so a
   * search of ten characters does not leave ten back-button stops.
   */
  function commitFilters(next: ShopFilters, mode: 'push' | 'replace') {
    const resolved = lockedTheme ? { ...next, theme: lockedTheme } : next
    setFilters(resolved)
    // Any filter change starts the results from the first page.
    setPage(1)
    const url = `${window.location.pathname}${serializeShopFilters(resolved)}${window.location.hash}`
    if (mode === 'push') window.history.pushState(null, '', url)
    else window.history.replaceState(null, '', url)
  }

  function goToPage(next: number, totalPages: number) {
    const target = Math.min(totalPages, Math.max(1, next))
    setPage(target)
    const params = new URLSearchParams(serializeShopFilters(filters).replace(/^\?/, ''))
    if (target > 1) params.set('page', String(target))
    else params.delete('page')
    const query = params.toString()
    window.history.pushState(
      null,
      '',
      `${window.location.pathname}${query === '' ? '' : `?${query}`}${window.location.hash}`,
    )
  }

  const designs = sortShopDesigns(
    filterShopDesigns(
      catalogue,
      filters.colour,
      filters.theme,
      filters.query,
      filters.minRating,
    ),
    filters.sort,
    i18n.language,
  )
  const filtered = hasShopFilters(filters)
  // The hero rotates through the server-selected designs, front and back
  // together, every 10 seconds. All slides are stacked so the swap is a
  // crossfade rather than a blank frame while a new photo loads.
  const totalPages = Math.max(1, Math.ceil(designs.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const visibleDesigns = designs.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )
  const rtl = i18n.dir() === 'rtl'
  const BackIcon = rtl ? FaArrowRight : FaArrowLeft
  const PagePreviousIcon = rtl ? FaChevronRight : FaChevronLeft
  const PageNextIcon = rtl ? FaChevronLeft : FaChevronRight

  useEffect(() => {
    if (heroPool.length < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      setHeroStep((step) => step + 1)
    }, 10_000)
    return () => window.clearInterval(timer)
  }, [heroPool.length])

  function resetFilters() {
    commitFilters(EMPTY_SHOP_FILTERS, 'push')
  }

  const themeChoices = shopThemeOptions(catalogue)
  const themeLabel = (theme: ShopTheme) =>
    t(`shop.themes.${theme}`, { defaultValue: shopThemeName(theme) })

  return (
    <main className="shop-page below-chrome shop-scope relative min-h-screen bg-surface-page pb-24">
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        {lockedTheme ? (
          <section className="mt-8 max-w-2xl" data-testid="shop-theme-intro">
            {/* A back button replaces the old "all designs" text link, so the
                way out of a theme page reads as navigation, not a heading. */}
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface-card px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
              data-testid="shop-back"
            >
              <BackIcon className="h-3 w-3" aria-hidden />
              {t('shop.backToShop')}
            </Link>
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.3em] text-ink-muted">
              {t('shop.themesLabel')}
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              {t(`shop.themePages.${lockedTheme}.title`)}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
              {t(`shop.themePages.${lockedTheme}.intro`)}
            </p>
          </section>
        ) : (
          // One composed panel: the title block and the featured shirt share a
          // tinted surface instead of sitting in two columns with a gap. On
          // wide screens the photo tucks slightly under the copy column.
          <section
            className="shop-hero-panel mt-6"
            data-testid="shop-hero"
            data-revealed={contentShown ? 'true' : 'false'}
          >
          <div className="relative flex min-h-[440px] items-center overflow-hidden rounded-3xl md:min-h-[560px]">
            {heroPool.map((design, index) => {
              // Only the first slide loads before the reveal, so the extra
              // slides do not compete with the first shirt for bandwidth.
              if (index > 0 && !contentShown) return null
              const active = index === heroStep % Math.max(1, heroPool.length)
              return (
                <div
                  key={design.slug}
                  aria-hidden={!active}
                  className={`absolute inset-0 transition-opacity duration-1000 ease-out motion-reduce:transition-none ${
                    active ? 'opacity-100' : 'pointer-events-none opacity-0'
                  }`}
                >
                  {/* The front shirt stacks behind the main one, so the hero
                      reads as a pair of shirts again rather than a single
                      photo with a thumbnail strip. */}
                  {design.gallery[1] && (
                    <Image
                      ref={index === 0 ? stackImage : undefined}
                      src={design.gallery[1]}
                      alt=""
                      aria-hidden
                      width={SHOP_IMAGE_WIDTH}
                      height={SHOP_IMAGE_HEIGHT}
                      sizes="(max-width: 768px) 100vw, 640px"
                      priority={index === 0}
                      loading={index === 0 ? 'eager' : 'lazy'}
                      onLoad={index === 0 ? () => setStackLoaded(true) : undefined}
                      className="shop-hero-stack-shirt shop-hero-img"
                    />
                  )}
                  <Link
                    to={`/shop/products/${design.slug}`}
                    className="shop-hero-shirt-link"
                    aria-label={design.name}
                    data-testid={active ? 'shop-hero-link' : undefined}
                    tabIndex={active ? 0 : -1}
                  >
                    <Image
                      ref={index === 0 ? heroImage : undefined}
                      src={design.gallery[0]}
                      alt={active ? design.name : ''}
                      width={SHOP_IMAGE_WIDTH}
                      height={SHOP_IMAGE_HEIGHT}
                      sizes="(max-width: 768px) 100vw, 640px"
                      priority={index === 0}
                      loading={index === 0 ? 'eager' : 'lazy'}
                      onLoad={index === 0 ? () => setMainLoaded(true) : undefined}
                      className={`shop-hero-img shop-hero-img-late h-full w-full scale-95 object-cover object-center transition-transform duration-1000 ${
                        rtl ? 'rotate-[10deg]' : '-rotate-[10deg]'
                      }`}
                    />
                  </Link>
                </div>
              )
            })}
            {/* The brand mark holds the centre while the shirts arrive. It
                fades out smoothly before the hero and cards appear together. */}
            <div
              aria-hidden
              data-testid="shop-hero-loading-mark"
              className={`pointer-events-none absolute inset-0 z-[5] flex items-center justify-center transition-opacity duration-[350ms] ease-out motion-reduce:transition-none ${
                logoHidden ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <Image
                src="/images/M-LIGHT-T.png"
                alt=""
                width={506}
                height={388}
                priority
                className="shop-hero-loader h-auto w-[46%] max-w-[260px]"
              />
            </div>
            <div className="shop-hero-content relative z-10 flex h-full w-full items-center px-4 py-8">
              <div className="flex w-full -rotate-6 translate-y-10 flex-col items-start text-start ms-4 sm:ms-12 md:w-1/2">
                <h1 className="shop-hero-title whitespace-nowrap text-4xl font-black leading-[0.95] tracking-tight text-ink sm:text-5xl md:text-5xl lg:text-6xl xl:text-7xl">
                  {t('shop.hero.title')}
                </h1>
                <a
                  href="#collection"
                  className="mt-8 inline-flex items-center justify-center rounded-full border-2 border-[var(--shop-cta-border)] bg-ink px-6 py-3 text-base font-semibold text-surface-card transition-colors duration-300 ease-out hover:bg-soft-red hover:text-soft-white"
                  data-testid="shop-hero-cta"
                >
                  {t('shop.hero.cta')}
                </a>
              </div>
            </div>
          </div>
        </section>
        )}

        <section id="collection" className="mt-14 scroll-mt-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {t('shop.catalogueHeading')}
              </h2>
            </div>
          </div>

          <div
            className="shop-tile-surface mt-6 rounded-2xl p-4 sm:p-5"
            data-testid="shop-filters"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <p className="text-base font-semibold text-ink">{t('shop.filters.title')}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p
                  className="text-sm font-medium text-ink"
                  role="status"
                  aria-live="polite"
                  data-testid="shop-filter-count"
                >
                  {t('shop.filters.showing', {
                    count: designs.length,
                    total: catalogue.length,
                  })}
                </p>
                <span className="text-sm text-ink-muted">
                  <AppSelect
                    value={filters.sort}
                    onChange={(value) =>
                      commitFilters({ ...filters, sort: value as ShopSort }, 'push')
                    }
                    ariaLabel={t('shop.filters.sortLabel')}
                    testId="shop-sort"
                    className="app-select-pill"
                  >
                    <option value="curated">{t('shop.filters.sortCurated')}</option>
                    <option value="name">{t('shop.filters.sortName')}</option>
                    <option value="rating">{t('shop.filters.sortRating')}</option>
                  </AppSelect>
                </span>
                {filtered && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-sm font-semibold text-ink underline underline-offset-4 hover:text-ink-muted"
                    data-testid="shop-filter-clear"
                  >
                    {t('shop.filters.clear')}
                  </button>
                )}
              </div>
            </div>

            <div className="relative mt-4">
              <label htmlFor="shop-search" className="sr-only">
                {t('shop.filters.searchLabel')}
              </label>
              <FaSearch
                className="pointer-events-none absolute end-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden
              />
              <input
                id="shop-search"
                type="search"
                value={filters.query}
                onChange={(event) =>
                  commitFilters({ ...filters, query: event.target.value }, 'replace')
                }
                onKeyDown={(event) => {
                  if (event.key === 'Escape' && filters.query !== '') {
                    event.preventDefault()
                    commitFilters({ ...filters, query: '' }, 'replace')
                  }
                }}
                placeholder={t('shop.filters.searchPlaceholder')}
                autoComplete="off"
                aria-controls="shop-grid"
                className="w-full rounded-full border border-line-strong bg-surface-card py-2.5 pe-10 ps-10 text-base text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card [&::-webkit-search-cancel-button]:appearance-none"
                data-testid="shop-search"
              />
              {filters.query !== '' && (
                <button
                  type="button"
                  onClick={() => commitFilters({ ...filters, query: '' }, 'replace')}
                  className="absolute start-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink"
                  aria-label={t('shop.filters.clearSearch')}
                  data-testid="shop-search-clear"
                >
                  <FaTimes className="h-3 w-3" aria-hidden />
                </button>
              )}
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <fieldset className="min-w-0">
                <legend className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">
                  {t('shop.filters.colour')}
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  <FilterChip
                    active={filters.colour === null}
                    onClick={() => commitFilters({ ...filters, colour: null }, 'push')}
                    testId="shop-filter-colour-all"
                  >
                    {t('shop.filters.all')}
                  </FilterChip>
                  {SHOP_COLOURS.map((option) => (
                    <FilterChip
                      key={option}
                      active={filters.colour === option}
                      onClick={() => commitFilters({ ...filters, colour: option }, 'push')}
                      testId={`shop-filter-colour-${option}`}
                      swatch={SHOP_COLOUR_SWATCH[option]}
                    >
                      {t(`shop.colours.${option}`)}
                    </FilterChip>
                  ))}
                </div>
              </fieldset>

              {!lockedTheme && (
                <fieldset className="min-w-0">
                  <legend className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">
                    {t('shop.filters.theme')}
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <FilterChip
                      active={filters.theme === null}
                      onClick={() => commitFilters({ ...filters, theme: null }, 'push')}
                      testId="shop-filter-theme-all"
                    >
                      {t('shop.filters.all')}
                    </FilterChip>
                    {themeChoices.map((option) => (
                      <FilterChip
                        key={option}
                        active={filters.theme === option}
                        onClick={() => commitFilters({ ...filters, theme: option }, 'push')}
                        testId={`shop-filter-theme-${option}`}
                      >
                        {themeLabel(option)}
                      </FilterChip>
                    ))}
                  </div>
                </fieldset>
              )}

              <fieldset className="min-w-0">
                <legend className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">
                  {t('shop.filters.rating')}
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  <FilterChip
                    active={filters.minRating === null}
                    onClick={() => commitFilters({ ...filters, minRating: null }, 'push')}
                    testId="shop-filter-rating-all"
                  >
                    {t('shop.filters.all')}
                  </FilterChip>
                  {SHOP_RATING_FILTERS.map((option) => (
                    <FilterChip
                      key={option}
                      active={filters.minRating === option}
                      onClick={() => commitFilters({ ...filters, minRating: option }, 'push')}
                      testId={`shop-filter-rating-${option}`}
                    >
                      {t('shop.filters.ratingMin', { count: option })}
                    </FilterChip>
                  ))}
                </div>
              </fieldset>
            </div>
          </div>

          {designs.length > 0 ? (
            <>
                          <FadeList
                id="shop-grid"
                items={visibleDesigns}
                keyOf={(design) => design.slug}
                className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:gap-x-6"
                testId="shop-grid"
                render={(design) => (
                  <ProductCard design={design} unitPrice={unitPrice} stock={stock} />
                )}
              />
            {totalPages === 1 && (
              <div className="mt-8 h-9" aria-hidden />
            )}
            {totalPages > 1 && (
              <nav
                className="mt-8 flex items-center justify-center gap-2"
                aria-label={t('shop.filters.paginationLabel')}
                data-testid="shop-pagination"
              >
                <button
                  type="button"
                  onClick={() => goToPage(currentPage - 1, totalPages)}
                  disabled={currentPage === 1}
                  aria-label={t('shop.filters.previousPage')}
                  className="inline-flex h-9 w-9 items-center justify-center text-ink transition-colors hover:text-ink-muted disabled:cursor-not-allowed disabled:opacity-40"
                  data-testid="shop-pagination-previous"
                >
                  <PagePreviousIcon className="h-3.5 w-3.5" aria-hidden />
                </button>
                <span className="text-sm font-medium text-ink-muted" aria-live="polite">
                  {t('shop.filters.page', { page: currentPage, pages: totalPages })}
                </span>
                <button
                  type="button"
                  onClick={() => goToPage(currentPage + 1, totalPages)}
                  disabled={currentPage === totalPages}
                  aria-label={t('shop.filters.nextPage')}
                  className="inline-flex h-9 w-9 items-center justify-center text-ink transition-colors hover:text-ink-muted disabled:cursor-not-allowed disabled:opacity-40"
                  data-testid="shop-pagination-next"
                >
                  <PageNextIcon className="h-3.5 w-3.5" aria-hidden />
                </button>
              </nav>
            )}
            </>
          ) : (
            <div
              className="mt-7 rounded-2xl border border-line-soft bg-surface-card px-6 py-12 text-center"
              data-testid="shop-filter-empty"
            >
              <span
                className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface-soft text-ink-muted"
                aria-hidden
              >
                <FaSearch className="h-5 w-5" />
              </span>
              <p className="mt-4 text-base font-semibold text-ink">{t('shop.filters.empty')}</p>
              <p className="mx-auto mt-2 max-w-md text-base leading-relaxed text-ink-muted">
                {t('shop.filters.emptyHint')}
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 inline-flex rounded-full bg-ink px-5 py-2.5 text-base font-semibold text-surface-card transition-colors hover:bg-ink/90"
                data-testid="shop-filter-empty-clear"
              >
                {t('shop.filters.clear')}
              </button>
            </div>
          )}
        </section>
      </div>
      {skeletonOverlay && (
        <div
          className={`pointer-events-none absolute inset-0 z-30 transition-opacity duration-300 ease-out motion-reduce:transition-none ${
            skeletonFade ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <ShopCatalogueSkeleton overlay />
        </div>
      )}
    </main>
  )
}

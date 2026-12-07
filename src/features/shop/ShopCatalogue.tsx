'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { useTranslation } from 'react-i18next'
import {
  FaChevronDown,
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
  SHOP_THEMES,
  filterShopDesigns,
  pickShopHero,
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
      className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-[10px] border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page ${
        active
          ? 'border-ink bg-ink text-surface-page'
          : 'border-line-soft bg-surface-card text-ink hover:bg-surface-soft'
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
  // The server picks the rotating pool once per request. Starting from that
  // exact list keeps loading and hydration on the same image: selecting a
  // second random pool here used to flash the hero on every reload.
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
    filterShopDesigns(catalogue, filters.colour, filters.theme, filters.query),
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

  return (
    <main className="shop-page below-chrome shop-scope min-h-screen bg-surface-page pb-24">
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        {lockedTheme ? (
          <section className="mt-8 max-w-2xl" data-testid="shop-theme-intro">
            {/* The old header strip carried the only "all designs" link on
                this page. A compact breadcrumb keeps the way back without a
                second strip above the collection. */}
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted transition-colors hover:text-ink"
              data-testid="shop-all-designs-link"
            >
              {rtl ? (
                <FaChevronRight className="h-2.5 w-2.5" aria-hidden />
              ) : (
                <FaChevronLeft className="h-2.5 w-2.5" aria-hidden />
              )}
              {t('shop.nav.all')}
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
        // Two columns on desktop: the copy sits beside the shirt instead of
        // over the print, so the headline needs no outline. On phones the copy
        // stacks above the photo.
        <section className="mt-6" data-testid="shop-hero">
          <div className="grid overflow-hidden rounded-2xl border border-line-soft bg-surface-soft md:grid-cols-2">
            <div className="relative z-10 flex flex-col items-start justify-center px-6 py-10 sm:px-10 md:py-16">
              <h1 className="shop-hero-title text-balance text-4xl font-black leading-[1.05] tracking-tight text-ink sm:text-5xl lg:text-6xl">
                {t('shop.hero.title')}
              </h1>
              <a
                href="#collection"
                className="mt-8 inline-flex h-11 items-center justify-center rounded-xl bg-[var(--shop-button)] px-6 text-base font-semibold text-[var(--shop-button-ink)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-soft"
                data-testid="shop-hero-cta"
              >
                {t('shop.hero.cta')}
              </a>
            </div>
            <div className="relative min-h-[320px] overflow-hidden md:min-h-[520px]">
              {heroPool.map((design, index) => {
                const active = index === heroStep % Math.max(1, heroPool.length)
                return (
                  <div
                    key={design.slug}
                    aria-hidden={!active}
                    className={`absolute inset-0 transition-opacity duration-1000 ease-out motion-reduce:transition-none ${
                      active ? 'opacity-100' : 'pointer-events-none opacity-0'
                    }`}
                  >
                    {design.gallery[1] && (
                      <Image
                        src={design.gallery[1]}
                        alt=""
                        aria-hidden
                        width={SHOP_IMAGE_WIDTH}
                        height={SHOP_IMAGE_HEIGHT}
                        sizes="(max-width: 767px) 100vw, 50vw"
                        loading={index === 0 ? 'eager' : 'lazy'}
                        className="shop-hero-stack-shirt"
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
                        src={design.gallery[0]}
                        alt={active ? design.name : ''}
                        width={SHOP_IMAGE_WIDTH}
                        height={SHOP_IMAGE_HEIGHT}
                        sizes="(max-width: 767px) 100vw, 50vw"
                        priority={index === 0}
                        loading={index === 0 ? 'eager' : 'lazy'}
                        className={`h-full w-full scale-95 object-cover object-center transition-transform duration-1000 ${
                          rtl ? 'rotate-[10deg]' : '-rotate-[10deg]'
                        }`}
                      />
                    </Link>
                  </div>
                )
              })}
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

          <div className="mt-6" data-testid="shop-filters">
            <h3 className="sr-only">{t('shop.filters.title')}</h3>
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <label htmlFor="shop-search" className="sr-only">
                  {t('shop.filters.searchLabel')}
                </label>
                <FaSearch
                  className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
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
                  className="h-11 w-full rounded-[10px] border border-[var(--shop-input-line)] bg-[var(--shop-input)] pe-10 ps-10 text-base text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page [&::-webkit-search-cancel-button]:appearance-none"
                  data-testid="shop-search"
                />
                {filters.query !== '' && (
                  <button
                    type="button"
                    onClick={() => commitFilters({ ...filters, query: '' }, 'replace')}
                    className="absolute end-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                    aria-label={t('shop.filters.clearSearch')}
                    data-testid="shop-search-clear"
                  >
                    <FaTimes className="h-3 w-3" aria-hidden />
                  </button>
                )}
              </div>
              <label className="relative inline-flex shrink-0 items-center text-sm text-ink-muted">
                <span className="sr-only">{t('shop.filters.sortLabel')}</span>
                <select
                  value={filters.sort}
                  onChange={(event) =>
                    commitFilters(
                      { ...filters, sort: event.target.value as ShopSort },
                      'push',
                    )
                  }
                  className="h-11 appearance-none rounded-[10px] border border-[var(--shop-input-line)] bg-[var(--shop-input)] pe-9 ps-3 text-sm font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
                  data-testid="shop-sort"
                >
                  <option value="curated">{t('shop.filters.sortCurated')}</option>
                  <option value="name">{t('shop.filters.sortName')}</option>
                </select>
                <FaChevronDown
                  className="pointer-events-none absolute end-3 h-3 w-3 text-ink-muted"
                  aria-hidden
                />
              </label>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p
                className="text-sm text-ink-muted"
                role="status"
                aria-live="polite"
                data-testid="shop-filter-count"
              >
                {t('shop.filters.showing', {
                  count: designs.length,
                  total: catalogue.length,
                })}
              </p>
              {filtered && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-sm font-semibold text-ink underline underline-offset-4 hover:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
                  data-testid="shop-filter-clear"
                >
                  {t('shop.filters.clear')}
                </button>
              )}
            </div>

            <div className="mt-4 space-y-3">
              <fieldset className="min-w-0">
                <legend className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">
                  {t('shop.filters.colour')}
                </legend>
                <div className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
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
                  <div className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
                    <FilterChip
                      active={filters.theme === null}
                      onClick={() => commitFilters({ ...filters, theme: null }, 'push')}
                      testId="shop-filter-theme-all"
                    >
                      {t('shop.filters.all')}
                    </FilterChip>
                    {SHOP_THEMES.map((option) => (
                      <FilterChip
                        key={option}
                        active={filters.theme === option}
                        onClick={() => commitFilters({ ...filters, theme: option }, 'push')}
                        testId={`shop-filter-theme-${option}`}
                      >
                        {t(`shop.themes.${option}`)}
                      </FilterChip>
                    ))}
                  </div>
                </fieldset>
              )}
            </div>
          </div>

          {designs.length > 0 ? (
            <>
            <ul
              id="shop-grid"
              className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:gap-8"
              data-testid="shop-grid"
            >
              {visibleDesigns.map((design) => (
                <li key={design.slug}>
                  <ProductCard design={design} unitPrice={unitPrice} stock={stock} />
                </li>
              ))}
            </ul>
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
    </main>
  )
}

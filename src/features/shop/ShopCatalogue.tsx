'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { useTranslation } from 'react-i18next'
import { FaChevronDown, FaSearch, FaTimes } from 'react-icons/fa'
import { Link } from '@/router'
import {
  SHOP_COLOUR_SWATCH,
  SHOP_COLOURS,
  SHOP_DESIGNS,
  SHOP_IMAGE_HEIGHT,
  SHOP_IMAGE_WIDTH,
  SHOP_THEMES,
  filterShopDesigns,
  sortShopDesigns,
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
import { ShopHeader } from './ShopHeader'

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
      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card ${
        active
          ? 'border-ink bg-ink text-surface-card'
          : 'border-line-strong bg-surface-card text-ink hover:bg-surface-soft'
      }`}
    >
      {swatch && (
        <span
          aria-hidden
          className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/15"
          style={{ backgroundColor: swatch }}
        />
      )}
      {children}
    </button>
  )
}

interface ShopCatalogueProps {
  unitPrice: number | null
  shipping: number | null
  paypalReady: boolean
  stock?: Record<ShopSize, number> | null
  /** A theme landing page: the theme is fixed and its chips are hidden. */
  lockedTheme?: ShopTheme
}

/**
 * The collection index: a compact editorial hero, then the design grid. The
 * filters live in the URL, so a filtered view can be linked, reopened and
 * walked back with the browser buttons. They are applied on the client rather
 * than the server so the full catalogue stays in the HTML for search engines
 * and the curated grid order is never rebuilt.
 */
export function ShopCatalogue({
  unitPrice,
  shipping,
  paypalReady,
  stock = null,
  lockedTheme,
}: ShopCatalogueProps) {
  const { t, i18n } = useTranslation()
  const [filters, setFilters] = useState<ShopFilters>(
    lockedTheme ? { ...EMPTY_SHOP_FILTERS, theme: lockedTheme } : EMPTY_SHOP_FILTERS,
  )

  // Read the deep link after hydration, then follow back/forward. A theme page
  // always reapplies its own theme even if the URL names another one.
  useEffect(() => {
    function applyUrl() {
      const fromUrl = parseShopFilters(window.location.search)
      setFilters(lockedTheme ? { ...fromUrl, theme: lockedTheme } : fromUrl)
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
    const url = `${window.location.pathname}${serializeShopFilters(resolved)}${window.location.hash}`
    if (mode === 'push') window.history.pushState(null, '', url)
    else window.history.replaceState(null, '', url)
  }

  const designs = sortShopDesigns(
    filterShopDesigns(SHOP_DESIGNS, filters.colour, filters.theme, filters.query),
    filters.sort,
    i18n.language,
  )
  const filtered = hasShopFilters(filters)
  const featured = SHOP_DESIGNS.find((design) => design.featured) ?? SHOP_DESIGNS[0]

  function resetFilters() {
    commitFilters(EMPTY_SHOP_FILTERS, 'push')
  }

  return (
    <main className="below-chrome min-h-screen bg-surface-page pb-24">
      <ShopHeader unitPrice={unitPrice} shipping={shipping} paypalReady={paypalReady} />

      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        {lockedTheme ? (
          <section className="mt-8 max-w-2xl" data-testid="shop-theme-intro">
            <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-ink-muted">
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
        <section
          className="mt-6 overflow-hidden rounded-3xl bg-soft-black text-white"
          data-testid="shop-hero"
        >
          <div className="grid items-stretch lg:grid-cols-[1.05fr_1fr]">
            <div className="flex flex-col justify-center px-6 py-10 sm:px-10 lg:py-14">
              <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-white/60">
                {t('shop.hero.eyebrow')}
              </p>
              <h1 className="mt-4 max-w-md text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
                {t('shop.hero.title')}
              </h1>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href="#collection"
                  className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-soft-black transition-colors hover:bg-white/90"
                  data-testid="shop-hero-cta"
                >
                  {t('shop.hero.cta')}
                </a>
              </div>
            </div>
            <Link
              to={`/shop/products/${featured.slug}`}
              className="relative m-4 block min-h-[260px] overflow-hidden rounded-2xl bg-product p-4 sm:m-6 sm:p-6"
              aria-label={featured.name}
            >
              <Image
                src={featured.gallery[0]}
                alt={featured.name}
                width={SHOP_IMAGE_WIDTH}
                height={SHOP_IMAGE_HEIGHT}
                sizes="(max-width: 1024px) 90vw, 560px"
                className="h-full w-full object-contain"
              />
            </Link>
          </div>
        </section>
        )}

        <section id="collection" className="mt-14 scroll-mt-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {t('shop.catalogueHeading')}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
                {t('shop.catalogueIntro')}
              </p>
            </div>
            <p className="text-xs font-medium text-ink-muted">
              {t('shop.designCount', { count: SHOP_DESIGNS.length })}
            </p>
          </div>

          <div
            className="mt-6 rounded-2xl border border-line-soft bg-surface-card p-4 sm:p-5"
            data-testid="shop-filters"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <p className="text-sm font-semibold text-ink">{t('shop.filters.title')}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p
                  className="text-xs text-ink-muted"
                  role="status"
                  aria-live="polite"
                  data-testid="shop-filter-count"
                >
                  {t('shop.filters.showing', {
                    count: designs.length,
                    total: SHOP_DESIGNS.length,
                  })}
                </p>
                <label className="relative inline-flex items-center text-xs text-ink-muted">
                  <span className="sr-only">{t('shop.filters.sortLabel')}</span>
                  <select
                    value={filters.sort}
                    onChange={(event) =>
                      commitFilters(
                        { ...filters, sort: event.target.value as ShopSort },
                        'push',
                      )
                    }
                    className="appearance-none rounded-full border border-line-strong bg-surface-card py-1.5 pe-5 ps-3 text-xs font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card"
                    data-testid="shop-sort"
                  >
                    <option value="curated">{t('shop.filters.sortCurated')}</option>
                    <option value="name">{t('shop.filters.sortName')}</option>
                  </select>
                  <FaChevronDown
                    className="pointer-events-none absolute end-2 h-2.5 w-2.5 text-ink-muted"
                    aria-hidden
                  />
                </label>
                {filtered && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-semibold text-ink underline underline-offset-4 hover:text-ink-muted"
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
                className="pointer-events-none absolute start-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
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
                className="w-full rounded-full border border-line-strong bg-surface-card py-2.5 pe-10 ps-10 text-sm text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card [&::-webkit-search-cancel-button]:appearance-none"
                data-testid="shop-search"
              />
              {filters.query !== '' && (
                <button
                  type="button"
                  onClick={() => commitFilters({ ...filters, query: '' }, 'replace')}
                  className="absolute end-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink"
                  aria-label={t('shop.filters.clearSearch')}
                  data-testid="shop-search-clear"
                >
                  <FaTimes className="h-3 w-3" aria-hidden />
                </button>
              )}
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <fieldset className="min-w-0">
                <legend className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">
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
                  <legend className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">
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
            <ul
              id="shop-grid"
              className="mt-7 grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4"
              data-testid="shop-grid"
            >
              {designs.map((design) => (
                <li key={design.slug}>
                  <ProductCard design={design} unitPrice={unitPrice} stock={stock} />
                </li>
              ))}
            </ul>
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
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-muted">
                {t('shop.filters.emptyHint')}
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 inline-flex rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90"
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

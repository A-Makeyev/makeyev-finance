'use client'

import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FaArrowLeft,
  FaArrowRight,
  FaBalanceScale,
  FaCalculator,
  FaNewspaper,
  FaPercent,
  FaShoppingBag,
  FaUndo,
} from 'react-icons/fa'
import { Reveal } from '@/components/layout/Reveal'
import { ScrollCue } from '@/components/layout/ScrollCue'
import { SITE } from '@/config/siteConfig'
import { Link } from '@/router'
import { ActionFormModal } from '@/features/contact/ActionFormModal'
import { type ShopDesign } from '@/features/shop/product'
import { HomeCalculatorPreview } from '@/features/home/HomeCalculatorPreview'
import { HomeShopTeaser } from '@/features/home/HomeShopTeaser'

/** Quick links to the main tools and pages of the site. */
const QUICK_LINKS = [
  {
    key: 'calculator',
    to: '/calculators',
    icon: FaCalculator,
    tile: 'bg-soft-blue/15 text-soft-blue group-hover:bg-soft-blue',
  },
  {
    key: 'compare',
    to: '/compare',
    icon: FaBalanceScale,
    tile: 'bg-soft-green/15 text-soft-green group-hover:bg-soft-green',
  },
  {
    key: 'refinance',
    to: '/refinance',
    icon: FaUndo,
    tile: 'bg-soft-orange/15 text-soft-orange group-hover:bg-soft-orange',
  },
  {
    key: 'rates',
    to: '/rates',
    icon: FaPercent,
    tile: 'bg-soft-yellow/25 text-soft-orange group-hover:bg-soft-orange',
  },
  {
    key: 'shop',
    to: '/shop',
    icon: FaShoppingBag,
    tile: 'bg-soft-dark-blue/15 text-soft-dark-blue group-hover:bg-soft-dark-blue',
  },
  {
    key: 'articles',
    to: '/articles',
    icon: FaNewspaper,
    tile: 'bg-soft-blue/15 text-soft-dark-blue group-hover:bg-soft-dark-blue',
  },
] as const

const TOOL_POINTS = [
  { key: 'toolsPoint1', dot: 'bg-soft-blue' },
  { key: 'toolsPoint2', dot: 'bg-soft-green' },
  { key: 'toolsPoint3', dot: 'bg-soft-orange' },
] as const

const SHOP_POINTS = [
  { key: 'shopPoint1', dot: 'bg-soft-dark-blue' },
  { key: 'shopPoint2', dot: 'bg-soft-green' },
  { key: 'shopPoint3', dot: 'bg-soft-orange' },
] as const

export interface HomePageProps {
  /** Teaser designs chosen on the server; empty hides the product row. */
  shopDesigns?: readonly ShopDesign[]
  /** Fallback shirt price when a design carries no price of its own. */
  shopUnitPrice?: number | null
}

/**
 * Home page: a hero, quick access to every tool, then a calculator spotlight
 * with a real sample calculation, a shop spotlight with actual products, and
 * the contact panel. The hero photo trails the pointer slowly.
 */
export function HomePage({
  shopDesigns = [],
  shopUnitPrice = null,
}: HomePageProps = {}) {
  const { t, i18n } = useTranslation()
  const [actionOpen, setActionOpen] = useState(false)
  const heroImageRef = useRef<HTMLDivElement>(null)
  const open = () => setActionOpen(true)
  const rtl = i18n.dir() === 'rtl'
  const Arrow = rtl ? FaArrowLeft : FaArrowRight

  function handleHeroMove(event: ReactPointerEvent<HTMLElement>) {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!window.matchMedia('(hover: hover)').matches) return
    const element = heroImageRef.current
    if (!element) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.max(-0.5, Math.min(0.5, (event.clientX - rect.left) / rect.width - 0.5))
    const y = Math.max(-0.5, Math.min(0.5, (event.clientY - rect.top) / rect.height - 0.5))
    element.style.setProperty('--hero-x', x.toFixed(3))
    element.style.setProperty('--hero-y', y.toFixed(3))
  }

  function resetHero() {
    const element = heroImageRef.current
    if (!element) return
    element.style.setProperty('--hero-x', '0')
    element.style.setProperty('--hero-y', '0')
  }

  return (
    <div className="home-page">
      <section
        className="header home-hero"
        onPointerMove={handleHeroMove}
        onPointerLeave={resetHero}
      >
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div ref={heroImageRef} className="home-hero-media absolute inset-0" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/35 to-black/80" />
        </div>

        <div className="text-box main-heading z-10">
          <h1 className="gradient-text-no-hover">
            {t('home.heroTitleLine1')} <br /> {t('home.heroTitleLine2')}
          </h1>
          <p className="gradient-text-no-hover">{t('home.heroSubtitle')}</p>
          <button
            type="button"
            data-testid="hero-action-button"
            onClick={open}
            className="action-btn hero-btn btn-white remove-highlight"
          >
            {t('home.heroCta')}
          </button>
        </div>

        <ScrollCue />
      </section>

      {/* quick access */}
      <section className="py-16 sm:py-20" aria-labelledby="home-quick-access">
        <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
          <div className="text-center">
            <h2
              id="home-quick-access"
              className="text-2xl font-bold text-ink sm:text-3xl"
            >
              {t('home.quickAccessTitle')}
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-base text-ink-muted">
              {t('home.quickAccessSubtitle')}
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {QUICK_LINKS.map(({ key, to, icon: Icon, tile }, index) => (
              <Reveal key={key} order={index} className="h-full">
                <Link
                  to={to}
                  className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line-soft bg-surface-card p-5 shadow-[0_10px_34px_-24px_rgba(15,23,42,0.5)] transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-line-strong hover:bg-surface-soft hover:shadow-[0_24px_48px_-28px_rgba(15,23,42,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  data-testid={`home-quick-${key}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-300 ease-out group-hover:scale-105 group-hover:text-white ${tile}`}
                    >
                      <Icon
                        className="h-5 w-5 transition-transform duration-300 ease-out group-hover:scale-110"
                        aria-hidden
                      />
                    </span>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line-soft bg-surface-soft/70 text-ink-muted">
                      <Arrow className="h-3 w-3" aria-hidden />
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-ink">
                    {t(`home.quickLinks.${key}.title`)}
                  </h3>
                  <p className="mt-1 flex-1 text-sm leading-relaxed text-ink-muted">
                    {t(`home.quickLinks.${key}.description`)}
                  </p>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* calculators and tools */}
      <section
        className="relative overflow-hidden bg-surface-soft/40 py-16 sm:py-20"
        aria-labelledby="home-tools"
      >
        <div className="relative mx-auto w-full max-w-[1200px] px-4 sm:px-6">
          <Reveal className="rounded-3xl border border-line-soft bg-surface-card p-6 shadow-[0_18px_50px_-34px_rgba(15,23,42,0.55)] sm:p-10">
            <div className="relative">
              <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-10">
                <div>
                  <span className="inline-flex rounded-full border border-line-strong bg-surface-card px-3 py-1 text-xs font-semibold text-ink-muted">
                    {t('nav.tools')}
                  </span>
                  <div className="mt-4 flex items-center gap-3">
                    <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-soft-blue text-white">
                      <FaCalculator className="h-5 w-5" aria-hidden />
                    </span>
                    <h2
                      id="home-tools"
                      className="text-2xl font-bold text-ink sm:text-3xl"
                    >
                      {t('home.toolsTitle')}
                    </h2>
                  </div>
                  <p className="mt-3 text-base leading-relaxed text-ink-muted">
                    {t('home.toolsBody')}
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      to="/calculators"
                      className="inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-surface-page transition-all duration-200 hover:-translate-y-0.5 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                      data-testid="home-tools-cta"
                    >
                      {t('home.toolsCta')}
                      <Arrow className="h-3 w-3" aria-hidden />
                    </Link>
                    <Link
                      to="/compare"
                      className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface-card px-5 py-2.5 text-sm font-semibold text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                      data-testid="home-compare-cta"
                    >
                      {t('home.toolsCompareCta')}
                    </Link>
                  </div>
                  <ul className="mt-6 grid gap-3">
                    {TOOL_POINTS.map(({ key, dot }) => (
                      <li
                        key={key}
                        className="flex items-start gap-3 rounded-xl border border-line-soft bg-surface-card/80 px-4 py-3 text-sm font-medium text-ink"
                      >
                        <span
                          aria-hidden
                          className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${dot}`}
                        >
                          ✓
                        </span>
                        {t(`home.${key}`)}
                      </li>
                    ))}
                  </ul>
                </div>
                <HomeCalculatorPreview />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* shop promotion */}
      <section
        className="relative overflow-hidden pb-16 pt-4 sm:pb-20 sm:pt-6"
        aria-labelledby="home-shop"
      >
        <div className="relative mx-auto w-full max-w-[1200px] px-4 sm:px-6">
          <Reveal className="rounded-3xl border border-line-soft bg-surface-card p-6 shadow-[0_18px_50px_-34px_rgba(15,23,42,0.55)] sm:p-10">
            <div className="relative">
              <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-10">
                <div>
                  <span className="inline-flex rounded-full border border-line-strong bg-surface-card px-3 py-1 text-xs font-semibold text-ink-muted">
                    {t('nav.shop')}
                  </span>
                  <div className="mt-4 flex items-center gap-3">
                    <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-soft-dark-blue text-white">
                      <FaShoppingBag className="h-5 w-5" aria-hidden />
                    </span>
                    <h2
                      id="home-shop"
                      className="text-2xl font-bold text-ink sm:text-3xl"
                    >
                      {t('home.shopTitle')}
                    </h2>
                  </div>
                  <p className="mt-3 text-base leading-relaxed text-ink-muted">
                    {t('home.shopBody')}
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      to="/shop"
                      className="inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-surface-page transition-all duration-200 hover:-translate-y-0.5 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                      data-testid="home-shop-cta"
                    >
                      {t('home.shopCta')}
                      <Arrow className="h-3 w-3" aria-hidden />
                    </Link>
                    <Link
                      to="/shop/wishlist"
                      className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface-card px-5 py-2.5 text-sm font-semibold text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                      data-testid="home-shop-wishlist-cta"
                    >
                      {t('home.shopWishlistCta')}
                    </Link>
                  </div>
                </div>
                <ul className="grid gap-3">
                  {SHOP_POINTS.map(({ key, dot }) => (
                    <li
                      key={key}
                      className="flex items-start gap-3 rounded-xl border border-line-soft bg-surface-card/80 px-4 py-3 text-sm font-medium text-ink transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface-card"
                    >
                      <span
                        aria-hidden
                        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${dot}`}
                      >
                        ✓
                      </span>
                      {t(`home.${key}`)}
                    </li>
                  ))}
                </ul>
              </div>

              <HomeShopTeaser designs={shopDesigns} unitPrice={shopUnitPrice} />
            </div>
          </Reveal>
        </div>
      </section>

      {/*
        cancellation link: section 14I(b) of the Consumer Protection Law
        requires a dedicated, prominent link on the main page for sending a
        cancellation notice, with the other cancellation ways and the details
        the notice must include next to it (section 14I(e)-(f)).
      */}
      <section
        className="relative overflow-hidden pb-16 sm:pb-20"
        aria-labelledby="home-cancellation"
      >
        <div className="relative mx-auto w-full max-w-[1200px] px-4 sm:px-6">
          <Reveal className="rounded-2xl border border-line-soft bg-surface-card p-6 shadow-[0_18px_50px_-34px_rgba(15,23,42,0.55)] sm:p-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-soft-orange/15 text-soft-orange"
                    aria-hidden
                  >
                    <FaUndo className="h-4 w-4" />
                  </span>
                  <h2
                    id="home-cancellation"
                    className="text-xl font-bold text-ink sm:text-2xl"
                  >
                    {t('shop.cancellation.homeTitle')}
                  </h2>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  {t('shop.cancellation.homeBody')}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  {t('shop.cancellation.homeChannels', {
                    email: SITE.emailMain,
                    phone: SITE.phoneDisplay,
                    address: SITE.address,
                  })}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                  {t('shop.cancellation.homeDetails')}
                </p>
              </div>
              <Link
                to="/shop/cancellation"
                className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-surface-page transition-all duration-200 hover:-translate-y-0.5 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card lg:self-center"
                data-testid="home-cancellation-link"
              >
                {t('shop.cancellation.homeLink')}
                <Arrow className="h-3 w-3" aria-hidden />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* action */}
      <section className="action home-action-panel" aria-labelledby="home-action-title">
        <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center gap-4 px-2">
          <h2
            id="home-action-title"
            className="m-0 p-0 text-3xl font-bold tracking-tight text-white sm:text-4xl"
          >
            {t('home.actionTitle')}
          </h2>
          <p className="m-0 text-base font-medium text-white/80 sm:text-lg">
            {t('home.actionSubtitle')}
          </p>
          <button
            type="button"
            data-testid="action-section-button"
            onClick={open}
            className="remove-highlight mt-2 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3 text-base font-semibold text-slate-900 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.85)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            {t('home.actionCta')}
          </button>
        </div>
      </section>

      <ActionFormModal open={actionOpen} onOpenChange={setActionOpen} />
    </div>
  )
}

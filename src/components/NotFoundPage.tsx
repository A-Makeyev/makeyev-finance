'use client'

import { useTranslation } from 'react-i18next'
import { FaArrowLeft, FaArrowRight, FaTshirt } from 'react-icons/fa'
import { Link } from '@/router'

/**
 * The 404 inside a locale. It keeps the site chrome, so a missing page still
 * looks like this site, and offers both ways back: home and the shop.
 */
export function NotFoundPage() {
  const { t, i18n } = useTranslation()
  const rtl = i18n.dir() === 'rtl'
  const Arrow = rtl ? FaArrowLeft : FaArrowRight

  return (
    <main className="below-chrome flex min-h-[70vh] items-center justify-center bg-surface-page px-4 py-20">
      <div className="w-full max-w-lg text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-ink-muted">404</p>
        <div
          className="mx-auto mt-5 inline-flex h-20 w-20 items-center justify-center rounded-full bg-surface-soft text-ink-muted"
          aria-hidden
        >
          <FaTshirt className="h-8 w-8" />
        </div>
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {t('notFound.title')}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-muted sm:text-base">
          {t('notFound.body')}
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to="/"
            className="inline-flex w-full items-center justify-center rounded-full bg-ink px-6 py-3 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page sm:w-auto"
            data-testid="not-found-home"
          >
            {t('notFound.home')}
          </Link>
          <Link
            to="/shop"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-line-strong bg-surface-card px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page sm:w-auto"
            data-testid="not-found-shop"
          >
            {t('notFound.shop')}
            <Arrow className="h-3 w-3" aria-hidden />
          </Link>
        </div>
      </div>
    </main>
  )
}

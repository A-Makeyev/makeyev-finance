'use client'

import { useEffect } from 'react'
import { FaArrowLeft, FaArrowRight, FaRedo } from 'react-icons/fa'
import { he } from '@/i18n/he'
import { en } from '@/i18n/en'

/**
 * Localized error boundary UI for one locale segment.
 *
 * Rendered by (he)/error.tsx and (en)/error.tsx. Those boundaries sit outside
 * the page's LocaleShell, so they use the bundled dictionary directly instead
 * of the i18n provider. Direction comes from the root layout's <html dir>,
 * and every class is a theme role so light and dark mode both work.
 */
export interface ErrorPageProps {
  locale: 'hebrew' | 'english'
  error: unknown
  retry: () => void
}

export function ErrorPage({ locale, error, retry }: ErrorPageProps) {
  const copy = locale === 'hebrew' ? he.translation.errorPage : en.translation.errorPage
  const rtl = locale === 'hebrew'
  const Arrow = rtl ? FaArrowLeft : FaArrowRight

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main
      role="alert"
      className="flex min-h-[70vh] items-center justify-center bg-surface-page px-4 py-20"
    >
      <div className="w-full max-w-lg text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-ink-muted" aria-hidden>
          <FaRedo className="mx-auto h-5 w-5" />
        </p>
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {copy.title}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-muted sm:text-base">
          {copy.body}
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-ink px-6 py-3 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page sm:w-auto"
            data-testid="error-retry"
          >
            {copy.retry}
          </button>
          <a
            href={locale === 'english' ? '/en' : '/'}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-line-strong bg-surface-card px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page sm:w-auto"
            data-testid="error-home"
          >
            {copy.home}
            <Arrow className="h-3 w-3" aria-hidden />
          </a>
        </div>
      </div>
    </main>
  )
}

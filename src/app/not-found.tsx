import { InlineScript } from '@/components/providers/InlineScript'
import { PRE_PAINT_THEME_SCRIPT } from '@/theme/prePaint'
import '@/styles/globals.css'

/**
 * Global 404 for URLs outside both locale groups. It renders its own
 * <html>/<body> because with per-locale root layouts there is no shared root
 * layout to inherit from. Hebrew is the default audience, and the page stays
 * in that one language rather than mixing both.
 */
export default function GlobalNotFound() {
  return (
    <html lang="he" dir="rtl" data-scroll-behavior="smooth">
      <head>
        <title>הדף לא נמצא | Makeyev Finance</title>
        <InlineScript script={PRE_PAINT_THEME_SCRIPT} />
      </head>
      <body>
        <main className="page-enter flex min-h-screen items-center justify-center bg-surface-page px-5 py-16">
          <div className="w-full max-w-md text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.35em] text-ink-muted">404</p>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-ink">הדף לא נמצא</h1>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
              הכתובת שאליה הגעתם אינה קיימת, או שהעמוד הועבר למקום אחר.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href="/"
                className="inline-flex w-full items-center justify-center rounded-full bg-ink px-6 py-3 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 sm:w-auto"
              >
                לעמוד הבית
              </a>
              <a
                href="/shop"
                className="inline-flex w-full items-center justify-center rounded-full border border-line-strong bg-surface-card px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft sm:w-auto"
              >
                לחנות
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  )
}

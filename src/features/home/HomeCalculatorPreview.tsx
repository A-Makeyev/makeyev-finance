'use client'

import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { FaCalculator } from 'react-icons/fa'
import { formatCurrency, formatRatePercent } from '@/lib/format'
import { TRACK_TYPE_COLORS } from '@/features/calculator/trackColors'
import { usePrimeRateSnapshot } from '@/services/boi'
import { useTrackDefaultRates } from '@/services/rates'
import { defaultRatesFromSnapshot } from '@/lib/trackDefaultRates'
import {
  HOME_CALCULATOR_PREVIEW,
  HOME_PREVIEW_LOAN,
  HOME_PREVIEW_TRACKS,
  HOME_PREVIEW_YEARS,
  buildHomeCalculatorPreview,
  homePreviewTracksWithRates,
  type HomeCalculatorPreview as HomeCalculatorPreviewData,
} from './calculatorPreview'

/**
 * A realistic glimpse of the mortgage calculator on the home page. The
 * figures come from the same `computeTrackResult` used by the real tool, and
 * the sample is clearly labelled so it cannot be mistaken for an offer.
 */
export function HomeCalculatorPreview({
  preview: previewOverride,
}: {
  preview?: HomeCalculatorPreviewData
}) {
  const { t } = useTranslation()
  const primeQuery = usePrimeRateSnapshot()
  const defaultsQuery = useTrackDefaultRates()
  const livePrimeRate = primeQuery.data?.primeRate
  const liveDefaultRates = useMemo(
    () =>
      defaultsQuery.data ? defaultRatesFromSnapshot(defaultsQuery.data) : undefined,
    [defaultsQuery.data],
  )
  const preview = useMemo(() => {
    if (previewOverride) return previewOverride
    const tracks = homePreviewTracksWithRates(livePrimeRate, liveDefaultRates)
    if (tracks === HOME_PREVIEW_TRACKS) return HOME_CALCULATOR_PREVIEW
    return buildHomeCalculatorPreview(HOME_PREVIEW_LOAN, HOME_PREVIEW_YEARS, tracks)
  }, [liveDefaultRates, livePrimeRate, previewOverride])

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-line-soft bg-surface-card shadow-[0_26px_60px_-36px_rgba(15,23,42,0.65)]">
      <div className="flex items-center gap-2 border-b border-line-soft bg-surface-soft/70 px-4 py-3">
        <span aria-hidden className="flex shrink-0 items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-soft-red/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-soft-yellow/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-soft-green/70" />
        </span>
        <span className="ms-1 flex min-w-0 flex-1 items-center gap-2">
          <FaCalculator className="h-3.5 w-3.5 shrink-0 text-soft-blue" aria-hidden />
          <span className="truncate text-xs font-semibold text-ink sm:text-sm">
            {t('home.quickLinks.calculator.title')}
          </span>
        </span>
        <span className="shrink-0 rounded-full border border-line-soft bg-surface-card px-2 py-0.5 text-[10px] font-semibold text-ink-muted sm:text-[11px]">
          {t('home.preview.sampleBadge')}
        </span>
      </div>

      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
          <span>
            {t('home.preview.loanLabel')}:{' '}
            <span dir="ltr" className="inline-block font-semibold text-ink">
              {formatCurrency(preview.loan)}
            </span>
          </span>
          <span>{t('home.preview.termValue', { years: preview.years })}</span>
        </div>

        <div className="mt-4 rounded-xl bg-gradient-to-br from-soft-dark-blue to-soft-blue p-4 text-white shadow-[0_18px_38px_-24px_rgba(65,120,235,0.95)] sm:p-5">
          <p className="m-0 text-xs font-medium text-white/80">
            {t('home.preview.monthlyLabel')}
          </p>
          <p className="m-0 mt-1 text-start text-3xl font-extrabold tracking-tight sm:text-4xl">
            <span dir="ltr" className="inline-block">
              {formatCurrency(preview.monthlyPayment)}
            </span>
          </p>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-line-soft bg-surface-soft/50 p-3">
            <p className="m-0 text-[11px] font-medium text-ink-muted sm:text-xs">
              {t('home.preview.interestLabel')}
            </p>
            <p className="m-0 mt-1 text-start text-base font-bold text-ink sm:text-lg">
              <span dir="ltr" className="inline-block">
                {formatCurrency(preview.totalInterest)}
              </span>
            </p>
          </div>
          <div className="rounded-xl border border-line-soft bg-surface-soft/50 p-3">
            <p className="m-0 text-[11px] font-medium text-ink-muted sm:text-xs">
              {t('home.preview.averageRateLabel')}
            </p>
            <p className="m-0 mt-1 text-start text-base font-bold text-ink sm:text-lg">
              <span dir="ltr" className="inline-block">
                {formatRatePercent(preview.averageRate)}%
              </span>
            </p>
          </div>
        </div>

        {preview.tracks.length > 0 && (
          <div className="mt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="m-0 text-xs font-semibold text-ink">
                {t('home.preview.mixLabel')}
              </p>
              <span className="text-[11px] text-ink-muted">
                {t('home.preview.tracksValue', { count: preview.tracks.length })}
              </span>
            </div>
            <div
              aria-hidden
              className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-surface-soft"
            >
              {preview.tracks.map((track) => (
                <span
                  key={track.type}
                  style={{
                    width: `${track.share * 100}%`,
                    backgroundColor: TRACK_TYPE_COLORS[track.type],
                  }}
                />
              ))}
            </div>
            <ul className="m-0 mt-3 grid list-none gap-1.5 p-0">
              {preview.tracks.map((track) => (
                <li key={track.type} className="flex items-center gap-2 text-xs">
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: TRACK_TYPE_COLORS[track.type] }}
                  />
                  <span className="min-w-0 flex-1 truncate text-ink-muted">
                    {t(`calculator.trackTypes.${track.type}`)}
                  </span>
                  <span dir="ltr" className="shrink-0 font-semibold text-ink">
                    {Math.round(track.share * 100)}% · {formatRatePercent(track.rate)}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="m-0 mt-4 text-[11px] leading-relaxed text-ink-muted">
          {t('home.preview.note')}
        </p>
      </div>
    </div>
  )
}

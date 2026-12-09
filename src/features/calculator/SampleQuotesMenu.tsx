'use client'

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AppModal } from '@/components/ui/AppModal'
import { formatCurrency } from '@/lib/format'
import { SAMPLE_QUOTES, sampleQuoteTermYears, type SampleQuote } from '@/data/sampleQuotes'
import {
  REFERENCE_MIXES,
  referenceMixTermYears,
  type ReferenceMix,
} from '@/data/referenceMixes'
import { isMixDirty, useCalculatorStore, type SavedTrackInput } from '@/stores/calculatorStore'

/** A mix waiting to be loaded, so both example lists share one confirm flow. */
interface PendingMix {
  tracks: SavedTrackInput[]
  termYears: number
}

/**
 * Load verified examples as UNSAVED work in the calculator: dated bank quotes
 * and the published mix tables recorded in `src/data/referenceMixes.ts`. This
 * is deliberately separate from the preset buttons: presets are the app's
 * recommended mixes (shared with the comparison page and an article), while
 * these are third-party figures used to check the engine and to explore
 * realistic track combinations.
 */
export function SampleQuotesMenu() {
  const { t, i18n } = useTranslation()
  const [pending, setPending] = useState<PendingMix | null>(null)

  function load(mix: PendingMix) {
    useCalculatorStore.getState().loadSavedMix(mix.tracks, mix.termYears)
    // A sample is new unsaved work, not a saved-mix deep link.
    const url = new URL(window.location.href)
    url.searchParams.delete('mix')
    url.searchParams.delete('preset')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
    setPending(null)
  }

  function select(mix: PendingMix) {
    if (isMixDirty(useCalculatorStore.getState())) {
      setPending(mix)
      return
    }
    load(mix)
  }

  function quoteMix(quote: SampleQuote): PendingMix {
    return { tracks: quote.tracks, termYears: sampleQuoteTermYears(quote) }
  }

  function referenceMix(mix: ReferenceMix): PendingMix {
    return { tracks: mix.tracks, termYears: referenceMixTermYears(mix) }
  }

  return (
    <>
      <details className="sample-quotes" data-testid="sample-quotes">
        <summary>{t('calculator.sampleQuotes.heading')}</summary>
        <p className="sample-quotes-note">{t('calculator.sampleQuotes.note')}</p>
        <ul className="sample-quotes-list">
          {SAMPLE_QUOTES.map((quote) => (
            <li key={quote.id}>
              <button
                type="button"
                className="sample-quote-button"
                data-testid={`sample-quote-${quote.id}`}
                onClick={() => select(quoteMix(quote))}
              >
                <strong>{t(`calculator.sampleQuotes.banks.${quote.bank}`)}</strong>
                <span className="sample-quote-date">{quote.date}</span>
                <span className="sample-quote-amount">{formatCurrency(quote.loan)}</span>
              </button>
            </li>
          ))}
        </ul>
      </details>

      <details className="sample-quotes" data-testid="reference-mixes">
        <summary>{t('calculator.referenceMixes.heading')}</summary>
        <p className="sample-quotes-note">{t('calculator.referenceMixes.note')}</p>
        <ul className="sample-quotes-list">
          {REFERENCE_MIXES.map((mix) => (
            <li key={mix.id}>
              <button
                type="button"
                className="sample-quote-button"
                data-testid={`reference-mix-${mix.id}`}
                onClick={() => select(referenceMix(mix))}
              >
                <strong>{t(`calculator.referenceMixes.mixes.${mix.id}`)}</strong>
                <span className="sample-quote-date">{mix.date}</span>
                <span className="sample-quote-amount">{formatCurrency(mix.loan)}</span>
              </button>
            </li>
          ))}
        </ul>
      </details>

      <AppModal
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null)
        }}
        testId="sample-quote-confirm"
        dir={i18n.dir()}
        tone="teal"
        contentClassName="max-w-[420px]"
      >
        <div className="p-6">
          <h3 className="mb-4 text-[20px] font-bold leading-tight text-ink">
            {t('calculator.sampleQuotes.replaceTitle')}
          </h3>
          <p className="text-[15px] leading-relaxed text-ink">
            {t('calculator.sampleQuotes.replaceBody')}
          </p>
          <div className="mt-6 modal-actions modal-actions-reversed">
            <button
              type="button"
              className="rounded-[5px] border border-[var(--calc-line)] px-5 py-2 text-[15px] font-medium text-[var(--calc-muted)] transition-colors hover:text-[var(--calc-teal-dark)]"
              data-testid="sample-quote-cancel"
              onClick={() => setPending(null)}
            >
              {t('savedMixes.cancel')}
            </button>
            <button
              type="button"
              className="rounded-[5px] border border-transparent bg-[var(--calc-teal)] px-5 py-2 text-[15px] font-semibold text-white transition-colors hover:bg-[var(--calc-teal-deep)]"
              data-testid="sample-quote-confirm-load"
              onClick={() => pending && load(pending)}
            >
              {t('calculator.sampleQuotes.replaceAction')}
            </button>
          </div>
        </div>
      </AppModal>
    </>
  )
}

'use client'

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AppModal } from '@/components/ui/AppModal'
import { formatCurrency } from '@/lib/format'
import {
  SAMPLE_QUOTES,
  sampleQuoteTermYears,
  type SampleQuote,
  type SampleQuoteBank,
} from '@/data/sampleQuotes'
import {
  REFERENCE_MIXES,
  referenceMixTermYears,
  type ReferenceMix,
} from '@/data/referenceMixes'
import { isMixDirty, useCalculatorStore, type SavedTrackInput } from '@/stores/calculatorStore'

/** A mix waiting to be loaded, so every example shares one confirm flow. */
interface PendingMix {
  id: string
  tracks: SavedTrackInput[]
  termYears: number
}

/**
 * Bank-name order for the dated quotes. The same sequence reads correctly in
 * both locales (דיסקונט, לאומי, מזרחי / Discount, Leumi, Mizrahi).
 */
const BANK_ORDER: Record<SampleQuoteBank, number> = {
  discount: 0,
  leumi: 1,
  mizrahi: 2,
}

const SORTED_QUOTES = [...SAMPLE_QUOTES].sort(
  (left, right) => BANK_ORDER[left.bank] - BANK_ORDER[right.bank],
)

type ExampleEntry =
  | { kind: 'quote'; id: string; trackCount: number; date: string; amount: number; quote: SampleQuote }
  | { kind: 'mix'; id: string; trackCount: number; date: string; amount: number; mix: ReferenceMix }

/**
 * One list ordered by track count (ascending), quotes before mixes as the
 * stable tie-break within a count. Same-count cards keep the bank order above.
 */
const EXAMPLE_CARDS: ExampleEntry[] = [
  ...SORTED_QUOTES.map((quote) => ({
    kind: 'quote' as const,
    id: quote.id,
    trackCount: quote.tracks.length,
    date: quote.date,
    amount: quote.loan,
    quote,
  })),
  ...REFERENCE_MIXES.map((mix) => ({
    kind: 'mix' as const,
    id: mix.id,
    trackCount: mix.tracks.length,
    date: mix.date,
    amount: mix.loan,
    mix,
  })),
].sort((left, right) => left.trackCount - right.trackCount)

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
  const [activeId, setActiveId] = useState<string | null>(null)
  // A preset or a saved mix replaces the sample, so its highlight must drop.
  const activePreset = useCalculatorStore((s) => s.activePreset)
  const loadedMixId = useCalculatorStore((s) => s.loadedMixId)
  const sampleActive = activePreset === null && loadedMixId === null

  function load(mix: PendingMix) {
    useCalculatorStore.getState().loadSavedMix(mix.tracks, mix.termYears)
    setActiveId(mix.id)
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
    return { id: `quote-${quote.id}`, tracks: quote.tracks, termYears: sampleQuoteTermYears(quote) }
  }

  function referenceMix(mix: ReferenceMix): PendingMix {
    return { id: `mix-${mix.id}`, tracks: mix.tracks, termYears: referenceMixTermYears(mix) }
  }

  return (
    <>
      <details className="sample-quotes" data-testid="sample-quotes">
        <summary>{t('calculator.sampleQuotes.heading')}</summary>
        <p className="sample-quotes-note">{t('calculator.sampleQuotes.note')}</p>
        <ul className="sample-quotes-list">
          {EXAMPLE_CARDS.map((entry) => {
            const entryKey = `${entry.kind}-${entry.id}`
            const active = sampleActive && activeId === entryKey
            return (
            <li key={entryKey}>
              <button
                type="button"
                className={active ? 'sample-quote-button active' : 'sample-quote-button'}
                aria-pressed={active}
                data-testid={
                  entry.kind === 'quote'
                    ? `sample-quote-${entry.id}`
                    : `reference-mix-${entry.id}`
                }
                onClick={() =>
                  select(entry.kind === 'quote' ? quoteMix(entry.quote) : referenceMix(entry.mix))
                }
              >
                <strong>
                  {t('calculator.sampleQuotes.trackCount', { count: entry.trackCount })}
                </strong>
                <span className="sample-quote-date">{entry.date}</span>
                <span className="sample-quote-amount">{formatCurrency(entry.amount)}</span>
              </button>
            </li>
            )
          })}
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

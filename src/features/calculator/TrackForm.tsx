import { useTranslation } from 'react-i18next'
import {
  FALLBACK_PRIME_AS_OF,
  FALLBACK_PRIME_RATE,
  MAX_RATE_PERCENT,
  MAX_YEARS,
  RESET_MONTH_OPTIONS,
  TRACK_TYPES,
  defaultResetMonthsFor,
  type AmortizationMethod,
  type TrackType,
} from '@/lib/amortization'
import {
  isTypicalPrimeMarginSuggested,
  suggestPrimeMargin,
  TYPICAL_PRIME_MARGIN_AS_OF,
  TYPICAL_PRIME_MARGIN_PERCENT,
  TYPICAL_PRIME_MARGIN_SOURCE_URL,
} from '@/lib/marketMargin'
import { PRIME_RATE_SOURCE_PAGE } from '@/lib/primeRate'
import { formatRatePercent } from '@/lib/format'
import { formatDateOnly } from '@/lib/rateValidity'
import { useCalculatorStore, type TrackState } from '@/stores/calculatorStore'
import { MoneyInput } from '@/components/ui/MoneyInput'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { HelpTooltip } from '@/components/ui/HelpTooltip'
import { cn } from '@/lib/cn'
import { TrackGraceFields } from './TrackGraceFields'

/**
 * One mortgage track fieldset - semantic fieldset/legend structure preserved
 * from the legacy addTrack() DOM (calculator.js:244-257); all styling comes
 * from the verbatim calculators.css port.
 */
export function TrackForm({ track, index }: { track: TrackState; index: number }) {
  const { t, i18n } = useTranslation()
  const flagged = useCalculatorStore((s) => s.flaggedTrackIds.includes(track.id))
  const rebalanced = useCalculatorStore((s) => s.rebalancedTrackIds.includes(track.id))
  const updateTrackAmount = useCalculatorStore((s) => s.updateTrackAmount)
  const commitTrackAmountBlur = useCalculatorStore((s) => s.commitTrackAmountBlur)
  const updateTrackYears = useCalculatorStore((s) => s.updateTrackYears)
  const commitTrackYearsBlur = useCalculatorStore((s) => s.commitTrackYearsBlur)
  const updateTrackRate = useCalculatorStore((s) => s.updateTrackRate)
  const commitTrackRateBlur = useCalculatorStore((s) => s.commitTrackRateBlur)
  const updateTrackMargin = useCalculatorStore((s) => s.updateTrackMargin)
  const primeRate = useCalculatorStore((s) => s.primeRate)
  const primeRateStatus = useCalculatorStore((s) => s.primeRateStatus)
  const primeRateAsOf = useCalculatorStore((s) => s.primeRateAsOf)
  const changeTrackType = useCalculatorStore((s) => s.changeTrackType)
  const changeTrackResetMonths = useCalculatorStore((s) => s.changeTrackResetMonths)
  const changeTrackGraceMonths = useCalculatorStore((s) => s.changeTrackGraceMonths)
  const changeTrackGraceMode = useCalculatorStore((s) => s.changeTrackGraceMode)
  const changeTrackMethod = useCalculatorStore((s) => s.changeTrackMethod)
  const removeTrack = useCalculatorStore((s) => s.removeTrack)

  /**
   * A prime track's margin is its rate minus the prime rate. While the rate is
   * still at prime (the default), there is nothing to subtract, so the
   * placeholder falls back to the typical discount banks currently grant.
   * Other tracks' margins are a spread over a bank-set reference rate the app
   * does not hold, so they get no suggestion.
   */
  const primeMarginSuggestion = suggestPrimeMargin(track.type, track.rateText, primeRate)
  const showTypicalPrimeMarginNote =
    track.type === 'prime' &&
    (track.marginText ?? '').trim() === '' &&
    isTypicalPrimeMarginSuggested(track.type, track.rateText, primeRate)

  return (
    <fieldset
      data-testid={`track-${index + 1}`}
      className={cn('mortgage-track', flagged && 'variable-limit-flag', rebalanced && 'track-rebalanced')}
    >
      <legend className={flagged ? 'variable-limit-flag' : undefined}>
        {t('calculator.track.legend', { index: index + 1 })}
      </legend>

      <button
        type="button"
        className="remove-track"
        aria-label={t('calculator.track.removeAria')}
        data-testid={`remove-track-${index + 1}`}
        onClick={() => removeTrack(track.id)}
      >
        ×
      </button>

      <label className="input-group track-cell-type" htmlFor={`track-type-${track.id}`}>
        {/* htmlFor must name the select, not rely on nesting: the first
            labelable descendant is the tooltip's "?" button, so the implicit
            association hijacks hover and clicks from the label onto that
            button (phantom border recolor near the icon). Text + icon stay in
            one atomic row: in the narrow fieldset columns the label text may
            wrap, but the "?" never strands on its own line. */}
        <span className="label-help-row">
          <span className="label-help-text">{t('calculator.track.typeLabel')}</span>
          {/* Per-type body: the tip describes the track type selected in this
              track's own select, so it switches as the select changes. */}
          <HelpTooltip
            label={t('calculator.help.trackTypeAria')}
            content={t(`calculator.help.trackTypes.${track.type}`)}
            linkTo="/articles/mortgage-track-types"
            linkLabel={t('calculator.help.readMore')}
            testId={`help-track-type-${index + 1}`}
          />
        </span>
        <FlipSelect
          value={track.type}
          onChange={(value) => changeTrackType(track.id, value as TrackType)}
          className="track-type"
          selectId={`track-type-${track.id}`}
          testId={`track-type-${index + 1}`}
        >
          {TRACK_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`calculator.trackTypes.${type}`)}
            </option>
          ))}
        </FlipSelect>
      </label>

      <label className="input-group track-cell-amount">
        {t('calculator.track.amountLabel')}
        <MoneyInput
          value={track.amountText}
          onChange={(raw, caret) => updateTrackAmount(track.id, raw, caret)}
          onBlur={() => commitTrackAmountBlur(track.id)}
          suffix="₪"
          ariaLabel={t('calculator.track.amountLabel')}
          testId={`track-amount-${index + 1}`}
        />
      </label>

      <div className="input-group track-cell-years">
        <label htmlFor={`track-years-${track.id}`}>{t('calculator.track.yearsLabel')}</label>
        <div className="input-wrap">
          <input
            type="number"
            id={`track-years-${track.id}`}
            inputMode="numeric"
            min={1}
            max={MAX_YEARS}
            step={1}
            value={track.yearsText}
            onInput={(event) => updateTrackYears(track.id, event.currentTarget.value)}
            onBlur={() => commitTrackYearsBlur(track.id)}
            required
            aria-label={`${t('calculator.track.yearsLabel')} ${index + 1}`}
            name={`track-years-${index + 1}`}
            data-testid={`track-years-${index + 1}`}
          />
          <span>{t('calculator.track.yearsSuffix')}</span>
        </div>
      </div>

      <label className="input-group track-cell-rate">
        {t('calculator.track.rateLabel')}
        <div className="input-wrap">
          <input
            type="number"
            min={0}
            max={MAX_RATE_PERCENT}
            step={0.01}
            value={track.rateText}
            onInput={(event) => updateTrackRate(track.id, event.currentTarget.value)}
            onBlur={() => commitTrackRateBlur(track.id)}
            required
            aria-label={`${t('calculator.track.rateLabel')} ${index + 1}`}
            name={`track-rate-${index + 1}`}
            data-testid={`track-rate-${index + 1}`}
          />
          <span>%</span>
        </div>
      </label>

      <label className="input-group track-cell-method" htmlFor={`track-method-${track.id}`}>
        {/* Same htmlFor binding as the type select above: the tooltip button
            must not become the label's control. */}
        <span className="label-help-row">
          <span className="label-help-text">{t('calculator.track.methodLabel')}</span>
          <HelpTooltip
            label={t('calculator.help.methodAria')}
            content={t('calculator.help.method')}
            linkTo="/articles/mortgage-decisions"
            linkLabel={t('calculator.help.readMore')}
            testId={`help-method-${index + 1}`}
          />
        </span>
        <FlipSelect
          value={track.method}
          onChange={(value) => changeTrackMethod(track.id, value as AmortizationMethod)}
          className="track-method"
          selectId={`track-method-${track.id}`}
          testId={`track-method-${index + 1}`}
        >
          <option value="spitzer">{t('calculator.track.methodSpitzer')}</option>
          <option value="equalPrincipal">{t('calculator.track.methodEqualPrincipal')}</option>
        </FlipSelect>
      </label>

      <div className="track-extra-row">
        <label className="input-group track-cell-margin" htmlFor={`track-margin-${track.id}`}>
          {/* Explicit htmlFor, like the type and method selects: the tooltip's
              "?" button must not become the label's implicit control. */}
          <span className="label-help-row">
            <span className="label-help-text">{t('calculator.track.marginLabel')}</span>
            <HelpTooltip
              label={t('calculator.help.marginAria')}
              content={t('calculator.help.margin')}
              testId={`help-margin-${index + 1}`}
            />
          </span>
          <div className="input-wrap">
            <input
              id={`track-margin-${track.id}`}
              type="number"
              min={-MAX_RATE_PERCENT}
              max={MAX_RATE_PERCENT}
              step={0.01}
              value={track.marginText ?? ''}
              onInput={(event) => updateTrackMargin(track.id, event.currentTarget.value)}
              // Suggested, not entered: on a prime track the margin is the
              // tracked rate minus the live prime rate, or the typical market
              // discount while the rate is still prime. Kept as a placeholder
              // so a suggestion never turns into saved state the reader did not set.
              placeholder={primeMarginSuggestion || undefined}
              aria-label={`${t('calculator.track.marginLabel')} ${index + 1}`}
              name={`track-margin-${index + 1}`}
              data-testid={`track-margin-${index + 1}`}
            />
            <span>%</span>
          </div>
        </label>

        <TrackGraceFields
          graceMonths={track.graceMonths}
          graceMode={track.graceMode}
          termYearsText={track.yearsText}
          onChangeMonths={(months) => changeTrackGraceMonths(track.id, months)}
          onChangeMode={(mode) => changeTrackGraceMode(track.id, mode)}
          idPrefix={`track-${track.id}`}
          testIdPrefix={`track-${index + 1}`}
        />

        {/* The rate-update selector is conditional, so it is last in the row:
            its absence never leaves a gap in front of the visible fields. */}
        {defaultResetMonthsFor(track.type) > 0 && (
          <label className="input-group track-cell-reset" htmlFor={`track-reset-${track.id}`}>
            <span className="label-help-row">
              <span className="label-help-text">{t('calculator.track.resetLabel')}</span>
              <HelpTooltip
                label={t('calculator.help.resetCadenceAria')}
                content={t('calculator.help.resetCadence')}
                linkTo="/articles/mortgage-track-types"
                linkLabel={t('calculator.help.readMore')}
                testId={`help-reset-cadence-${index + 1}`}
              />
            </span>
            <FlipSelect
              value={String(track.resetMonths)}
              onChange={(value) => changeTrackResetMonths(track.id, Number(value))}
              selectId={`track-reset-${track.id}`}
              testId={`track-reset-${index + 1}`}
            >
              {RESET_MONTH_OPTIONS.map((months) => (
                <option key={months} value={months}>
                  {t(`calculator.track.resetMonths${months}`)}
                </option>
              ))}
            </FlipSelect>
          </label>
        )}
      </div>

      {track.type === 'prime' && primeRateStatus && (
        <p
          className="mt-3 text-xs leading-relaxed text-ink-muted"
          data-testid={`prime-rate-status-${index + 1}`}
          data-status={primeRateStatus}
        >
          {primeRateStatus === 'unavailable' || primeRate === null ? (
            t('calculator.track.primeUnavailable', {
              rate: formatRatePercent(FALLBACK_PRIME_RATE),
              date: formatDateOnly(FALLBACK_PRIME_AS_OF, i18n.language),
            })
          ) : (
            <>
              {t(
                primeRateStatus === 'stale'
                  ? 'calculator.track.primeStale'
                  : 'calculator.track.primeSource',
                {
                  rate: formatRatePercent(primeRate),
                  date: primeRateAsOf
                    ? formatDateOnly(primeRateAsOf, i18n.language)
                    : t('calculator.track.primeDateUnknown'),
                },
              )}{' '}
              <a
                href={PRIME_RATE_SOURCE_PAGE}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-ink"
              >
                {t('calculator.track.primeSourceLink')}
              </a>
            </>
          )}
        </p>
      )}

      {showTypicalPrimeMarginNote && (
        <p
          className="mt-1 text-xs leading-relaxed text-ink-muted"
          data-testid={`prime-margin-note-${index + 1}`}
        >
          {t('calculator.track.primeMarginTypical', {
            margin: TYPICAL_PRIME_MARGIN_PERCENT.toFixed(2),
            date: formatDateOnly(TYPICAL_PRIME_MARGIN_AS_OF, i18n.language),
          })}{' '}
          <a
            href={TYPICAL_PRIME_MARGIN_SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-ink"
          >
            {t('calculator.track.primeSourceLink')}
          </a>
        </p>
      )}

    </fieldset>
  )
}

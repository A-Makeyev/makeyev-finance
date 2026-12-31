'use client'

import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { setNavigationBlockGuard, useNavigate } from '@/router'
import { useTranslation } from 'react-i18next'
import { usePrimeRateSnapshot } from '@/services/boi'
import { useTrackDefaultRates } from '@/services/rates'
import { defaultRatesFromSnapshot } from '@/lib/trackDefaultRates'
import {
  isMixDirty,
  serializeSavableTracks,
  serializeScenario,
  useCalculatorStore,
} from '@/stores/calculatorStore'
import { authClient } from '@/lib/auth-client'
import { SaveMixButton } from '@/features/mixes/SaveMixButton'
import { NewMixButton } from '@/features/mixes/NewMixButton'
import { useSavedMixes } from '@/features/mixes/api'
import { seedFromCalculator } from '@/stores/comparisonStore'
import { requestRefinanceSeed } from '@/features/refinance/pendingSeed'
import { MAX_OTHER_EXPENSES, MAX_TRACKS, MAX_YEARS, PRESET_IDS, type PresetId, type PropertyPurpose } from '@/lib/amortization'
import { MoneyInput } from '@/components/ui/MoneyInput'
import { DateField } from '@/components/ui/DateField'
import { HelpTooltip } from '@/components/ui/HelpTooltip'
import { RateValidityChip } from '@/components/ui/RateValidityChip'
import { HoverTooltip } from '@/components/ui/HoverTooltip'
import { ConfirmedTermSlider } from '@/components/ui/ConfirmedTermSlider'
import { ScrollCue } from '@/components/layout/ScrollCue'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { AppModal } from '@/components/ui/AppModal'
import { PresetSelector } from './PresetSelector'
import { SampleQuotesMenu } from './SampleQuotesMenu'
import { TrackForm } from './TrackForm'
import { ResultsCards } from './ResultsCards'
import { ScheduleSection } from './ScheduleSection'
import { ScenarioAnalysisSection } from './ScenarioAnalysisSection'
import { PrepaymentSection } from './PrepaymentSection'
import { ForecastSection } from './ForecastSection'
import { GoalProfileSection } from './GoalProfileSection'
import { ReportButton } from '@/features/reports/ReportButton'
import { useCalculatorViewModel, type NoteLine } from './useCalculatorViewModel'

/**
 * Mortgage calculator page - full port of calculators.html + calculator.js;
 * markup/classes mirror the legacy DOM (calculator-shell / calculator-panel /
 * starting-point / limits-row …) so the verbatim CSS applies unchanged.
 */
export function CalculatorPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const resultsRef = useRef<HTMLDivElement | null>(null)
  // The panel heading ("monthly payment planning...") a loaded saved mix
  // should land on.
  const panelHeadingRef = useRef<HTMLDivElement | null>(null)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  // The unsaved dialog only offers Save to a signed-in visitor; a signed-out
  // one has nothing to save into (the save control is a sign-in prompt).
  const { data: session } = authClient.useSession()
  const signedIn = Boolean(session)
  // Preset deep links from the articles (e.g. /calculators?preset=basket2):
  // load the named mix once on mount so a reader lands on exactly the mix the
  // article described. A missing or unknown param leaves the default state.
  // Read straight from window.location (client-only mount effect) rather than
  // useSearchParams, so the route stays static and the calculator renders in
  // the prerendered HTML instead of behind a Suspense fallback.
  useEffect(() => {
    const preset = new URLSearchParams(window.location.search).get('preset')
    if (preset && (PRESET_IDS as string[]).includes(preset)) {
      useCalculatorStore.getState().loadPreset(preset as PresetId)
    }
    // Mount-only by design: the deep link expresses intent for the initial
    // state, not a live sync - changing the mix afterwards is the user's own
    // interaction and must not be fought by a stale URL param.
  }, [])

  // Saved-mix deep link (/calculators?mix=<id>): the profile's "load" button
  // navigates here rather than mutating the store, so the URL names the mix
  // and a refresh reloads it. Read from window.location for the same
  // static-route reason as the preset link above; an authenticated fetch then
  // supplies the full scenario. Loaded ONCE, so a later background refetch
  // cannot clobber the user's edits.
  const [deepLinkMixId, setDeepLinkMixId] = useState<string | null>(null)
  useEffect(() => {
    const mixId = new URLSearchParams(window.location.search).get('mix')
    if (mixId) setDeepLinkMixId(mixId)
  }, [])
  const deepLinkMixes = useSavedMixes(Boolean(deepLinkMixId))
  const deepLinkLoaded = useRef(false)
  useEffect(() => {
    if (deepLinkLoaded.current || !deepLinkMixId || !deepLinkMixes.data) return
    const mix = deepLinkMixes.data.mixes.find((item) => item.id === deepLinkMixId)
    if (!mix) return
    deepLinkLoaded.current = true
    useCalculatorStore
      .getState()
      .loadSavedMix(mix.tracks, mix.termYears, mix.scenario, mix.id, mix.label)
    // Loading from the profile should land on the calculator's own heading,
    // not at the top of the page the visitor just left; wait a frame so the
    // loaded state has rendered.
    window.requestAnimationFrame(() => {
      panelHeadingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }, [deepLinkMixId, deepLinkMixes.data])
  // Expense rows playing their exit animation - the row is removed from the
  // store only after the animation ends, so the fade-out plays in full.
  const [removingExpenseIds, setRemovingExpenseIds] = useState<ReadonlySet<string>>(() => new Set())

  /**
   * Remove with a fade-out; reduced-motion users get the instant removal.
   * The actual store removal happens in finishRemoveExpense on animationend.
   */
  const animateRemoveExpense = (id: string) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      store.removeOtherExpense(id)
      return
    }
    setRemovingExpenseIds((prev) => new Set(prev).add(id))
  }

  const finishRemoveExpense = (id: string) => {
    if (!removingExpenseIds.has(id)) return
    setRemovingExpenseIds((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
    store.removeOtherExpense(id)
  }

  // Reset stays available whenever any data is present (including the default
  // ₪1,000,000 prefill); it is only disabled when everything is truly cleared
  // to blank - empty sum, no track amounts and no cash/property inputs.
  const canReset = useCalculatorStore((s) => {
    const sumBlank = s.startingAmountText.trim() === ''
    const inputsBlank =
      s.propertyValueText === '' &&
      s.capitalText === '' &&
      s.incomeText === '' &&
      s.renovationAmountText === ''
    const hasTrackAmount = s.tracks.some((track) => track.amountText.trim() !== '')
    return !(sumBlank && inputsBlank && !hasTrackAmount)
  })

  const confirmReset = () => {
    // Reset first, then close - closing triggers a re-render that must not
    // beat the state change.
    store.reset()
    setResetConfirmOpen(false)
  }

  useEffect(() => {
    document.title = t('meta.calculatorsTitle')
  }, [t])

  /** Seed the comparison with the current mix + inputs, then navigate there. */
  const openComparison = () => {
    seedFromCalculator({
      propertyValueText: useCalculatorStore.getState().propertyValueText,
      capitalText: useCalculatorStore.getState().capitalText,
      incomeText: useCalculatorStore.getState().incomeText,
      purpose: useCalculatorStore.getState().purpose,
      realtorPercentText: useCalculatorStore.getState().realtorPercentText,
      lawyerPercentText: useCalculatorStore.getState().lawyerPercentText,
      realtorAmountText: useCalculatorStore.getState().realtorAmountText,
      lawyerAmountText: useCalculatorStore.getState().lawyerAmountText,
      appraiserFeeText: useCalculatorStore.getState().appraiserFeeText,
      renovationAmountText: useCalculatorStore.getState().renovationAmountText,
      otherExpenses: useCalculatorStore.getState().otherExpenses,
      ptiThresholdPercent: useCalculatorStore.getState().ptiThresholdPercent,
      termYears: useCalculatorStore.getState().termYears,
      mortgageSumText: useCalculatorStore.getState().startingAmountText,
      activePreset: useCalculatorStore.getState().activePreset,
      tracks: useCalculatorStore.getState().tracks,
      approvalDateText: useCalculatorStore.getState().approvalDateText,
    })
    navigate('/compare')
  }

  /** Carry the current mix into /refinance as the existing mortgage. */
  const openRefinance = () => {
    requestRefinanceSeed()
    navigate('/refinance')
  }

  // The mix has unsaved changes relative to its last save/load/reset.
  const mixDirty = useCalculatorStore((s) => isMixDirty(s))
  // The loaded mix's name, shown as the panel's mix title.
  const loadedMixLabel = useCalculatorStore((s) => s.loadedMixLabel)
  const loadedMixId = useCalculatorStore((s) => s.loadedMixId)
  /** True while the unsaved-changes dialog is explaining a blocked navigation. */
  const [unsavedOpen, setUnsavedOpen] = useState(false)
  /** Where the visitor was heading when the guard stopped them. */
  const pendingNav = useRef<string | null>(null)

  // Leaving the page with unsaved work warns first. beforeunload covers
  // reload/close and browser back-forward, which cannot be intercepted in
  // app; the router guard below covers in-app navigation.
  useEffect(() => {
    if (!mixDirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      // Legacy browsers need returnValue set to show their own prompt.
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [mixDirty])

  useEffect(() => {
    if (!mixDirty) {
      setNavigationBlockGuard(null)
      return
    }
    setNavigationBlockGuard((to) => {
      // Staying in the calculator is not leaving; anything else is checked.
      if (to.startsWith('/calculators')) return true
      pendingNav.current = to
      setUnsavedOpen(true)
      return false
    })
    return () => setNavigationBlockGuard(null)
  }, [mixDirty])

  /** Confirmed leaving without saving: clear the guard, then continue. */
  const leaveWithoutSaving = () => {
    const target = pendingNav.current
    pendingNav.current = null
    setUnsavedOpen(false)
    setNavigationBlockGuard(null)
    if (target) navigate(target)
  }

  const stayOnPage = () => {
    pendingNav.current = null
    setUnsavedOpen(false)
  }

  /**
   * The unsaved dialog's Save: hand off to the calculator's own save control
   * (the single save surface, which knows the loaded mix and its name) and stay
   * on the page. Once saved, leaving no longer raises this confirm.
   */
  const saveFromUnsaved = () => {
    useCalculatorStore.getState().requestSaveMix()
    stayOnPage()
  }

  const store = {
    startingAmountText: useCalculatorStore((s) => s.startingAmountText),
    startingNoNeed: useCalculatorStore((s) => s.startingNoNeed),
    termYears: useCalculatorStore((s) => s.termYears),
    propertyValueText: useCalculatorStore((s) => s.propertyValueText),
    capitalText: useCalculatorStore((s) => s.capitalText),
    incomeText: useCalculatorStore((s) => s.incomeText),
    tracks: useCalculatorStore((s) => s.tracks),
    error: useCalculatorStore((s) => s.error),
    purpose: useCalculatorStore((s) => s.purpose),
    realtorPercentText: useCalculatorStore((s) => s.realtorPercentText),
    lawyerPercentText: useCalculatorStore((s) => s.lawyerPercentText),
    realtorAmountText: useCalculatorStore((s) => s.realtorAmountText),
    lawyerAmountText: useCalculatorStore((s) => s.lawyerAmountText),
    appraiserFeeText: useCalculatorStore((s) => s.appraiserFeeText),
    renovationAmountText: useCalculatorStore((s) => s.renovationAmountText),
    otherExpenses: useCalculatorStore((s) => s.otherExpenses),
    approvalDateText: useCalculatorStore((s) => s.approvalDateText),
    setApprovalDate: useCalculatorStore((s) => s.setApprovalDate),
    setStartingAmount: useCalculatorStore((s) => s.setStartingAmount),
    setTermYears: useCalculatorStore((s) => s.setTermYears),
    setPropertyValue: useCalculatorStore((s) => s.setPropertyValue),
    setCapital: useCalculatorStore((s) => s.setCapital),
    setIncome: useCalculatorStore((s) => s.setIncome),
    setPropertyBlur: useCalculatorStore((s) => s.setPropertyBlur),
    setCapitalBlur: useCalculatorStore((s) => s.setCapitalBlur),
    setIncomeBlur: useCalculatorStore((s) => s.setIncomeBlur),
    setPurpose: useCalculatorStore((s) => s.setPurpose),
    updateRealtorPercent: useCalculatorStore((s) => s.updateRealtorPercent),
    updateLawyerPercent: useCalculatorStore((s) => s.updateLawyerPercent),
    updateRealtorAmount: useCalculatorStore((s) => s.updateRealtorAmount),
    updateLawyerAmount: useCalculatorStore((s) => s.updateLawyerAmount),
    updateAppraiserFee: useCalculatorStore((s) => s.updateAppraiserFee),
    updateRenovationAmount: useCalculatorStore((s) => s.updateRenovationAmount),
    addOtherExpense: useCalculatorStore((s) => s.addOtherExpense),
    updateOtherExpenseLabel: useCalculatorStore((s) => s.updateOtherExpenseLabel),
    updateOtherExpenseAmount: useCalculatorStore((s) => s.updateOtherExpenseAmount),
    updateOtherExpenseOneTimeAmount: useCalculatorStore((s) => s.updateOtherExpenseOneTimeAmount),
    removeOtherExpense: useCalculatorStore((s) => s.removeOtherExpense),
    addTrack: useCalculatorStore((s) => s.addTrack),
    reset: useCalculatorStore((s) => s.reset),
    autofixMix: useCalculatorStore((s) => s.autofixMix),
    submit: useCalculatorStore((s) => s.submit),
    applyPrimeRate: useCalculatorStore((s) => s.applyPrimeRate),
    applyTrackDefaultRates: useCalculatorStore((s) => s.applyTrackDefaultRates),
  }

  const vm = useCalculatorViewModel()

  // Verified Bank of Israel prime anchor. Failures leave the calculator on its
  // existing fallback; a stale rate is still applied but marked as stale.
  const primeQuery = usePrimeRateSnapshot()
  useEffect(() => {
    const snapshot = primeQuery.data
    if (snapshot) {
      store.applyPrimeRate(snapshot.primeRate, {
        status: snapshot.status,
        asOf: snapshot.asOf,
        nextDecisionDate: snapshot.nextDecisionDate,
      })
      return
    }
    if (primeQuery.isError) {
      store.applyPrimeRate(null, { status: 'unavailable', asOf: null, nextDecisionDate: null })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primeQuery.data, primeQuery.isError])

  // Live track-type defaults from the BOI housing-credit workbooks. Failures
  // leave the official static fallback in place.
  const defaultsQuery = useTrackDefaultRates()
  useEffect(() => {
    if (!defaultsQuery.data) return
    const rates = defaultRatesFromSnapshot(defaultsQuery.data)
    if (Object.keys(rates).length === 0) return
    store.applyTrackDefaultRates(rates)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultsQuery.data])

  const loanInputDisabled = Number(store.propertyValueText.replace(/[,\s]/g, '')) > 0

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    store.submit()
    if (!useCalculatorStore.getState().error) {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  /**
   * Renders status-tagged summary lines as blocks, adding a larger gap when
   * the status group changes (positive → negative → info) so good, bad and
   * general-info messages read as groups (feedback request).
   */
  const renderNoteLines = (lines: NoteLine[]): ReactNode =>
    lines.map((line, index) => (
      <span
        key={index}
        className={`note-line ${line.status}${index > 0 && line.status !== lines[index - 1].status ? ' group-start' : ''
          }`}
      >
        {line.node}
      </span>
    ))

  return (
    <>
      <section className="sub-header">
        <div className="text-box main-heading">
          <h1 className="gradient-text-no-hover">{t('nav.calculators')}</h1>
        </div>
        <ScrollCue />
      </section>

      <div className="calculator-shell">
        <section className="calculator-panel" aria-label={t('nav.calculators')}>
          <div
            className="panel-heading scroll-mt-28"
            data-testid="panel-heading"
            ref={panelHeadingRef}
          >
            <div>
              <h2>{t('calculator.panelHeading')}</h2>
              {/* Which saved mix is in the editor, so a visitor who loaded one
                  (or reset it) can see they are still editing it rather than
                  wondering whether the next save will overwrite it. */}
              {loadedMixId && (
                <div className="panel-mix-actions" data-testid="panel-mix-actions">
                  {loadedMixLabel && (
                    <p className="panel-mix-title" data-testid="mix-title">
                      {t('savedMixes.editingMix')}: <strong>{loadedMixLabel}</strong>
                    </p>
                  )}
                  {signedIn && <NewMixButton />}
                </div>
              )}
            </div>
            <div className="panel-heading-actions">
              <button
                id="open-comparison"
                data-testid="open-comparison"
                className="reset-button"
                type="button"
                onClick={openComparison}
              >
                {t('compare.openFromCalculator')}
              </button>
              {/* A button, not a link: the seed must be requested before the
                  unsaved-changes guard evaluates the navigation, exactly like
                  the comparison action beside it. */}
              <button
                id="open-refinance"
                data-testid="open-refinance"
                className="reset-button"
                type="button"
                onClick={openRefinance}
              >
                {t('refinance.openLink')}
              </button>
              <button
                id="reset-calculator"
                data-testid="reset-calculator"
                className="reset-button"
                type="button"
                disabled={!canReset}
                onClick={() => setResetConfirmOpen(true)}
              >
                {t('calculator.reset')}
              </button>
            </div>
          </div>

          <form id="mortgage-form" noValidate onSubmit={handleSubmit}>
            <div className="starting-point">
              {/* אישור עקרוני approval date: the rate quoted in a pre-approval
                  holds for a fixed window (Bank of Israel), so the calculator
                  reports how long the quoted rates are still good for. It sits
                  before the loan amount on the same row - the offer's date
                  frames the loan it priced. It is reported, never
                  auto-corrected, and is persisted with the saved offer - the
                  hint says so. htmlFor names the input directly: the tooltip's "?" button
                  is the label's first labelable descendant, so nesting alone
                  would hand the label to it (see the term slider). */}
              <div className="starting-approval" data-testid="rate-validity-row">
                <label className="input-group rate-validity-field" htmlFor="approval-date">
                  <span className="label-help-row">
                    <span className="label-help-text">{t('calculator.approvalDateLabel')}</span>
                    <HelpTooltip
                      label={t('calculator.help.approvalDateAria')}
                      content={t('calculator.help.approvalDate')}
                      testId="help-approval-date"
                    />
                  </span>
                  <span className="input-wrap">
                    <DateField
                      id="approval-date"
                      value={store.approvalDateText}
                      onChange={(value) => store.setApprovalDate(value)}
                      placeholder={t('calculator.approvalDateFormat')}
                      describedBy="approval-date-format"
                      testId="approval-date"
                    />
                  </span>
                  <span id="approval-date-format" className="visually-hidden">
                    {t('calculator.approvalDateFormatHint')}
                  </span>
                </label>

                {/* The validity status hangs directly under the date input it
                    describes. Out of flow, so a long message never lifts the
                    date field away from the loan amount next to it. */}
                <div className="starting-approval-status">
                  <RateValidityChip
                    approvalDate={store.approvalDateText}
                    testId="rate-validity-chip"
                    className="rate-validity-row-chip"
                  />
                </div>
              </div>

              <label className="starting-amount">
                {t('calculator.startingAmountLabel')}
                <MoneyInput
                  value={store.startingNoNeed ? t('calculator.noNeed') : store.startingAmountText}
                  onChange={(raw, caret) => store.setStartingAmount(raw, caret)}
                  disabled={loanInputDisabled}
                  suffix="₪"
                  ariaLabel={t('calculator.startingAmountLabel')}
                  testId="starting-amount"
                />
              </label>

              {/* The term slider and the actions share one sub-row: on the
                  narrow tiers they group (the buttons ride the slider's line
                  instead of taking a line of their own); from 651px up the
                  wrapper dissolves, so both stay direct items of the starting
                  row as before. */}
              <div className="starting-term-actions">
                <div className="term-slider">
                  {/* Keep the label bound to the slider, separate from its actions. */}
                  <span className="label-help-row">
                    <label className="label-help-text" htmlFor="term-years">{t('calculator.termLabel')}</label>
                    <HelpTooltip
                      label={t('calculator.help.termAria')}
                      content={t('calculator.help.term')}
                      linkTo="/articles/mortgage-track-types"
                      linkLabel={t('calculator.help.readMore')}
                      testId="help-term"
                    />
                  </span>
                  <ConfirmedTermSlider
                    requiresConfirmation={store.tracks.some((track) => track.yearsOverridden || Number(track.yearsText) !== store.termYears)}
                    min={1}
                    max={MAX_YEARS}
                    value={store.termYears}
                    onValueChange={(value) => store.setTermYears(value)}
                    labelLow="1"
                    labelHigh={String(MAX_YEARS)}
                    ariaLabel={t('calculator.termLabel')}
                    testId="term-years"
                  />
                </div>

                {/* Show payments is the primary action and the save control is
                    its peer: both act on the mix the user has built, so they
                    share one cell and the same button treatment. */}
                <div className="starting-actions" data-testid="starting-actions">
                  <button
                    className="calculate-button starting-calculate-button"
                    type="submit"
                    data-testid="show-payments"
                  >
                    <span>{t('calculator.showPayments')}</span>
                  </button>
                  <SaveMixButton />
                </div>
              </div>

            </div>

            <div className="limits-row">
              <label className="input-group">
                {t('calculator.purposeLabel')}
                <FlipSelect
                  value={store.purpose}
                  onChange={(value) => store.setPurpose(value as PropertyPurpose)}
                  testId="property-purpose"
                >
                  <option value="first">{t('calculator.purposeFirst')}</option>
                  <option value="upgrade">{t('calculator.purposeUpgrade')}</option>
                  <option value="investment">{t('calculator.purposeInvestment')}</option>
                </FlipSelect>
              </label>

              <label className="input-group">
                {t('calculator.propertyValueLabel')}
                <MoneyInput
                  value={store.propertyValueText}
                  onChange={(raw, caret) => store.setPropertyValue(raw, caret)}
                  onBlur={() => store.setPropertyBlur()}
                  suffix="₪"
                  placeholder={vm.propertyValuePlaceholder}
                  ariaLabel={t('calculator.propertyValueLabel')}
                  testId="property-value"
                />
              </label>

              <label className="input-group">
                {t('calculator.capitalLabel')}
                <MoneyInput
                  value={store.capitalText}
                  onChange={(raw, caret) => store.setCapital(raw, caret)}
                  onBlur={() => store.setCapitalBlur()}
                  suffix="₪"
                  placeholder={vm.capitalPlaceholder}
                  ariaLabel={t('calculator.capitalLabel')}
                  testId="initial-capital"
                />
              </label>

              <label className="input-group">
                {t('calculator.incomeLabel')}
                <MoneyInput
                  value={store.incomeText}
                  onChange={(raw, caret) => store.setIncome(raw, caret)}
                  onBlur={() => store.setIncomeBlur()}
                  suffix="₪"
                  placeholder={vm.incomePlaceholder}
                  ariaLabel={t('calculator.incomeLabel')}
                  testId="monthly-income"
                />
              </label>
            </div>

            {/* Transaction costs (realtor / lawyer / appraiser) - market
                norms the user can edit, distinct from the regulatory limits
                row above. Realtor and lawyer pair an editable percent with an
                editable ₪ amount (VAT-inclusive) on one line; each drives the
                other, with the percent staying canonical. The appraiser fee
                is a single editable amount input. */}
            <div className="costs-row" data-testid="costs-row">
              <label className="input-group fee-group">
                {t('calculator.realtorPercentLabel')}
                <span className={`fee-inputs${vm.feeAmountsVisible ? '' : ' percent-only'}`}>
                  <span className="input-wrap percent-wrap">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={store.realtorPercentText}
                      onChange={(event) => store.updateRealtorPercent(event.target.value)}
                      placeholder={vm.realtorPercentHint ?? undefined}
                      aria-label={t('calculator.realtorPercentLabel')}
                      name="realtor-percent"
                      data-testid="realtor-percent"
                    />
                    <span aria-hidden="true">%</span>
                  </span>
                  {vm.feeAmountsVisible && (
                    <MoneyInput
                      className="fee-amount-wrap"
                      value={store.realtorAmountText}
                      onChange={(raw, caret) => store.updateRealtorAmount(raw, caret)}
                      suffix="₪"
                      placeholder={vm.realtorAmountHint ?? undefined}
                      ariaLabel={t('calculator.realtorAmountLabel')}
                      testId="realtor-amount"
                    />
                  )}
                </span>
              </label>

              <label className="input-group fee-group">
                {t('calculator.lawyerPercentLabel')}
                <span className={`fee-inputs${vm.feeAmountsVisible ? '' : ' percent-only'}`}>
                  <span className="input-wrap percent-wrap">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={store.lawyerPercentText}
                      onChange={(event) => store.updateLawyerPercent(event.target.value)}
                      placeholder={vm.lawyerPercentHint ?? undefined}
                      aria-label={t('calculator.lawyerPercentLabel')}
                      name="lawyer-percent"
                      data-testid="lawyer-percent"
                    />
                    <span aria-hidden="true">%</span>
                  </span>
                  {vm.feeAmountsVisible && (
                    <MoneyInput
                      className="fee-amount-wrap"
                      value={store.lawyerAmountText}
                      onChange={(raw, caret) => store.updateLawyerAmount(raw, caret)}
                      suffix="₪"
                      placeholder={vm.lawyerAmountHint ?? undefined}
                      ariaLabel={t('calculator.lawyerAmountLabel')}
                      testId="lawyer-amount"
                    />
                  )}
                </span>
                {vm.lawyerFloorApplied && (
                  <small className="fee-floor-note" data-testid="lawyer-floor-note">
                    {t('calculator.lawyerFloorNote', { amount: vm.lawyerFloorAmount })}
                  </small>
                )}
              </label>

              <label className="input-group">
                {t('calculator.appraiserFeeLabel')}
                <MoneyInput
                  value={store.appraiserFeeText}
                  onChange={(raw, caret) => store.updateAppraiserFee(raw, caret)}
                  suffix="₪"
                  ariaLabel={t('calculator.appraiserFeeLabel')}
                  testId="appraiser-fee"
                />
              </label>

              <label className="input-group">
                {t('calculator.renovationsLabel')}
                <MoneyInput
                  value={store.renovationAmountText}
                  onChange={(raw, caret) => store.updateRenovationAmount(raw, caret)}
                  suffix="₪"
                  ariaLabel={t('calculator.renovationsLabel')}
                  testId="renovations-amount"
                />
              </label>

              {/* One shared note for the whole row: every ₪ figure in the
                  costs row includes VAT. Spans all grid columns so it reads
                  once instead of repeating under each fee pair. */}
              {vm.feeAmountsVisible && (
                <span className="fee-vat-note fee-vat-note-row">
                  {t('calculator.feeVatIncluded')}
                </span>
              )}
            </div>

            {/* Other expenses (car loan etc.) - the recurring monthly amount
                folds into the payment-to-income check, and the optional
                one-time amount (moving, furniture) joins the upfront cash
                total. Repeatable rows with a free-text label and two amounts. */}
            <div
              className={`expenses-block${store.otherExpenses.length === 0 ? ' no-expenses' : ''}`}
              data-testid="expenses-block"
            >
              {store.otherExpenses.map((expense, index) => (
                <Fragment key={expense.id}>
                  <div
                    className={`expense-row${removingExpenseIds.has(expense.id) ? ' removing' : ''}`}
                    onAnimationEnd={() => finishRemoveExpense(expense.id)}
                  >
                    <button
                      type="button"
                      className="expense-remove-button"
                      onClick={() => animateRemoveExpense(expense.id)}
                      aria-label={t('calculator.expenseRemove')}
                      data-testid={`expense-remove-${expense.id}`}
                    >
                      ×
                    </button>
                    <label className="input-group expense-label-group">
                      {t('calculator.expenseLabel')}
                      <div className="input-wrap expense-label-wrap">
                        <input
                          type="text"
                          value={expense.label}
                          onChange={(event) =>
                            store.updateOtherExpenseLabel(expense.id, event.target.value)
                          }
                          aria-label={t('calculator.expenseLabelAria')}
                          name={`expense-label-${expense.id}`}
                          data-testid={`expense-label-${expense.id}`}
                        />
                      </div>
                    </label>
                    <label className="input-group expense-amount-group">
                      {t('calculator.expenseAmountLabel')}
                      <MoneyInput
                        value={expense.amountText}
                        onChange={(raw, caret) =>
                          store.updateOtherExpenseAmount(expense.id, raw, caret)
                        }
                        suffix="₪"
                        ariaLabel={t('calculator.expenseAmountLabel')}
                        testId={`expense-amount-${expense.id}`}
                      />
                    </label>
                    <label className="input-group expense-onetime-group">
                      {t('calculator.expenseOneTimeAmountLabel')}
                      <MoneyInput
                        value={expense.oneTimeAmountText}
                        onChange={(raw, caret) =>
                          store.updateOtherExpenseOneTimeAmount(expense.id, raw, caret)
                        }
                        suffix="₪"
                        ariaLabel={t('calculator.expenseOneTimeAmountLabel')}
                        testId={`expense-onetime-${expense.id}`}
                      />
                    </label>
                  </div>
                  {/* The add control rides its own line directly below the
                      last expense row, until the row cap is reached. */}
                  {index === store.otherExpenses.length - 1 &&
                    store.otherExpenses.length < MAX_OTHER_EXPENSES && (
                      <div className="expense-row expense-add-under-last">
                        <button
                          type="button"
                          className="expense-add-button"
                          onClick={() => store.addOtherExpense()}
                          data-testid="add-expense"
                        >
                          {t('calculator.otherExpensesAdd')} +
                        </button>
                      </div>
                    )}
                </Fragment>
              ))}
              {store.otherExpenses.length === 0 && (
                <div className="expense-row expense-add-row">
                  <button
                    type="button"
                    className="expense-add-button"
                    onClick={() => store.addOtherExpense()}
                    data-testid="add-expense"
                  >
                    {t('calculator.otherExpensesAdd')} +
                  </button>
                </div>
              )}
            </div>

            {/* Goal profile (Step 34): optional occupancy and planning
                constraints saved with the scenario. Collapsed by default, so
                the calculator looks and behaves as before until it is used. */}
            <GoalProfileSection />

            {/* Summary notes: the capital/closing-cost breakdown and the
                regulatory warnings on one list, grouped good → bad → info */}
            <div
              id="summary-notes"
              hidden={vm.summaryNotes.length === 0}
              data-testid="summary-notes"
              role="alert"
              className={`summary-notes${vm.allGood ? ' all-good' : ''}`}
            >
              {renderNoteLines(vm.summaryNotes)}
            </div>

            {/* Purchase-tax ladder: the text breakdown of the 💡 tax line,
                collapsed by default so the terse summary stays clean. It lists
                every bracket, each band's amounts filled once the value
                reaches it (unreached ones with "-"), the total row quotes the
                same exact tax as the summary, and the band the value
                falls into carries an accent border. Always shown when a value
                basis exists - below the exemption the 0% band just reads as
                the full value at zero tax. */}
            {vm.taxBreakdown && (
              <details className="tax-breakdown" data-testid="purchase-tax-breakdown">
                <summary>
                  <span className="collapse-caret" aria-hidden="true" />
                  {t('calculator.taxBreakdown.title')}
                </summary>
                <table className="tax-breakdown-table">
                  <thead>
                    <tr>
                      <th scope="col">{t('calculator.taxBreakdown.rateHeader')}</th>
                      <th scope="col">{t('calculator.taxBreakdown.rangeHeader')}</th>
                      <th scope="col">{t('calculator.taxBreakdown.taxableHeader')}</th>
                      <th scope="col" className="tax-col">
                        {t('calculator.taxBreakdown.taxHeader')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {vm.taxBreakdown.rows.map((row) => (
                      <HoverTooltip
                        key={row.key}
                        as="tr"
                        srText={false}
                        className={row.isCurrent ? 'is-current' : undefined}
                        content={
                          row.isCurrent ? t('calculator.taxBreakdown.current') : undefined
                        }
                      >
                        <td>
                          {row.rateText}
                          {row.isCurrent && (
                            <span className="visually-hidden">
                              {t('calculator.taxBreakdown.current')}
                            </span>
                          )}
                        </td>
                        <td>{row.rangeNode}</td>
                        <td>{row.taxableText}</td>
                        <td className="tax-col">{row.taxText}</td>
                      </HoverTooltip>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="tax-total-row">
                      <th scope="row" colSpan={3}>
                        {t('calculator.taxBreakdown.total')}
                      </th>
                      <td className="tax-col">{vm.taxBreakdown.totalText}</td>
                    </tr>
                  </tfoot>
                </table>
              </details>
            )}

            <PresetSelector />
            <SampleQuotesMenu />

            <div id="tracks-list" data-testid="tracks-list">
              {store.tracks.map((track, index) => (
                <TrackForm key={track.id} track={track} index={index} />
              ))}
            </div>

            {store.tracks.length < MAX_TRACKS && (
              <button
                type="button"
                id="add-track"
                data-testid="add-track"
                className="add-track-button"
                onClick={() => store.addTrack({ years: store.termYears })}
              >
                {t('calculator.addTrack')}
              </button>
            )}

            <p
              id="form-error"
              role="alert"
              hidden={!store.error}
              data-testid="form-error"
              className="form-error"
            >
              {vm.errorMessageIsHtml ? (
                <>
                  {t('calculator.errors.variableCapLine1')}
                  <br />
                  {t('calculator.errors.variableCapLine2').trimStart()}
                </>
              ) : (
                vm.errorMessage
              )}
            </p>

            {store.error && (
              <button
                type="button"
                id="autofix-mix"
                data-testid="autofix-mix"
                className="autofix-button"
                onClick={() => store.autofixMix()}
              >
                {t('calculator.autofix')}
              </button>
            )}

            <p className="regulatory-note">
              <strong>⚠️</strong> {t('calculator.regulatoryNote')}
            </p>
          </form>

          {/* The prepayment-penalty facts now sit next to the computed fee
              they explain, inside the early-repayment section. */}
        </section>

        <div ref={resultsRef}>
          <div className="mb-3 flex justify-end">
            <ReportButton
              getSource={() => {
                const state = useCalculatorStore.getState()
                return {
                  kind: 'single',
                  label: state.loadedMixLabel ?? '',
                  tracks: serializeSavableTracks(state.tracks),
                  scenario: serializeScenario(state),
                }
              }}
              disabled={vm.snapshot.isEmpty || Boolean(store.error)}
            />
          </div>
          <ResultsCards />
        </div>

        <ScenarioAnalysisSection />

        <ScheduleSection />

        {/* Forward-looking scenarios: the reset chart and the interest vs
            indexation forecast both read the same mix, and both assumptions
            are stated in the panel. */}
        <ForecastSection />

        {/* Early-repayment fee: priced off the schedule above (the remaining
            payments are the formula's own input). It follows the forecast
            section, which reads the same mix's resets and indexation. */}
        <PrepaymentSection />
      </div>

      <AppModal
        open={unsavedOpen}
        onOpenChange={(open) => {
          if (!open) stayOnPage()
        }}
        testId="unsaved-mix-confirm"
        dir={i18n.dir()}
        contentClassName="max-w-[420px] !shadow-[0_12px_32px_rgba(15,15,15,0.30)]"
      >
        <div className="p-6">
          <h3 className="mb-4 text-[20px] font-bold leading-tight text-ink">
            {t('savedMixes.unsavedTitle')}
          </h3>
          <p className="text-[15px] leading-relaxed text-ink">{t('savedMixes.unsavedBody')}</p>
          <div className="mt-6 modal-actions flex-wrap">
            {signedIn && (
              <button
                type="button"
                data-testid="unsaved-mix-save"
                className="rounded-[5px] bg-[var(--calc-teal)] px-5 py-2 text-[15px] font-semibold text-white transition-colors hover:bg-[var(--calc-teal-deep)]"
                onClick={saveFromUnsaved}
              >
                {t('savedMixes.unsavedSave')}
              </button>
            )}
            <button
              type="button"
              data-testid="unsaved-mix-stay"
              className="rounded-[5px] border border-[var(--calc-line)] px-5 py-2 text-[15px] font-medium text-[var(--calc-muted)] transition-colors hover:text-[var(--calc-teal-dark)]"
              onClick={stayOnPage}
            >
              {t('savedMixes.unsavedStay')}
            </button>
            <button
              type="button"
              data-testid="unsaved-mix-leave"
              className="rounded-[5px] border border-[var(--calc-line)] px-5 py-2 text-[15px] font-medium text-[var(--calc-muted)] transition-colors hover:text-[var(--calc-teal-dark)]"
              onClick={leaveWithoutSaving}
            >
              {t('savedMixes.unsavedLeave')}
            </button>
          </div>
        </div>
      </AppModal>

      <AppModal
        open={resetConfirmOpen}
        onOpenChange={setResetConfirmOpen}
        testId="reset-confirm"
        dir={i18n.dir()}
        contentClassName="max-w-[420px] !shadow-[0_12px_32px_rgba(15,15,15,0.30)]"
      >
        <div className="p-6 pb-6">
          <div className="mb-5">
            <h3 className="text-[20px] font-bold leading-tight text-ink">
              {t('calculator.resetConfirmTitle')}
            </h3>
            <p className="mt-4 text-[15px] leading-relaxed text-ink">
              {t('calculator.resetConfirmMessage')}
            </p>
          </div>
          <div className="modal-actions modal-actions-reversed">
            <button
              type="button"
              data-testid="reset-confirm-no"
              className="rounded-[5px] border border-[var(--calc-line)] px-5 py-2 text-[15px] font-medium text-[var(--calc-muted)] transition-colors hover:text-[var(--calc-teal-dark)]"
              onClick={() => setResetConfirmOpen(false)}
            >
              {t('calculator.resetCancel')}
            </button>
            <button
              type="button"
              data-testid="reset-confirm-yes"
              className="rounded-[5px] bg-[var(--calc-teal)] px-5 py-2 text-[15px] font-semibold text-white transition-colors hover:bg-[var(--calc-teal-deep)]"
              onClick={confirmReset}
            >
              {t('calculator.resetConfirm')}
            </button>
          </div>
        </div>
      </AppModal>
    </>
  )
}

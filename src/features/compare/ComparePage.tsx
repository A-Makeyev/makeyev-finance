'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, setNavigationBlockGuard, useNavigate } from '@/router'
import { ScrollCue } from '@/components/layout/ScrollCue'
import { AppModal } from '@/components/ui/AppModal'
import { authClient } from '@/lib/auth-client'
import {
  FALLBACK_INFLATION,
  LAWYER_MINIMUM_FEE,
  MAX_MIXES,
  MAX_TRACKS,
  MAX_YEARS,
  RESET_MONTH_OPTIONS,
  TRACK_TYPES,
  defaultResetMonthsFor,
  VAT_RATE,
  isVariableType,
  type AmortizationMethod,
  type PropertyPurpose,
  type TrackType,
} from '@/lib/amortization'
import {
  formatCurrency,
  formatGroupedNumber,
  formatRatePercent,
  formatRatio,
  formatSignedCurrency,
  parseAmountText,
} from '@/lib/format'
import { PRESET_IDS } from '@/lib/amortization'
import { MoneyInput } from '@/components/ui/MoneyInput'
import { DateField } from '@/components/ui/DateField'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { TermSlider } from '@/components/ui/TermSlider'
import { HelpTooltip } from '@/components/ui/HelpTooltip'
import { RateValidityChip } from '@/components/ui/RateValidityChip'
import { averageRateForTerm, FALLBACK_MARKET_RATE_PERCENT, type AverageRateKind } from '@/lib/averageRates'
import { FORECAST_STEP_PERCENT } from '@/lib/forecast'
import { prepaymentFeeByYear } from '@/lib/prepaymentProjection'
import { formatDateOnly, rateValidityStatus } from '@/lib/rateValidity'
import { useAverageRates, useTrackDefaultRates } from '@/services/rates'
import { usePrimeRateSnapshot } from '@/services/boi'
import { defaultRatesFromSnapshot } from '@/lib/trackDefaultRates'
import { useMediaQuery } from '@/hooks/useScrolled'
import {
  isComparisonDirty,
  serializeComparisonSnapshot,
  useComparisonStore,
} from '@/stores/comparisonStore'
import { SavedItemsMenu } from '@/components/ui/SavedItemsMenu'
import { SaveComparisonButton } from '@/features/comparisons/SaveComparisonButton'
import { ReportButton } from '@/features/reports/ReportButton'
import { useSavedComparisons, type SavedComparison } from '@/features/comparisons/api'
import {
  markPendingComparisonSave,
  takePendingComparisonSave,
} from '@/features/comparisons/pendingSave'
import { TrackMixDonut } from '@/features/calculator/TrackMixDonut'
import { TrackGraceFields } from '@/features/calculator/TrackGraceFields'
import { sharedInputSuggestions, type ScenarioResult } from './computeScenario'
import { compareCashFlows } from './cashflow'
import { CompareTrendChart, type RateScenarioGroup, type TrendSeries } from './CompareTrendChart'
import { ScheduleTable } from './ScheduleTable'

/**
 * Side-by-side mortgage scenario comparison (/compare).
 *
 * Layout (confirmed with the user):
 * - Every scenario is one result card, in the SAME columns as its editor, so
 *   the results read directly under the mix that produced them. Each card
 *   carries its metrics (best-per-metric highlighted), compliance status and
 *   yearly payments table.
 * - Below the cards sit three comparison charts (remaining debt, total paid,
 *   cumulative interest), each plotting every mix as its own line/area so the
 *   differences read at a glance, plus a full-width stacked קרן/ריבית
 *   composition chart (the monthly-payment line duplicated its story).
 * - Mobile (~360px): the same cards, switched by a scenario switcher (tabs)
 *   rather than a long stack.
 *
 * Every number comes from the comparison store, which calls the same pure
 * amortization.ts functions as the main calculator - no re-implemented math.
 */

/** One metric row definition: label + value extraction + lower-is-better flag. */
interface MetricDef {
  key: string
  label: (years: number) => string
  value: (result: ScenarioResult) => string
  /** Numeric basis for "best in row" highlighting (null = never highlight). */
  best: (result: ScenarioResult) => number | null
  /** True when a HIGHER value is better (none today except payback-adjacent rows). */
  higherIsBetter?: boolean
  /** Only meaningful when at least two scenarios have a computable value. */
  isCurrency?: boolean
}

/** One color per mix, matching the trend gallery's series tokens. */
const MIX_COLORS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)']

/** The lawyer floor, VAT-inclusive, shown in the floor note (calculator parity). */
const LAWYER_FLOOR_WITH_VAT = formatGroupedNumber(Math.round(LAWYER_MINIMUM_FEE * (1 + VAT_RATE)))

export function ComparePage() {
  const { t, i18n } = useTranslation()
  const isDesktop = useMediaQuery('(min-width: 1001px)')
  // Which scenario the mobile stacked view shows (index into scenarios).
  const [mobileIndex, setMobileIndex] = useState(0)
  const navigate = useNavigate()
  const { data: session } = authClient.useSession()
  const signedIn = Boolean(session)

  // Saved-comparison deep link (?comparison=<id>): opening a card navigates
  // here rather than mutating the store, so a refresh or bookmark reloads the
  // same snapshot. Read from window.location for the same static-route reason
  // as the calculator's deep links, and load exactly once so a background
  // refetch cannot overwrite later edits.
  const [deepLinkComparisonId, setDeepLinkComparisonId] = useState<string | null>(null)
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('comparison')
    if (id) setDeepLinkComparisonId(id)
  }, [])
  const savedComparisons = useSavedComparisons(signedIn)
  const deepLinkLoaded = useRef(false)
  useEffect(() => {
    if (deepLinkLoaded.current || !deepLinkComparisonId || !savedComparisons.data) return
    const saved = savedComparisons.data.comparisons.find(
      (item) => item.id === deepLinkComparisonId,
    )
    if (!saved) return
    deepLinkLoaded.current = true
    useComparisonStore.getState().loadSavedComparison(saved.snapshot, saved.id, saved.label)
  }, [deepLinkComparisonId, savedComparisons.data])

  /**
   * Choosing a saved comparison from the header menu loads it in place, the
   * same way the profile's "open" link does through the deep link. The URL is
   * rewritten too, so a refresh (or a bookmark) still opens this snapshot.
   */
  function loadSavedComparison(saved: SavedComparison) {
    useComparisonStore.getState().loadSavedComparison(saved.snapshot, saved.id, saved.label)
    const url = new URL(window.location.href)
    url.searchParams.set('comparison', saved.id)
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }

  // Leaving the page with unsaved comparison work warns first. beforeunload
  // covers reload/close and browser back-forward; the router guard covers
  // in-app links and navigations.
  const comparisonDirty = useComparisonStore((s) => isComparisonDirty(s))
  const [unsavedOpen, setUnsavedOpen] = useState(false)
  const pendingNav = useRef<string | null>(null)

  useEffect(() => {
    if (!comparisonDirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [comparisonDirty])

  useEffect(() => {
    if (!comparisonDirty) {
      setNavigationBlockGuard(null)
      return
    }
    setNavigationBlockGuard((to) => {
      // Signing in is how a signed-out visitor saves, so it must never be
      // blocked by the unsaved guard. Staying on /compare is not leaving.
      if (to.startsWith('/compare') || to.startsWith('/login')) return true
      pendingNav.current = to
      setUnsavedOpen(true)
      return false
    })
    return () => setNavigationBlockGuard(null)
  }, [comparisonDirty])

  /** Discard the edits (back to the saved/initial baseline), then continue. */
  const leaveWithoutSaving = () => {
    const target = pendingNav.current
    pendingNav.current = null
    setUnsavedOpen(false)
    setNavigationBlockGuard(null)
    useComparisonStore.getState().discardComparisonChanges()
    if (target) navigate(target)
  }

  const stayOnPage = () => {
    pendingNav.current = null
    setUnsavedOpen(false)
  }

  /** The dialog's Save hands off to the one save surface and stays here. */
  const saveFromUnsaved = () => {
    useComparisonStore.getState().requestSaveComparison()
    stayOnPage()
  }

  /**
   * Signed out, the dialog offers sign-in instead of a disabled Save. The
   * pending flag makes the save dialog open on return, so signing in and
   * saving is one uninterrupted action rather than a detour.
   */
  const signInToSave = () => {
    markPendingComparisonSave()
    pendingNav.current = null
    setUnsavedOpen(false)
    setNavigationBlockGuard(null)
    navigate('/login?next=/compare')
  }

  // Back from login: if the edited comparison is still in memory, reopen the
  // save dialog. A full reload (social sign-in) starts from the clean default
  // comparison, and opening a save dialog for that would be noise.
  useEffect(() => {
    if (!signedIn) return
    if (!takePendingComparisonSave()) return
    if (!isComparisonDirty(useComparisonStore.getState())) return
    useComparisonStore.getState().requestSaveComparison()
  }, [signedIn])

  const scenarios = useComparisonStore((s) => s.scenarios)
  const shared = useComparisonStore((s) => s.shared)
  const results = useComparisonStore((s) => s.results)
  const fee = useComparisonStore((s) => s.fee)
  // The same BOI average table the calculator's prepayment panel reads, so
  // both pages price the fee from one current comparison rate.
  const rates = useAverageRates()
  // Live prime anchor, shared with the calculator/home query cache.
  const primeQuery = usePrimeRateSnapshot()
  useEffect(() => {
    const snapshot = primeQuery.data
    if (!snapshot) return
    useComparisonStore.getState().applyPrimeRate(snapshot.primeRate)
  }, [primeQuery.data])
  const defaultsQuery = useTrackDefaultRates()
  useEffect(() => {
    if (!defaultsQuery.data) return
    const rates = defaultRatesFromSnapshot(defaultsQuery.data)
    if (Object.keys(rates).length === 0) return
    useComparisonStore.getState().applyTrackDefaultRates(rates)
  }, [defaultsQuery.data])
  // The single fixed expense row (monthly + one-time): the page keeps exactly
  // one, so index 0 is always present (default inputs and reset both seed it).
  const expense = shared.otherExpenses[0]
  // Select each action individually (stable references) - a single selector
  // returning a fresh object would re-render forever in Zustand v5.
  const actions = {
    setLabel: useComparisonStore((s) => s.setLabel),
    setScenarioApprovalDate: useComparisonStore((s) => s.setScenarioApprovalDate),
    setPropertyValue: useComparisonStore((s) => s.setPropertyValue),
    setCapital: useComparisonStore((s) => s.setCapital),
    setIncome: useComparisonStore((s) => s.setIncome),
    commitPropertyValueBlur: useComparisonStore((s) => s.commitPropertyValueBlur),
    commitCapitalBlur: useComparisonStore((s) => s.commitCapitalBlur),
    commitIncomeBlur: useComparisonStore((s) => s.commitIncomeBlur),
    setPurpose: useComparisonStore((s) => s.setPurpose),
    updateRealtorPercent: useComparisonStore((s) => s.updateRealtorPercent),
    updateLawyerPercent: useComparisonStore((s) => s.updateLawyerPercent),
    updateRealtorAmount: useComparisonStore((s) => s.updateRealtorAmount),
    updateLawyerAmount: useComparisonStore((s) => s.updateLawyerAmount),
    updateAppraiserFee: useComparisonStore((s) => s.updateAppraiserFee),
    updateRenovationAmount: useComparisonStore((s) => s.updateRenovationAmount),
    updateSharedExpenseMonthly: useComparisonStore((s) => s.updateSharedExpenseMonthly),
    updateSharedExpenseOneTime: useComparisonStore((s) => s.updateSharedExpenseOneTime),
    addScenario: useComparisonStore((s) => s.addScenario),
    duplicateScenario: useComparisonStore((s) => s.duplicateScenario),
    removeScenario: useComparisonStore((s) => s.removeScenario),
    addTrack: useComparisonStore((s) => s.addTrack),
    removeTrack: useComparisonStore((s) => s.removeTrack),
    updateTrackAmount: useComparisonStore((s) => s.updateTrackAmount),
    commitTrackAmountBlur: useComparisonStore((s) => s.commitTrackAmountBlur),
    updateTrackRate: useComparisonStore((s) => s.updateTrackRate),
    commitTrackRateBlur: useComparisonStore((s) => s.commitTrackRateBlur),
    changeTrackType: useComparisonStore((s) => s.changeTrackType),
    changeTrackResetMonths: useComparisonStore((s) => s.changeTrackResetMonths),
    changeTrackGraceMonths: useComparisonStore((s) => s.changeTrackGraceMonths),
    changeTrackGraceMode: useComparisonStore((s) => s.changeTrackGraceMode),
    changeTrackMethod: useComparisonStore((s) => s.changeTrackMethod),
    setScenarioTermYears: useComparisonStore((s) => s.setScenarioTermYears),
    updateTrackYears: useComparisonStore((s) => s.updateTrackYears),
    commitTrackYearsBlur: useComparisonStore((s) => s.commitTrackYearsBlur),
    setMortgageSum: useComparisonStore((s) => s.setMortgageSum),
    fixScenario: useComparisonStore((s) => s.fixScenario),
    loadScenarioPreset: useComparisonStore((s) => s.loadScenarioPreset),
  }

  useEffect(() => {
    document.title = t('compare.metaTitle')
  }, [t])

  // Keep the mobile switcher inside bounds when scenarios are removed.
  const clampedMobileIndex = Math.min(mobileIndex, Math.max(0, scenarios.length - 1))

  /** Max term across scenarios, for the "total payments over N years" label. */
  const maxTerm = useMemo(
    () => Math.max(0, ...results.map((result) => result.maxTermYears)),
    [results],
  )

  /** Shared monthly expense total - the liability basis of the income hint. */
  const otherMonthly = useMemo(
    () =>
      shared.otherExpenses.reduce((sum, expense) => sum + parseAmountText(expense.monthlyText), 0),
    [shared.otherExpenses],
  )

  /** Shared one-time expense total - drawn from savings like renovations. */
  const oneTimeExpenses = useMemo(
    () =>
      shared.otherExpenses.reduce((sum, expense) => sum + parseAmountText(expense.oneTimeText), 0),
    [shared.otherExpenses],
  )

  /**
   * Hints for the blank shared buyer inputs (calculator parity: the calculator
   * shows the same advice as placeholders). The values come from the scenarios
   * actually being compared - the binding (largest) priced one - so the hinted
   * property value finances every column, its required equity follows תכלית
   * הרכישה, and the hinted income is the one whose ceiling allowance carries
   * that column's payment. A typed field loses its hint.
   */
  const suggestions = useMemo(
    () =>
      sharedInputSuggestions(results, {
        propertyValueText: shared.propertyValueText,
        capitalText: shared.capitalText,
        incomeText: shared.incomeText,
        purpose: shared.purpose,
        renovations: parseAmountText(shared.renovationAmountText),
        oneTimeExpenses,
        otherMonthly,
        ptiThresholdPercent: shared.ptiThresholdPercent,
      }),
    [results, shared, oneTimeExpenses, otherMonthly],
  )

  /** Hint text for a blank field: grouped digits, no currency symbol (the
      MoneyInput renders its own suffix). */
  const hintText = (value: number | null) =>
    value !== null ? formatGroupedNumber(value) : undefined

  /** A delta is signed from the candidate's point of view: + is better. */
  const deltaTone = (value: number) =>
    value > 0 ? 'is-positive' : value < 0 ? 'is-negative' : 'is-even'

  /**
   * A blank scenario has no figures to report - it shows a dash rather than a
   * ₪0 that would read as a real (free) mortgage.
   */
  const dashIfEmpty = (result: ScenarioResult, text: string) => (result.isEmpty ? '-' : text)

  const metrics: MetricDef[] = [
    {
      key: 'avgPayment',
      label: () => t('compare.metricAvgPayment'),
      value: (result) => dashIfEmpty(result, formatCurrency(result.avgMonthlyPayment)),
      best: (result) => (result.error || result.isEmpty ? null : result.avgMonthlyPayment),
      isCurrency: true,
    },
    {
      key: 'totalPayment',
      // With every scenario blank there is no term to name, so the row falls
      // back to the unqualified label.
      label: () =>
        maxTerm > 0
          ? t('compare.metricTotalPayment', { years: maxTerm })
          : t('compare.metricTotalPaymentGeneric'),
      value: (result) => dashIfEmpty(result, formatCurrency(result.totals.totalPaid)),
      best: (result) => (result.error || result.isEmpty ? null : result.totals.totalPaid),
      isCurrency: true,
    },
    {
      key: 'totalInterest',
      label: () => t('compare.metricTotalInterest'),
      value: (result) => dashIfEmpty(result, formatCurrency(result.totals.totalInterest)),
      best: (result) => (result.error || result.isEmpty ? null : result.totals.totalInterest),
      isCurrency: true,
    },
    {
      key: 'weightedRate',
      label: () => t('compare.metricWeightedRate'),
      value: (result) =>
        dashIfEmpty(result, `${formatRatePercent(result.weightedAvgInterestRate)}%`),
      best: (result) => (result.error || result.isEmpty ? null : result.weightedAvgInterestRate),
    },
    {
      key: 'overpay',
      label: () => t('compare.metricOverpay'),
      value: (result) => dashIfEmpty(result, `${formatRatePercent(result.overpayPercent)}%`),
      best: (result) => (result.error || result.isEmpty ? null : result.overpayPercent),
    },
    {
      key: 'payback',
      label: () => t('compare.metricPayback'),
      value: (result) => dashIfEmpty(result, formatRatio(result.avgPaybackRatio)),
      best: (result) => (result.error || result.isEmpty ? null : result.avgPaybackRatio),
    },
    {
      key: 'term',
      label: () => t('compare.metricTerm'),
      value: (result) =>
        result.isEmpty ? '-' : t('compare.metricTermValue', { years: result.maxTermYears }),
      best: () => null,
    },
    {
      key: 'mix',
      label: () => t('compare.metricMix'),
      value: (result) =>
        result.summaryTypes.length
          ? result.summaryTypes.map((type) => t(`calculator.trackTypes.${type}`)).join(' · ')
          : '-',
      best: () => null,
    },
    {
      key: 'loan',
      label: () => t('compare.metricLoan'),
      value: (result) => dashIfEmpty(result, formatCurrency(result.loanAmount)),
      best: () => null,
    },
    {
      key: 'recommendedIncome',
      label: () => t('compare.metricRecommendedIncome'),
      value: (result) =>
        !result.isEmpty && result.recommendedIncome !== null
          ? formatCurrency(result.recommendedIncome)
          : '-',
      best: (result) =>
        result.error || result.isEmpty || result.recommendedIncome === null
          ? null
          : result.recommendedIncome,
      isCurrency: true,
    },
    {
      key: 'upfront',
      label: () => t('compare.metricUpfront'),
      value: (result) =>
        !result.isEmpty && result.upfrontTotal !== null ? formatCurrency(result.upfrontTotal) : '-',
      best: () => null,
    },
  ]

  /** Per-row best indexes: every scenario tying for the optimum is highlighted. */
  const bestIndexes = useMemo(() => {
    const map = new Map<string, Set<number>>()
    for (const metric of metrics) {
      const values = results.map((result) => metric.best(result))
      const valid = values.filter((value): value is number => value !== null)
      if (valid.length < 2) continue
      const optimum = Math.min(...valid)
      if (!Number.isFinite(optimum)) continue
      const winners = new Set<number>()
      values.forEach((value, index) => {
        if (value !== null && Math.abs(value - optimum) < 1e-9) winners.add(index)
      })
      if (winners.size >= 1 && winners.size < results.length) map.set(metric.key, winners)
    }
    return map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, t])

  /**
   * The mix to recommend: the CHEAPEST cost of credit (interest per shekel
   * borrowed, `overpayPercent`) among the mixes that are priced AND clear the
   * regulatory limits. A cheaper mix the bank cannot approve is not a better
   * offer, so scenarios over LTV/DTI/PTI, in an error state, or still blank
   * are not candidates. Cost of credit rather than total paid, because the
   * scenarios may run for different terms: total paid grows with every extra
   * year of interest, which would always crown the shortest term instead of
   * the cheapest money. Interest per shekel still prices the same shared loan
   * across mixes, so the comparison stays apples to apples. All tied winners
   * are marked, and fewer than two candidates means there is nothing to beat,
   * so nothing is highlighted.
   */
  const bestMixIndexes = useMemo(() => {
    const candidates = results
      .map((result, index) => ({ result, index }))
      .filter(
        ({ result }) =>
          !result.isEmpty && !result.error && !result.ltv && !result.dti && !result.pti,
      )
    if (candidates.length < 2) return new Set<number>()
    const cheapest = Math.min(...candidates.map(({ result }) => result.overpayPercent))
    if (!Number.isFinite(cheapest)) return new Set<number>()
    return new Set(
      candidates
        .filter(({ result }) => Math.abs(result.overpayPercent - cheapest) < 1e-9)
        .map(({ index }) => index),
    )
  }, [results])

  /**
   * Early-repayment fee per scenario, at the end of every loan year, from the
   * same projection the calculator's prepayment panel uses. One map per
   * scenario (year -> total fee across its tracks) so the chart series below
   * can attach the fee to the schedule row with the same year.
   */
  const prepaymentTrends = useMemo(
    () =>
      results.map((result) => {
        const byYear = new Map<number, number>()
        if (result.prepaymentTracks.length === 0) return byYear
        const termMonths = result.prepaymentTracks.reduce(
          (longest, track) => Math.max(longest, track.monthlyRows.length),
          0,
        )
        const lastYear = Math.max(1, Math.floor((termMonths - 1) / 12))
        const series = prepaymentFeeByYear(result.prepaymentTracks, lastYear, {
          marketRateFor: (track, remainingYears) => {
            const kind: AverageRateKind = track.isIndexed ? 'indexed' : 'nonIndexed'
            return averageRateForTerm(
              rates.data?.tables,
              kind,
              remainingYears,
              FALLBACK_MARKET_RATE_PERCENT,
            )
          },
          annualInflation: FALLBACK_INFLATION,
        })
        for (const trackSeries of series) {
          for (const point of trackSeries.points) {
            byYear.set(point.year, (byYear.get(point.year) ?? 0) + point.value)
          }
        }
        return byYear
      }),
    [results, rates.data],
  )

  /**
   * The combined chart's series: one line per PRICED mix (empty and
   * error-gated scenarios have no schedule to draw). The label is the mix's
   * own name, matching its result card. The schedule rows carry the
   * scenario's fee for that year, so the chart and the table share one series.
   */
  const trendSeries = useMemo<TrendSeries[]>(
    () =>
      results.flatMap((result, index) => {
        if (result.isEmpty || result.error) return []
        const label =
          scenarios[index]?.label.trim() || t('compare.scenarioUntitle', { index: index + 1 })
        return [
          {
            label,
            // The fee is attached only for years the projection priced: the
            // last year of a schedule has no fee row (the loan is over), and
            // a zero there would draw a misleading drop to the axis.
            schedule: result.schedule.map((row) => {
              const prepaymentFee = prepaymentTrends[index]?.get(row.year)
              return prepaymentFee === undefined ? row : { ...row, prepaymentFee }
            }),
          },
        ]
      }),
    [results, scenarios, prepaymentTrends, t],
  )

  /**
   * The rate panel's mixes: every priced scenario with a payment path. A mix
   * without a contractual reset still contributes its base path (the no-change
   * scenario), so the panel never drops a compared mix, and it never disappears
   * just because the term is shorter than the first reset. The order and colors
   * match the trend gallery, so a mix keeps one color across the page.
   */
  const rateMixes = useMemo(
    () =>
      results
        .flatMap((result, index) => {
          if (result.isEmpty || result.error) return []
          return [{ result, index }]
        })
        .map((entry, mixIndex) => ({
          ...entry,
          mixIndex,
          label:
            scenarios[entry.index]?.label.trim() ||
            t('compare.scenarioUntitle', { index: entry.index + 1 }),
          color: MIX_COLORS[mixIndex % MIX_COLORS.length],
        }))
        .filter((mix) => (mix.result.forecast.scenarios[0]?.points.length ?? 0) > 0),
    [results, scenarios, t],
  )

  /**
   * Baseline-versus-candidate cash-flow comparisons. The baseline is the first
   * PRICED mix (an empty or error-gated scenario has no schedule to compare),
   * each other priced mix is a candidate, and the common horizon is the shorter
   * of the two terms. This is a cash-flow comparison only; the remaining
   * balance is reported separately so a longer term cannot read as free
   * savings. Fewer than two priced mixes means there is nothing to compare.
   */
  const cashFlowComparisons = useMemo(() => {
    const priced = results
      .map((result, index) => ({ result, index }))
      .filter(({ result }) => !result.isEmpty && !result.error && result.monthlySchedule.length > 0)
    if (priced.length < 2) return []
    const labelOf = (index: number) =>
      scenarios[index]?.label.trim() || t('compare.scenarioUntitle', { index: index + 1 })
    const feesOf = (result: ScenarioResult) =>
      (result.closingCosts?.total ?? 0) + (result.transactionCosts?.total ?? 0)
    const baseline = priced[0]
    const baselineSide = {
      label: labelOf(baseline.index),
      months: baseline.result.monthlySchedule,
      fees: feesOf(baseline.result),
    }
    return priced.slice(1).flatMap(({ result, index }) => {
      const comparison = compareCashFlows(baselineSide, {
        label: labelOf(index),
        months: result.monthlySchedule,
        fees: feesOf(result),
      })
      return comparison ? [{ ...comparison, scenarioIndex: index }] : []
    })
  }, [results, scenarios, t])

  /** The baseline's own figures, shown beside the deltas as the current mix. */
  const baselineTotals = cashFlowComparisons[0]?.baselineTotals
  const baselineRows = baselineTotals
    ? [
        {
          key: 'firstPayment',
          label: t('compare.cashFlowBaselineFirstPayment'),
          value: baselineTotals.firstPayment,
        },
        {
          key: 'interest',
          label: t('compare.cashFlowBaselineInterest'),
          value: baselineTotals.interest,
        },
        {
          key: 'indexation',
          label: t('compare.cashFlowBaselineIndexation'),
          value: baselineTotals.indexation,
        },
        {
          key: 'fees',
          label: t('compare.cashFlowBaselineFees'),
          value: baselineTotals.fees,
        },
        {
          key: 'balance',
          label: t('compare.cashFlowBaselineBalance'),
          value: baselineTotals.balance,
        },
        {
          key: 'outlay',
          label: t('compare.cashFlowBaselineOutlay'),
          value: baselineTotals.totalOutlay,
        },
      ]
    : []

  const step = FORECAST_STEP_PERCENT
  const scenarioLabel = (id: 'base' | 'up' | 'down'): string =>
    t(`calculator.forecast.scenarios.${id}`, { step })

  /**
   * One base path per mix, plus the +step and -step paths only for a mix that
   * actually resets. Without a reset those two paths lie exactly on the base
   * line, so drawing them would stack three strokes and read as noise.
   */
  const rateGroups = useMemo<RateScenarioGroup[]>(() => {
    if (rateMixes.length === 0) return []
    return rateMixes.map((mix) => {
      const { forecast } = mix.result
      const scenarios = forecast.hasResetTracks
        ? forecast.scenarios
        : forecast.scenarios.filter((scenario) => scenario.id === 'base')
      return {
        key: String(mix.index),
        label: mix.label,
        color: mix.color,
        paths: scenarios.map((scenario) => ({
          id: scenario.id,
          label: scenarioLabel(scenario.id),
          dash: scenario.id === 'up' ? 'dashed' : scenario.id === 'down' ? 'dotted' : undefined,
          points: scenario.points.map((point) => ({ year: point.year, value: point.payment })),
        })),
        resetYears: mix.result.forecast.resetYears,
      }
    })
    // scenarioLabel is derived from t and step, both already in the deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rateMixes, t, step])

  /** Years in which any compared mix resets its rate, marked on the chart. */
  const resetYears = useMemo(
    () =>
      [...new Set(rateMixes.flatMap((mix) => mix.result.forecast.resetYears))].sort(
        (left, right) => left - right,
      ),
    [rateMixes],
  )

  /** Regulatory status summary for one scenario, as short pass/fail lines. */
  const statusLines = (
    result: ScenarioResult,
    approvalDateText: string,
  ): Array<{ ok: boolean | null; text: string }> => {
    // אישור עקרוני rate validity: a lapsed or lapsing rate is a status line
    // like any other, appended to whichever branch fires so a scenario in an
    // error state still reports it. The line is absent when the date is blank,
    // invalid, or still comfortably valid.
    //
    // It carries the SAME actionable wording as the calculator's summary note
    // (calculator.warnings.rateExpiring/rateExpired), not the chip's compact
    // sentence: a results area warns and says what to do, while the chip
    // beside the field stays a short badge. Same split on both pages.
    const validity = rateValidityStatus(approvalDateText, new Date())
    const rateLine: Array<{ ok: boolean | null; text: string }> =
      validity && validity.status !== 'valid'
        ? [
            {
              ok: validity.status === 'expired' ? false : null,
              text: t(
                validity.status === 'expired'
                  ? 'calculator.warnings.rateExpired'
                  : 'calculator.warnings.rateExpiring',
                { date: formatDateOnly(validity.validUntil, i18n.language) },
              ),
            },
          ]
        : []
    if (result.error === 'positive') {
      return [{ ok: false, text: t('compare.statusErrorPositive') }, ...rateLine]
    }
    if (result.error === 'variableCap') {
      return [{ ok: false, text: t('compare.statusErrorVariableCap') }, ...rateLine]
    }
    if (result.isEmpty) return [{ ok: null, text: t('compare.statusEmpty') }, ...rateLine]
    const lines: Array<{ ok: boolean | null; text: string }> = []
    if (result.ltv) {
      lines.push({
        ok: false,
        text: t('compare.statusLtvOver', {
          percent: result.ltv.percent.toFixed(1),
          limit: result.ltv.limit,
        }),
      })
    } else {
      lines.push({ ok: true, text: t('compare.statusLtvOk') })
    }
    if (result.dti) {
      lines.push({
        ok: false,
        text: t('compare.statusDtiOver', { minIncome: formatCurrency(result.dti.minIncome) }),
      })
    } else if (result.totals.firstPayment > 0) {
      lines.push({ ok: true, text: t('compare.statusDtiOk') })
    }
    if (result.pti) {
      lines.push({
        ok: false,
        text: t('compare.statusPtiOver', { threshold: result.pti.thresholdPercent }),
      })
    } else if (result.totals.firstPayment > 0) {
      lines.push({ ok: true, text: t('compare.statusPtiOk') })
    }
    return [...lines, ...rateLine]
  }

  /** Most status lines any card shows, so every card reserves the same height
   *  and the donuts below sit on one line across cards. */
  const maxStatusLines = results.reduce(
    (max, result, index) =>
      Math.max(max, statusLines(result, scenarios[index]?.approvalDateText ?? '').length),
    0,
  )

  /** The scenario editor block (tracks + term + label), shared by both layouts. */
  const renderScenarioEditor = (scenarioIndex: number) => {
    const scenario = scenarios[scenarioIndex]
    if (!scenario) return null
    // The Bank of Israel 2/3 variable cap is caused by the variable tracks'
    // share, so flag THOSE rows red (like the calculator's flagged tracks)
    // instead of tinting the whole result card.
    const error = results[scenarioIndex]?.error
    const flagTrack = (track: (typeof scenario.tracks)[number]) =>
      error === 'variableCap' && isVariableType(track.type)
    return (
      <div
        className="compare-scenario-editor"
        data-testid={`compare-scenario-editor-${scenarioIndex + 1}`}
      >
        <div className="compare-scenario-header">
          <div className="compare-scenario-head">
            <input
              type="text"
              className="compare-scenario-name"
              value={scenario.label}
              placeholder={t('compare.scenarioUntitle', { index: scenarioIndex + 1 })}
              aria-label={t('compare.scenarioLabelAria')}
              name={`compare-scenario-name-${scenarioIndex + 1}`}
              data-testid={`compare-scenario-name-${scenarioIndex + 1}`}
              onChange={(event) => actions.setLabel(scenario.id, event.target.value)}
            />
            <div className="compare-scenario-actions">
              {scenarios.length < MAX_MIXES && (
                <button
                  type="button"
                  className="compare-icon-button"
                  aria-label={t('compare.scenarioDuplicate')}
                  data-testid={`compare-duplicate-${scenarioIndex + 1}`}
                  onClick={() => actions.duplicateScenario(scenario.id)}
                >
                  ⧉
                </button>
              )}
              {scenarios.length > 2 && (
                <button
                  type="button"
                  className="compare-icon-button"
                  aria-label={t('compare.scenarioRemove')}
                  data-testid={`compare-scenario-remove-${scenarioIndex + 1}`}
                  onClick={() => actions.removeScenario(scenario.id)}
                >
                  ×
                </button>
              )}
            </div>
          </div>
          {/* A scenario slider is the whole mix's term, so moving it applies to
              every track in that mix at once. The calculator keeps its
              confirmation (there a per-track term is the exception); here the
              extra dialog only made a normal scenario edit feel stuck. */}
          <div className="compare-term-row">
            <label htmlFor={`compare-term-${scenarioIndex + 1}`}>{t('compare.scenarioTermLabel')}</label>
            <TermSlider
              min={1}
              max={MAX_YEARS}
              value={scenario.termYears}
              onValueChange={(value) => actions.setScenarioTermYears(scenario.id, value)}
              labelLow="1"
              labelHigh={String(MAX_YEARS)}
              ariaLabel={t('compare.scenarioTermLabel')}
              inputId={`compare-term-${scenarioIndex + 1}`}
              testId={`compare-term-${scenarioIndex + 1}`}
            />
            <span>
              {t('compare.scenarioTermSuffix')}
            </span>
          </div>
        </div>
        {/* Each offer keeps its approval date and validity message together.
            The message wraps beside the date without changing sides. */}
        <div className="compare-offer-controls">
          <div className="compare-approval-row">
            <div className="compare-approval-field">
              <label
                className="input-group"
                htmlFor={`compare-approval-date-${scenarioIndex + 1}`}
              >
                <span className="label-help-row">
                  <span className="label-help-text">{t('calculator.approvalDateLabel')}</span>
                  <HelpTooltip
                    label={t('calculator.help.approvalDateAria')}
                    content={t('calculator.help.approvalDate')}
                    testId={`help-approval-date-${scenarioIndex + 1}`}
                  />
                </span>
                <span className="compare-date-line">
                  <span className="input-wrap">
                    <DateField
                      id={`compare-approval-date-${scenarioIndex + 1}`}
                      value={scenario.approvalDateText}
                      onChange={(value) => actions.setScenarioApprovalDate(scenario.id, value)}
                      placeholder={t('calculator.approvalDateFormat')}
                      describedBy={`compare-approval-date-format-${scenarioIndex + 1}`}
                      testId={`compare-approval-date-${scenarioIndex + 1}`}
                    />
                  </span>
                  <RateValidityChip
                    approvalDate={scenario.approvalDateText}
                    testId={`compare-approval-chip-${scenarioIndex + 1}`}
                  />
                </span>
                <span
                  id={`compare-approval-date-format-${scenarioIndex + 1}`}
                  className="visually-hidden"
                >
                  {t('calculator.approvalDateFormatHint')}
                </span>
              </label>
            </div>
          </div>
          {/* Preset mixes (תמהיל 1-4), calculator parity: clicking one replaces
              the scenario's tracks with the preset's allocation at the shared
              loan (or at the tracks' own total when no loan is derivable yet).
              The active preset stays highlighted. Picking a mix on a blank
              scenario therefore prices it right away - the loan was already
              entered once, above. */}
          <div
            className="compare-preset-list"
            role="group"
            aria-label={t('calculator.presetHeading')}
          >
            {PRESET_IDS.map((presetId) => (
              <button
                key={presetId}
                type="button"
                className={
                  scenario.activePreset === presetId
                    ? 'compare-preset-button active'
                    : 'compare-preset-button'
                }
                aria-pressed={scenario.activePreset === presetId}
                data-testid={`compare-preset-${scenarioIndex + 1}-${presetId}`}
                onClick={() => actions.loadScenarioPreset(scenario.id, presetId)}
              >
                {t(`calculator.preset${presetId.charAt(0).toUpperCase()}${presetId.slice(1)}`)}
              </button>
            ))}
          </div>
        </div>
        {scenario.tracks.map((track, trackIndex) => (
          <fieldset
            key={track.id}
            className={
              flagTrack(track)
                ? 'mortgage-track compare-track variable-limit-flag'
                : 'mortgage-track compare-track'
            }
            data-testid={`compare-track-${scenarioIndex + 1}-${trackIndex + 1}`}
          >
            <legend>{t('compare.trackLegend', { index: trackIndex + 1 })}</legend>
            {scenario.tracks.length > 1 && (
              <button
                type="button"
                className="remove-track"
                aria-label={t('compare.trackRemoveAria')}
                data-testid={`compare-track-remove-${scenarioIndex + 1}-${trackIndex + 1}`}
                onClick={() => actions.removeTrack(scenario.id, track.id)}
              >
                ×
              </button>
            )}

            <label className="input-group track-cell-type">
              {t('compare.trackTypeLabel')}
              <FlipSelect
                value={track.type}
                onChange={(value) => actions.changeTrackType(scenario.id, track.id, value as never)}
                testId={`compare-track-type-${scenarioIndex + 1}-${trackIndex + 1}`}
              >
                {TRACK_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(`calculator.trackTypes.${type}`)}
                  </option>
                ))}
              </FlipSelect>
            </label>

            <label className="input-group track-cell-amount">
              {t('compare.trackAmountLabel')}
              <MoneyInput
                value={track.amountText}
                onChange={(raw, caret) =>
                  actions.updateTrackAmount(scenario.id, track.id, raw, caret)
                }
                onBlur={() => actions.commitTrackAmountBlur(scenario.id, track.id)}
                suffix="₪"
                ariaLabel={t('compare.trackAmountLabel')}
                testId={`compare-track-amount-${scenarioIndex + 1}-${trackIndex + 1}`}
              />
            </label>

            <div className="input-group track-cell-years">
              <label htmlFor={`compare-track-years-${scenarioIndex + 1}-${trackIndex + 1}`}>
                {t('calculator.track.yearsLabel')}
              </label>
              <div className="input-wrap">
                <input
                  id={`compare-track-years-${scenarioIndex + 1}-${trackIndex + 1}`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_YEARS}
                  step={1}
                  value={track.yearsText}
                  onInput={(event) => actions.updateTrackYears(scenario.id, track.id, event.currentTarget.value)}
                  onBlur={() => actions.commitTrackYearsBlur(scenario.id, track.id)}
                  required
                  data-testid={`compare-track-years-${scenarioIndex + 1}-${trackIndex + 1}`}
                />
                <span>{t('calculator.track.yearsSuffix')}</span>
              </div>
            </div>

            <label className="input-group track-cell-rate">
              {t('compare.trackRateLabel')}
              <div className="input-wrap">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={0.01}
                  value={track.rateText}
                  onInput={(event) =>
                    actions.updateTrackRate(scenario.id, track.id, event.currentTarget.value)
                  }
                  onBlur={() => actions.commitTrackRateBlur(scenario.id, track.id)}
                  required
                  aria-label={t('compare.trackRateLabel')}
                  name={`compare-track-rate-${scenarioIndex + 1}-${trackIndex + 1}`}
                  data-testid={`compare-track-rate-${scenarioIndex + 1}-${trackIndex + 1}`}
                />
                <span>%</span>
              </div>
            </label>

            <div className="compare-track-term-options">
              <label className="input-group track-cell-method">
                {t('compare.trackMethodLabel')}
                <FlipSelect
                  value={track.method}
                  onChange={(value) =>
                    actions.changeTrackMethod(scenario.id, track.id, value as AmortizationMethod)
                  }
                  testId={`compare-track-method-${scenarioIndex + 1}-${trackIndex + 1}`}
                >
                  <option value="spitzer">{t('calculator.track.methodSpitzer')}</option>
                  <option value="equalPrincipal">{t('calculator.track.methodEqualPrincipal')}</option>
                </FlipSelect>
              </label>
              <TrackGraceFields
                graceMonths={track.graceMonths}
                graceMode={track.graceMode}
                termYearsText={track.yearsText}
                onChangeMonths={(months) =>
                  actions.changeTrackGraceMonths(scenario.id, track.id, months)
                }
                onChangeMode={(mode) => actions.changeTrackGraceMode(scenario.id, track.id, mode)}
                idPrefix={`compare-track-${scenarioIndex + 1}-${trackIndex + 1}`}
                testIdPrefix={`compare-track-${scenarioIndex + 1}-${trackIndex + 1}`}
              />
              {defaultResetMonthsFor(track.type) > 0 && (
                <label className="input-group track-cell-reset" htmlFor={`compare-track-reset-${scenarioIndex + 1}-${trackIndex + 1}`}>
                  {t('calculator.track.resetLabel')}
                  <FlipSelect
                    value={String(track.resetMonths)}
                    onChange={(value) =>
                      actions.changeTrackResetMonths(scenario.id, track.id, Number(value))
                    }
                    selectId={`compare-track-reset-${scenarioIndex + 1}-${trackIndex + 1}`}
                    testId={`compare-track-reset-${scenarioIndex + 1}-${trackIndex + 1}`}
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
          </fieldset>
        ))}
        {scenario.tracks.length < MAX_TRACKS && (
          <button
            type="button"
            className="add-track-button"
            data-testid={`compare-track-add-${scenarioIndex + 1}`}
            onClick={() => actions.addTrack(scenario.id)}
          >
            {t('compare.trackAdd')}
          </button>
        )}
      </div>
    )
  }

  /** Pass/fail chip for one status line. */
  const StatusChip = ({ ok, text }: { ok: boolean | null; text: string }) => (
    <span className={`compare-status ${ok === true ? 'ok' : ok === false ? 'bad' : 'muted'}`}>
      {ok === true ? '✔️ ' : ok === false ? '❌' : 'ℹ️'} {text}
    </span>
  )

  /**
   * One scenario's results as a card - the desktop grid and the mobile
   * single-card view render the exact same markup (only the test id differs:
   * the mobile view keeps `compare-card`, desktop cards carry
   * `compare-result-card-<n>`). Metric rows carry `compare-metric-<key>-<n>`
   * and keep the `best` highlight, so the comparison stays as clear as the
   * old table without the sideways-scrolling table.
   */
  const renderResultCard = (index: number, testId: string) => {
    const result = results[index]
    const scenario = scenarios[index]
    if (!result || !scenario) return null
    const label = scenario.label.trim() || t('compare.scenarioUntitle', { index: index + 1 })
    const hasFigures = !result.isEmpty && !result.error
    const isBestMix = bestMixIndexes.has(index)
    const immediateCheaper = cashFlowComparisons.some(
      (comparison) => comparison.scenarioIndex === index && comparison.breaksEvenImmediately,
    )
    const lines = statusLines(result, scenario.approvalDateText)
    return (
      <article
        key={scenario.id}
        className={isBestMix ? 'compare-result-card is-best' : 'compare-result-card'}
        data-testid={testId}
        data-best-mix={isBestMix ? 'true' : undefined}
      >
        <h2>
          {label}
          {isBestMix && (
            <span className="compare-best-mix-badge">{t('compare.bestMixBadge')}</span>
          )}
          {immediateCheaper && (
            <span className="compare-best-mix-badge compare-cheaper-badge">
              {t('compare.cashFlowImmediateBadge')}
            </span>
          )}
        </h2>
        <dl className="compare-card-metrics">
          {metrics.map((metric) => {
            const isBest = bestIndexes.get(metric.key)?.has(index) ?? false
            return (
              <div
                key={metric.key}
                data-testid={`compare-metric-${metric.key}-${index + 1}`}
                className={
                  [isBest ? 'best' : '', metric.key === 'mix' ? 'compare-metric-mix' : '']
                    .filter(Boolean)
                    .join(' ') || undefined
                }
              >
                <dt>{metric.label(maxTerm)}</dt>
                <dd title={metric.key === 'mix' ? metric.value(result) : undefined}>
                  {metric.value(result)}
                  {isBest && <span className="compare-best-badge">{t('compare.bestBadge')}</span>}
                </dd>
              </div>
            )
          })}
        </dl>
        <div className="compare-status-list">
          {lines.map((line, lineIndex) => (
            <StatusChip key={lineIndex} ok={line.ok} text={line.text} />
          ))}
          {Array.from({ length: Math.max(0, maxStatusLines - lines.length) }).map(
            (_, padIndex) => (
              <span key={`pad-${padIndex}`} className="compare-status" aria-hidden="true">
                &nbsp;
              </span>
            ),
          )}
        </div>
        {/* One-click repair, only when the scenario is in an error state: the
            ⅔ variable cap is trimmed (calculator parity) and invalid terms or
            amounts are normalised against the shared loan. */}
        {result.error && (
          <button
            type="button"
            className="autofix-button compare-autofix"
            data-testid={`compare-autofix-${index + 1}`}
            onClick={() => actions.fixScenario(scenario.id)}
          >
            {t('calculator.autofix')}
          </button>
        )}
        {hasFigures && (
          <>
            {/* Composition donut, directly above the payments table: the ring
                answers "what does this mix consist of" and the legend under
                it is the table/text equivalent of the chart (never chart-only). */}
            <div
              className="compare-mix-block"
              data-testid={`compare-mix-donut-${index + 1}`}
            >
              <TrackMixDonut
                shares={result.mixShares.map((share, shareIndex) => ({
                  trackId: `${share.type}-${shareIndex}`,
                  type: share.type as TrackType,
                  amount: share.amount,
                }))}
                size={240}
                className="compare-mix-donut-chart"
              />
            </div>
            <ScheduleTable
              rows={result.schedule}
              testIdPrefix={`compare-schedule-${index + 1}`}
              label={label}
            />
          </>
        )}
      </article>
    )
  }

  return (
    <>
      {/* compare-sub-header: page-scoped hero modifier (same convention as
          contact-sub-header) - the English title is the longest on the site
          and needs to wrap instead of overhanging narrow viewports. */}
      <section className="sub-header compare-sub-header">
        <div className="text-box main-heading">
          <h1 className="gradient-text-no-hover">{t('compare.heading')}</h1>
        </div>
        <ScrollCue />
      </section>

      <div className="compare-shell" data-testid="compare-shell">
        {/* Shared inputs: purpose, the ONE loan, property and buyer, entered
            once and priced into every scenario (the columns vary the mix, not
            the amount borrowed). The way back to the calculator the comparison
            was seeded from sits on the heading row, at the opposite side; the
            arrow is mirrored by the stylesheet under RTL, so "back" points the
            way it reads. */}
        <section
          className="compare-shared"
          data-testid="compare-shared"
          aria-label={t('compare.sharedInputsHeading')}
        >
          <div className="compare-shared-head">
            <h2>{t('compare.sharedInputsHeading')}</h2>
            <div className="compare-shared-actions">
              {signedIn && (
                <SavedItemsMenu
                  items={savedComparisons.data?.comparisons ?? []}
                  count={savedComparisons.data?.comparisons.length ?? 0}
                  max={savedComparisons.data?.max ?? 4}
                  isPending={savedComparisons.isPending}
                  isError={savedComparisons.isError}
                  triggerLabel={t('savedComparisons.myComparisonsLink')}
                  triggerClassName="compare-save-button"
                  triggerTestId="my-comparisons-menu-trigger"
                  menuTestId="saved-comparisons-menu"
                  itemTestId={(id) => `saved-comparison-menu-item-${id}`}
                  manageHref="/profile#saved-comparisons"
                  manageLabel={t('savedComparisons.profileTitle')}
                  manageTestId="my-comparisons-link"
                  loadingLabel={t('savedComparisons.loading')}
                  errorLabel={t('savedComparisons.loadError')}
                  emptyLabel={t('savedComparisons.empty')}
                  onSelect={loadSavedComparison}
                  shouldConfirm={() => isComparisonDirty(useComparisonStore.getState())}
                  confirmTitle={t('savedComparisons.loadOtherTitle')}
                  confirmBody={t('savedComparisons.loadOtherBody')}
                  confirmAction={t('savedComparisons.loadOtherAction')}
                  confirmTestId="load-comparison-confirm"
                />
              )}
              <ReportButton
                className="compare-save-button"
                disabled={!results.some((result) => !result.isEmpty)}
                getSource={() => {
                  const state = useComparisonStore.getState()
                  return {
                    kind: 'comparison',
                    label: state.loadedComparisonLabel ?? '',
                    snapshot: serializeComparisonSnapshot({
                      shared: state.shared,
                      scenarios: state.scenarios,
                    }),
                  }
                }}
              />
              <SaveComparisonButton />
              <Link className="compare-back" to="/calculators" data-testid="compare-back">
                {/* The arrow is mirrored by the stylesheet under RTL, so "back"
                    points the way the layout reads (e2e measures its geometry). */}
                {t('compare.backToCalculator')}
                <span className="compare-back-icon" aria-hidden="true">
                  →
                </span>
              </Link>
            </div>
          </div>
          <div className="compare-shared-grid">
            <label className="input-group">
              {t('compare.purposeLabel')}
              <FlipSelect
                value={shared.purpose}
                onChange={(value) => actions.setPurpose(value as PropertyPurpose)}
                testId="compare-purpose"
              >
                <option value="first">{t('calculator.purposeFirst')}</option>
                <option value="upgrade">{t('calculator.purposeUpgrade')}</option>
                <option value="investment">{t('calculator.purposeInvestment')}</option>
              </FlipSelect>
            </label>
            {/* סכום המשכנתא: the ONE loan every scenario is priced at, entered
                with the rest of the buyer profile. It used to sit in each
                scenario, which let the columns compare different amounts and
                made the per-row "best" highlighting meaningless; the page now
                varies the mix, not the loan. */}
            <label className="input-group">
              {t('calculator.startingAmountLabel')}
              <MoneyInput
                value={shared.mortgageSumText}
                onChange={(raw, caret) => actions.setMortgageSum(raw, caret)}
                suffix="₪"
                ariaLabel={t('calculator.startingAmountLabel')}
                testId="compare-mortgage-sum"
              />
            </label>
            {/* The property value drives the two hints below it: typing it
                fills in the equity the bank requires for it and the income
                whose ceiling allowance carries the priced scenarios (calculator
                parity - the same advice shows as grey placeholders there). */}
            <label className="input-group">
              {t('compare.propertyValueLabel')}
              <MoneyInput
                value={shared.propertyValueText}
                onChange={(raw, caret) => actions.setPropertyValue(raw, caret)}
                onBlur={() => actions.commitPropertyValueBlur()}
                suffix="₪"
                placeholder={hintText(suggestions.propertyValue)}
                ariaLabel={t('compare.propertyValueLabel')}
                testId="compare-property-value"
              />
            </label>
            <label className="input-group">
              {t('compare.capitalLabel')}
              <MoneyInput
                value={shared.capitalText}
                onChange={(raw, caret) => actions.setCapital(raw, caret)}
                onBlur={() => actions.commitCapitalBlur()}
                suffix="₪"
                placeholder={hintText(suggestions.capital)}
                ariaLabel={t('compare.capitalLabel')}
                testId="compare-capital"
              />
            </label>
            <label className="input-group">
              {t('compare.incomeLabel')}
              <MoneyInput
                value={shared.incomeText}
                onChange={(raw, caret) => actions.setIncome(raw, caret)}
                onBlur={() => actions.commitIncomeBlur()}
                suffix="₪"
                placeholder={hintText(suggestions.income)}
                ariaLabel={t('compare.incomeLabel')}
                testId="compare-income"
              />
            </label>
            {/* Other expenses (calculator parity): one fixed pair, no
                add/remove. The monthly amount folds into every scenario's
                payment-to-income check; the one-time amount joins the upfront
                cash total (and eats the equity, like renovations). It describes
                the buyer, not the scenario, so it sits with the shared inputs. */}
            {expense && (
              <>
                <label className="input-group">
                  {t('calculator.expenseAmountLabel')}
                  <MoneyInput
                    value={expense.monthlyText}
                    onChange={(raw, caret) =>
                      actions.updateSharedExpenseMonthly(expense.id, raw, caret)
                    }
                    suffix="₪"
                    ariaLabel={t('calculator.expenseAmountLabel')}
                    testId={`compare-expense-amount-${expense.id}`}
                  />
                </label>
                <label className="input-group">
                  {t('calculator.expenseOneTimeAmountLabel')}
                  <MoneyInput
                    value={expense.oneTimeText}
                    onChange={(raw, caret) =>
                      actions.updateSharedExpenseOneTime(expense.id, raw, caret)
                    }
                    suffix="₪"
                    ariaLabel={t('calculator.expenseOneTimeAmountLabel')}
                    testId={`compare-expense-onetime-${expense.id}`}
                  />
                </label>
              </>
            )}
          </div>

          {/* Transaction costs (calculator parity): one-time costs that join
              every scenario's upfront total. Realtor/lawyer pair a percent with
              an editable ₪ mirror (percent canonical, blank falls back to the
              market norm); the appraiser fee and the renovation budget are flat
              ₪ amounts. Renovations also reduce the capital the shared loan
              derives from, exactly like the calculator. They describe the
              buyer, not the scenario, so they sit here. */}
          <div className="compare-fees" data-testid="compare-fees">
            <label className="input-group fee-group">
              {t('calculator.realtorPercentLabel')}
              <span className={`fee-inputs${fee.amountsVisible ? '' : ' percent-only'}`}>
                <span className="input-wrap percent-wrap">
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={shared.realtorPercentText}
                    onChange={(event) => actions.updateRealtorPercent(event.target.value)}
                    placeholder={fee.realtorPercentHint ?? undefined}
                    aria-label={t('calculator.realtorPercentLabel')}
                    name="compare-realtor-percent"
                    data-testid="compare-realtor-percent"
                  />
                  <span aria-hidden="true">%</span>
                </span>
                {fee.amountsVisible && (
                  <MoneyInput
                    className="fee-amount-wrap"
                    value={shared.realtorAmountText}
                    onChange={(raw, caret) => actions.updateRealtorAmount(raw, caret)}
                    suffix="₪"
                    placeholder={fee.realtorAmountHint ?? undefined}
                    ariaLabel={t('calculator.realtorAmountLabel')}
                    testId="compare-realtor-amount"
                  />
                )}
              </span>
            </label>
            <label className="input-group fee-group">
              {t('calculator.lawyerPercentLabel')}
              <span className={`fee-inputs${fee.amountsVisible ? '' : ' percent-only'}`}>
                <span className="input-wrap percent-wrap">
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={shared.lawyerPercentText}
                    onChange={(event) => actions.updateLawyerPercent(event.target.value)}
                    placeholder={fee.lawyerPercentHint ?? undefined}
                    aria-label={t('calculator.lawyerPercentLabel')}
                    name="compare-lawyer-percent"
                    data-testid="compare-lawyer-percent"
                  />
                  <span aria-hidden="true">%</span>
                </span>
                {fee.amountsVisible && (
                  <MoneyInput
                    className="fee-amount-wrap"
                    value={shared.lawyerAmountText}
                    onChange={(raw, caret) => actions.updateLawyerAmount(raw, caret)}
                    suffix="₪"
                    placeholder={fee.lawyerAmountHint ?? undefined}
                    ariaLabel={t('calculator.lawyerAmountLabel')}
                    testId="compare-lawyer-amount"
                  />
                )}
              </span>
              {fee.lawyerFloorApplied && (
                <small className="fee-floor-note" data-testid="compare-lawyer-floor-note">
                  {t('calculator.lawyerFloorNote', { amount: LAWYER_FLOOR_WITH_VAT })}
                </small>
              )}
            </label>
            <label className="input-group">
              {t('calculator.appraiserFeeLabel')}
              <MoneyInput
                value={shared.appraiserFeeText}
                onChange={(raw, caret) => actions.updateAppraiserFee(raw, caret)}
                suffix="₪"
                ariaLabel={t('calculator.appraiserFeeLabel')}
                testId="compare-appraiser-fee"
              />
            </label>
            <label className="input-group">
              {t('calculator.renovationsLabel')}
              <MoneyInput
                value={shared.renovationAmountText}
                onChange={(raw, caret) => actions.updateRenovationAmount(raw, caret)}
                suffix="₪"
                ariaLabel={t('calculator.renovationsLabel')}
                testId="compare-renovations"
              />
            </label>
            {fee.amountsVisible && (
              <span className="fee-vat-note fee-vat-note-row">{t('calculator.feeVatIncluded')}</span>
            )}
          </div>


        </section>

        {/* Scenario editors: table columns on desktop, the active scenario's
            editor under the switcher on mobile. */}
        <section className="compare-editors" data-testid="compare-editors">
          {isDesktop ? (
            <div className="compare-editors-grid">
              {scenarios.map((scenario, index) => (
                <div key={scenario.id} className="compare-editor-cell">
                  {renderScenarioEditor(index)}
                </div>
              ))}
            </div>
          ) : (
            <>
              <div
                className="compare-switcher"
                role="tablist"
                aria-label={t('compare.scenarioSwitcherAria')}
                data-testid="compare-switcher"
              >
                {scenarios.map((scenario, index) => (
                  <button
                    key={scenario.id}
                    type="button"
                    role="tab"
                    aria-selected={index === clampedMobileIndex}
                    className={index === clampedMobileIndex ? 'active' : undefined}
                    data-testid={`compare-switch-tab-${index + 1}`}
                    onClick={() => setMobileIndex(index)}
                  >
                    {scenario.label.trim() || t('compare.scenarioUntitle', { index: index + 1 })}
                  </button>
                ))}
              </div>
              {renderScenarioEditor(clampedMobileIndex)}
            </>
          )}
          {scenarios.length < MAX_MIXES ? (
            <button
              type="button"
              className="compare-add-scenario"
              data-testid="compare-add-scenario"
              onClick={() => {
                actions.addScenario()
                setMobileIndex(scenarios.length)
              }}
            >
              {t('compare.scenarioAdd')}
            </button>
          ) : (
            <p className="compare-add-scenario-cap" data-testid="compare-add-scenario-cap">
              {t('compare.scenarioCapReached')}
            </p>
          )}
        </section>

        {/* Results: one card per scenario, in the same grid as the editors, so
            the comparison reads across matching cards instead of a table. */}
        {isDesktop ? (
          <section className="compare-results" data-testid="compare-results">
            <div className="compare-results-grid">
              {scenarios.map((_, index) =>
                renderResultCard(index, `compare-result-card-${index + 1}`),
              )}
            </div>
          </section>
        ) : (
          /* Mobile: the active scenario's result card, switched by the tabs
             above (same card markup as desktop). */
          <section className="compare-results compare-results-mobile">
            <div className="compare-results-grid">
              {renderResultCard(clampedMobileIndex, 'compare-card')}
            </div>
          </section>
        )}

        {/* Baseline versus each other priced mix: cumulative cash-flow deltas
            over the shorter term, plus the remaining balance at that horizon.
            Cash-flow-only by design; the note says so explicitly. */}
        {cashFlowComparisons.length > 0 && (
          <section
            className="compare-cashflow"
            data-testid="compare-cashflow"
            aria-label={t('compare.cashFlowHeading')}
          >
            <h2>{t('compare.cashFlowHeading')}</h2>
            <p className="compare-cashflow-lead">
              {t('compare.cashFlowLead', {
                baseline: cashFlowComparisons[0].baselineLabel,
                years: cashFlowComparisons[0].horizonYears,
                months: cashFlowComparisons[0].horizonMonths,
              })}
            </p>
            <div className="compare-cashflow-grid">
              {baselineRows.length > 0 && (
                <article
                  className="compare-cashflow-card compare-cashflow-card-baseline"
                  data-testid="compare-cashflow-baseline"
                >
                  <h3>
                    {t('compare.cashFlowBaselineTitle', {
                      baseline: cashFlowComparisons[0].baselineLabel,
                    })}
                  </h3>
                  <dl className="compare-cashflow-metrics">
                    {baselineRows.map((row) => (
                      <div key={row.key}>
                        <dt>{row.label}</dt>
                        <dd data-testid={`compare-cashflow-baseline-${row.key}`}>
                          {formatCurrency(row.value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </article>
              )}
              {cashFlowComparisons.map((comparison) => {
                const rows: Array<{ key: string; label: string; value: number }> = [
                  {
                    key: 'firstPayment',
                    label: t('compare.cashFlowFirstPayment'),
                    value: comparison.firstPaymentDelta,
                  },
                  {
                    key: 'interest',
                    label: t('compare.cashFlowInterest'),
                    value: comparison.interestDelta,
                  },
                  {
                    key: 'indexation',
                    label: t('compare.cashFlowIndexation'),
                    value: comparison.indexationDelta,
                  },
                  {
                    key: 'fees',
                    label: t('compare.cashFlowFees'),
                    value: comparison.feesDelta,
                  },
                  {
                    key: 'balance',
                    label: t('compare.cashFlowBalance'),
                    value: comparison.balanceDelta,
                  },
                  {
                    key: 'net',
                    label: t('compare.cashFlowNet'),
                    value: comparison.netCashFlowDelta,
                  },
                ]
                const breakEven = comparison.breakEvenMonth !== null
                  ? t('compare.cashFlowBreakEvenMonth', {
                      month: comparison.breakEvenMonth,
                      year: Math.ceil(comparison.breakEvenMonth / 12),
                    })
                  : t('compare.cashFlowBreakEvenNever')
                return (
                  <article
                    key={comparison.candidateLabel}
                    className="compare-cashflow-card"
                    data-testid={`compare-cashflow-${comparison.scenarioIndex + 1}`}
                  >
                    <h3>{comparison.candidateLabel}</h3>
                    <dl className="compare-cashflow-metrics">
                      {rows.map((row) => (
                        <div key={row.key}>
                          <dt>{row.label}</dt>
                          <dd
                            className={deltaTone(row.value)}
                            data-testid={`compare-cashflow-${row.key}-${comparison.scenarioIndex + 1}`}
                          >
                            {formatSignedCurrency(row.value)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {!comparison.breaksEvenImmediately && (
                      <p
                        className="compare-cashflow-break-even"
                        data-testid={`compare-cashflow-break-even-${comparison.scenarioIndex + 1}`}
                      >
                        {breakEven}
                      </p>
                    )}
                  </article>
                )
              })}
            </div>
            <p className="compare-cashflow-note">{t('compare.cashFlowNote')}</p>
          </section>
        )}

        {/* Comparison charts: one per metric, two per row, each drawing every
            priced mix so they can be read against each other (payment as the
            calculator's stacked columns). The rate-reset panel joins the
            gallery directly after the fee curve. Lives below the cards, full
            width. */}
        <section
          className="compare-trends"
          data-testid="compare-trends"
          aria-label={t('compare.chartsHeading')}
        >
          <h2>{t('compare.chartsHeading')}</h2>
          <CompareTrendChart
            series={trendSeries}
            rateScenarios={
              rateGroups.length > 0
                ? { groups: rateGroups, markers: resetYears, step }
                : undefined
            }
          />
        </section>

        <p className="compare-disclaimer">{t('compare.disclaimer')}</p>
      </div>

      <AppModal
        open={unsavedOpen}
        onOpenChange={(openState) => {
          if (!openState) stayOnPage()
        }}
        testId="unsaved-comparison-confirm"
        dir={i18n.dir()}
        contentClassName="max-w-[440px] !shadow-[0_12px_32px_rgba(15,15,15,0.30)]"
      >
        <div className="p-6">
          <h3 className="mb-4 text-[20px] font-bold leading-tight text-ink">
            {t('savedComparisons.unsavedTitle')}
          </h3>
          <p className="text-[15px] leading-relaxed text-ink">
            {t(signedIn ? 'savedComparisons.unsavedBody' : 'savedComparisons.unsavedBodySignedOut')}
          </p>
          <div className="mt-6 modal-actions flex-wrap">
            {signedIn ? (
              <button
                type="button"
                data-testid="unsaved-comparison-save"
                className="rounded-[5px] bg-[var(--calc-teal)] px-5 py-2 text-[15px] font-semibold text-white transition-colors hover:bg-[var(--calc-teal-deep)]"
                onClick={saveFromUnsaved}
              >
                {t('savedComparisons.unsavedSave')}
              </button>
            ) : (
              <button
                type="button"
                data-testid="unsaved-comparison-sign-in"
                className="rounded-[5px] bg-[var(--calc-teal)] px-5 py-2 text-[15px] font-semibold text-white transition-colors hover:bg-[var(--calc-teal-deep)]"
                onClick={signInToSave}
              >
                {t('savedComparisons.signInAndSave')}
              </button>
            )}
            <button
              type="button"
              data-testid="unsaved-comparison-stay"
              className="rounded-[5px] border border-[var(--calc-line)] px-5 py-2 text-[15px] font-medium text-[var(--calc-muted)] transition-colors hover:text-[var(--calc-teal-dark)]"
              onClick={stayOnPage}
            >
              {t('savedComparisons.unsavedStay')}
            </button>
            <button
              type="button"
              data-testid="unsaved-comparison-discard"
              className="rounded-[5px] border border-[var(--calc-line)] px-5 py-2 text-[15px] font-medium text-[var(--calc-muted)] transition-colors hover:text-[var(--calc-teal-dark)]"
              onClick={leaveWithoutSaving}
            >
              {t('savedComparisons.unsavedDiscard')}
            </button>
          </div>
        </div>
      </AppModal>
    </>
  )
}

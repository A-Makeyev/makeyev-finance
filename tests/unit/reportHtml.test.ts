import { describe, expect, it } from 'vitest'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import {
  buildComparisonReport,
  buildSingleMixReport,
  type ComparisonReportSource,
  type SingleMixReportSource,
} from '@/features/reports/reportModel'
import { escapeReportHtml, renderReportHtml } from '@/features/reports/reportHtml'
import { formatDateOnly } from '@/lib/rateValidity'
import { formatCurrency } from '@/lib/format'
import type { SavedMixScenario, SavedTrackInput } from '@/stores/calculatorStore'
import type { ComparisonSnapshot } from '@/stores/comparisonStore'

const NOW = new Date(2026, 0, 22, 12, 0, 0)

const track: SavedTrackInput = {
  type: 'fixed',
  amountText: '100,000',
  yearsText: '10',
  rateText: '5',
  method: 'spitzer',
  resetMonths: 0,
  graceMonths: 0,
  graceMode: 'interestOnly',
}

const scenario: SavedMixScenario = {
  startingAmountText: '100,000',
  propertyValueText: '500,000',
  capitalText: '400,000',
  incomeText: '20,000',
  purpose: 'first',
  realtorPercentText: '',
  lawyerPercentText: '',
  appraiserFeeText: '',
  renovationAmountText: '',
  otherExpenses: [],
  ptiThresholdPercent: 33,
  approvalDateText: '2026-01-01',
}

function single(overrides: Partial<SingleMixReportSource> = {}): SingleMixReportSource {
  return {
    kind: 'single',
    label: 'First home',
    tracks: [track],
    scenario,
    ...overrides,
  }
}

const shared: ComparisonSnapshot['shared'] = {
  propertyValueText: '2,000,000',
  capitalText: '600,000',
  incomeText: '30,000',
  purpose: 'first',
  mortgageSumText: '1,400,000',
  realtorPercentText: '',
  lawyerPercentText: '',
  appraiserFeeText: '',
  renovationAmountText: '',
  otherExpenses: [{ monthlyText: '1,500', oneTimeText: '20,000' }],
  ptiThresholdPercent: 33,
}

const comparisonTrack: ComparisonSnapshot['scenarios'][number]['tracks'][number] = {
  type: 'fixed',
  amountText: '1,400,000',
  yearsText: '25',
  yearsOverridden: false,
  rateText: '4.5',
  resetMonths: 0,
  graceMonths: 0,
  graceMode: 'interestOnly',
  marginText: '',
  method: 'spitzer',
}

function comparison(count: number, labels: string[] = []): ComparisonReportSource {
  return {
    kind: 'comparison',
    label: 'Offers',
    snapshot: {
      version: 1,
      shared,
      scenarios: Array.from({ length: count }, (_, index) => ({
        label: labels[index] ?? `Mix ${index + 1}`,
        termYears: 25,
        activePreset: null,
        approvalDateText: index === 1 ? '2026-01-01' : '',
        tracks: [comparisonTrack],
      })),
    },
  }
}

function fill(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{{${key}}}`, value),
    template,
  )
}

describe('report HTML rendering', () => {
  it('uses RTL Hebrew and LTR English document structure', () => {
    const model = buildSingleMixReport(single(), { now: NOW })
    const heHtml = renderReportHtml(model, 'he')
    const enHtml = renderReportHtml(model, 'en')
    expect(heHtml).toContain('<html lang="he" dir="rtl">')
    expect(enHtml).toContain('<html lang="en" dir="ltr">')
    expect(heHtml).toContain(he.translation.reports.headingMix)
    expect(enHtml).toContain(en.translation.reports.headingMix)
    expect(heHtml).toContain('First home')
    expect(enHtml).toContain('First home')
    expect(heHtml).toContain('נתוני הרכישה')
    expect(enHtml).toContain('Purchase profile')
  })

  it('always includes assumptions and the disclaimer, even with every module off', () => {
    const model = buildSingleMixReport(single(), {
      now: NOW,
      includeYearlySchedule: false,
      includeMonthlySchedule: false,
      includeAdvisorMetrics: false,
    })
    const html = renderReportHtml(model, 'en')
    expect(html).toContain(en.translation.reports.sections.assumptions)
    expect(html).toContain(en.translation.reports.assumptions.disclaimer)
    expect(html).toContain('24 days from issue')
    expect(html).toContain('2%')
    expect(html).toContain('33%')
    // No optional sections are printed.
    expect(html).not.toContain(en.translation.reports.sections.yearlySchedule)
    expect(html).not.toContain(en.translation.reports.sections.monthlySchedule)
    expect(html).not.toContain(en.translation.reports.sections.advisor)
    // Inputs and highlights are core, not optional.
    expect(html).toContain(en.translation.reports.sections.highlights)
    expect(html).toContain(en.translation.reports.sections.tracks)
  })

  it('adds optional schedule and advisor modules only when selected', () => {
    const core = renderReportHtml(buildSingleMixReport(single(), { now: NOW }), 'en')
    expect(core).not.toContain(en.translation.reports.sections.monthlySchedule)
    expect(core).not.toContain(en.translation.reports.sections.advisor)

    const full = renderReportHtml(
      buildSingleMixReport(single(), {
        now: NOW,
        includeYearlySchedule: true,
        includeMonthlySchedule: true,
        includeAdvisorMetrics: true,
      }),
      'en',
    )
    expect(full).toContain(en.translation.reports.sections.yearlySchedule)
    expect(full).toContain(en.translation.reports.sections.monthlySchedule)
    expect(full).toContain(en.translation.reports.sections.advisor)
    expect(full).toContain(en.translation.reports.advisor.weightedRate)
    expect(full).toContain(en.translation.reports.advisor.paymentPer100k)
    expect(full).toContain(en.translation.reports.advisor.assumptionsNote)
    expect(full).toContain('120') // month row count fits and the monthly table is rendered
  })

  it('escapes user-entered labels and never prints raw markup', () => {
    const evil = '<img src=x onerror=alert(1)>'
    const singleHtml = renderReportHtml(
      buildSingleMixReport(single({ label: evil }), { now: NOW }),
      'en',
    )
    expect(singleHtml).not.toContain(evil)
    expect(singleHtml).not.toContain('<img src=x')
    expect(singleHtml).toContain('&lt;img src=x onerror=alert(1)&gt;')

    const compareHtml = renderReportHtml(
      buildComparisonReport(comparison(2, [evil, 'Safe mix']), { now: NOW }),
      'en',
    )
    expect(compareHtml).not.toContain(evil)
    expect(compareHtml).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(compareHtml).toContain('Safe mix')
  })

  it('prints explicit issue and expiry dates plus the actionable warning', () => {
    const html = renderReportHtml(
      buildSingleMixReport(single(), { now: NOW }),
      'he',
    )
    const issue = formatDateOnly('2026-01-01', 'he-IL')
    const expiry = formatDateOnly('2026-01-25', 'he-IL')
    expect(html).toContain(issue)
    expect(html).toContain(expiry)
    expect(html).toContain(he.translation.reports.rateValidity.issueDate)
    expect(html).toContain(he.translation.reports.rateValidity.expiryDate)
    expect(html).toContain(
      fill(he.translation.calculator.warnings.rateExpiring, { date: expiry }),
    )
  })

  it('renders comparison headings for 1-on-1 and multi-mix reports with cash-flow deltas', () => {
    const duel = buildComparisonReport(comparison(2), {
      now: NOW,
      includeAdvisorMetrics: true,
    })
    const duelHtml = renderReportHtml(duel, 'en')
    expect(duelHtml).toContain(en.translation.reports.headingComparisonDuel)
    expect(duelHtml).not.toContain(en.translation.reports.headingComparisonMulti)
    expect(duelHtml).toContain(en.translation.reports.cashFlow.heading.replace('{{baseline}}', 'Mix 1'))
    expect(duelHtml).toContain(en.translation.reports.cashFlow.signNote)
    expect(duelHtml).toContain(en.translation.reports.cashFlow.netCashFlowDelta)

    const multi = buildComparisonReport(comparison(3, ['', 'Second', 'Third']), {
      now: NOW,
      includeAdvisorMetrics: true,
    })
    const multiHtml = renderReportHtml(multi, 'he')
    expect(multiHtml).toContain(he.translation.reports.headingComparisonMulti)
    expect(multiHtml).toContain('תמהיל 1') // localized fallback for the blank label
    expect(multiHtml).toContain(he.translation.reports.cashFlow.signNote)
    expect(multiHtml).toContain(
      fill(he.translation.calculator.warnings.rateExpiring, {
        date: formatDateOnly('2026-01-25', 'he-IL'),
      }),
    )
  })

  it('shows explicit zero inputs as entered values rather than blank', () => {
    const zeros: SavedMixScenario = {
      ...scenario,
      propertyValueText: '0',
      capitalText: '0',
      incomeText: '0',
      realtorPercentText: '0',
      lawyerPercentText: '0',
      appraiserFeeText: '0',
      renovationAmountText: '0',
      otherExpenses: [{ label: 'Cleaning', amountText: '0', oneTimeAmountText: '0' }],
    }
    const model = buildSingleMixReport(single({ scenario: zeros }), { now: NOW })
    expect(model.inputs.entered).toEqual({
      propertyValue: true,
      capital: true,
      income: true,
      loanAmount: true,
      realtorPercent: true,
      lawyerPercent: true,
      appraiserFee: true,
      renovations: true,
      otherMonthly: true,
      oneTimeExpenses: true,
    })
    const html = renderReportHtml(model, 'en')
    expect(html).not.toContain(en.translation.reports.inputs.notEntered)
    expect(html).toContain(formatCurrency(0))
    expect(html).toContain('0%')
  })

  it('substitutes dollar-sign sequences in labels literally', () => {
    const label = '$& $$ Deal'
    const report = buildComparisonReport(comparison(2, [label, 'Second']), {
      now: NOW,
      includeAdvisorMetrics: true,
    })
    const html = renderReportHtml(report, 'en')
    expect(html).toContain(
      escapeReportHtml(
        en.translation.reports.cashFlow.heading.replace('{{baseline}}', () => label),
      ),
    )
    expect(html).not.toContain('{{baseline}}')
  })

  it('never renders NaN or Infinity for empty or error scenarios', () => {
    const model = buildSingleMixReport(
      {
        kind: 'single',
        label: '',
        tracks: [],
        scenario: { ...scenario, propertyValueText: '', capitalText: '', incomeText: '' },
      },
      { now: NOW, includeAdvisorMetrics: true, includeMonthlySchedule: true },
    )
    for (const locale of ['he', 'en'] as const) {
      const html = renderReportHtml(model, locale)
      expect(html).not.toContain('NaN')
      expect(html).not.toContain('Infinity')
      expect(html).toContain(locale === 'en' ? 'Untitled mix' : 'תמהיל ללא שם')
      expect(html).toContain(locale === 'en' ? 'No amounts were entered' : 'לא הוזנו סכומים')
      // Fallback label keys resolve to copy, not raw dotted keys.
      expect(html).not.toContain('reports.')
    }
  })
})

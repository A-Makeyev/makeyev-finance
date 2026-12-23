import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import {
  formatCurrency,
  formatRatePercent,
  formatRatio,
  formatSignedCurrency,
} from '@/lib/format'
import { formatDateOnly } from '@/lib/rateValidity'
import type {
  ReportAdvisorMetrics,
  ReportCashFlowRow,
  ReportInputsSummary,
  ReportLocale,
  ReportModel,
  ReportScenario,
} from './reportModel'

/**
 * Renders a report model into one standalone, printable HTML document.
 *
 * The document is complete on its own (inline styles, no network requests), so
 * it can be downloaded or opened in a new tab and printed to PDF. Labels come
 * from the normal translation files in both enabled languages; every dynamic
 * value, including user-entered labels, is escaped before interpolation.
 * Direction follows the locale (`rtl` for Hebrew, `ltr` for English) and the
 * layout uses logical properties so the same markup mirrors cleanly.
 */

type Translation = typeof he.translation

function dictionary(locale: ReportLocale): Translation {
  return locale === 'en' ? en.translation : he.translation
}

function lookup(source: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((value, part) => {
    if (value && typeof value === 'object' && part in (value as Record<string, unknown>)) {
      return (value as Record<string, unknown>)[part]
    }
    return undefined
  }, source)
}

function interpolate(template: string, params: Record<string, string | number> = {}): string {
  return Object.entries(params).reduce(
    // A replacer function keeps `$&`, `$'` etc. in values literal.
    (result, [key, value]) => result.replaceAll(`{{${key}}}`, () => String(value)),
    template,
  )
}

/** Looks a translation key up directly in the selected locale. */
function tr(
  locale: ReportLocale,
  key: string,
  params?: Record<string, string | number>,
): string {
  const value = lookup(dictionary(locale), key)
  return typeof value === 'string' ? interpolate(value, params) : key
}

/** Escapes a value for HTML text and attribute contexts. */
export function escapeReportHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function intlLocale(locale: ReportLocale): string {
  return locale === 'en' ? 'en-US' : 'he-IL'
}

function dateText(value: string, locale: ReportLocale): string {
  return formatDateOnly(value, intlLocale(locale))
}

function percentText(value: number): string {
  return `${formatRatePercent(value)}%`
}

function scenarioLabel(scenario: ReportScenario, locale: ReportLocale): string {
  return scenario.label || tr(locale, 'reports.scenario.fallback', { index: scenario.index })
}

function labelForRow(row: ReportCashFlowRow, scenarios: ReportScenario[], locale: ReportLocale): string {
  const candidate = scenarios.find((scenario) => scenario.index === row.candidateIndex)
  return candidate ? scenarioLabel(candidate, locale) : row.candidateLabel || `#${row.candidateIndex}`
}

function baselineLabelForRow(
  row: ReportCashFlowRow,
  scenarios: ReportScenario[],
  locale: ReportLocale,
): string {
  const baseline = scenarios.find((scenario) => scenario.index === row.baselineIndex)
  return baseline ? scenarioLabel(baseline, locale) : row.baselineLabel || `#${row.baselineIndex}`
}

function moneyOrNotEntered(value: number, entered: boolean, locale: ReportLocale): string {
  return entered ? formatCurrency(value) : tr(locale, 'reports.inputs.notEntered')
}

function moneyOrNotAvailable(value: number | null, locale: ReportLocale): string {
  return value === null ? tr(locale, 'reports.inputs.notAvailable') : formatCurrency(value)
}

function percentOrNotEntered(value: number, entered: boolean, locale: ReportLocale): string {
  return entered ? percentText(value) : tr(locale, 'reports.inputs.notEntered')
}

function section(heading: string, body: string, extraClass = ''): string {
  return `<section class="report-section ${extraClass}">
  <h2>${escapeReportHtml(heading)}</h2>
  ${body}
</section>`
}

function definitionGrid(rows: Array<[string, string]>): string {
  if (rows.length === 0) return ''
  return `<dl class="definition-grid">${rows
    .map(
      ([label, value]) =>
        `<div><dt>${escapeReportHtml(label)}</dt><dd>${escapeReportHtml(value)}</dd></div>`,
    )
    .join('')}</dl>`
}

function scenarioErrorText(scenario: ReportScenario, locale: ReportLocale): string | null {
  if (scenario.result.error === 'positive') return tr(locale, 'reports.scenario.errorPositive')
  if (scenario.result.error === 'variableCap') return tr(locale, 'reports.scenario.errorVariableCap')
  if (scenario.result.isEmpty) return tr(locale, 'reports.scenario.errorEmpty')
  return null
}

function renderHighlights(scenario: ReportScenario, locale: ReportLocale): string {
  const { result } = scenario
  const rows: Array<[string, string]> = [
    [tr(locale, 'reports.highlights.firstPayment'), formatCurrency(result.totals.firstPayment)],
    [
      tr(locale, 'reports.highlights.avgMonthlyPayment'),
      formatCurrency(result.avgMonthlyPayment),
    ],
    [
      tr(locale, 'reports.highlights.highestPayment'),
      formatCurrency(result.totals.highestPayment),
    ],
    [tr(locale, 'reports.highlights.totalPaid'), formatCurrency(result.totals.totalPaid)],
    [tr(locale, 'reports.highlights.totalInterest'), formatCurrency(result.totals.totalInterest)],
    [
      tr(locale, 'reports.highlights.totalIndexation'),
      formatCurrency(result.totals.totalIndexation),
    ],
    [tr(locale, 'reports.highlights.loanAmount'), formatCurrency(result.loanAmount)],
    [tr(locale, 'reports.highlights.overpayPercent'), percentText(result.overpayPercent)],
    [tr(locale, 'reports.highlights.variableShare'), percentText(result.variableSharePercent)],
    [
      tr(locale, 'reports.highlights.termYears'),
      tr(locale, 'reports.highlights.termYearsValue', { years: result.maxTermYears }),
    ],
  ]
  return definitionGrid(rows)
}

function renderRateValidity(scenario: ReportScenario, locale: ReportLocale): string {
  const validity = scenario.rateValidity
  if (!validity) return ''
  const expiry = dateText(validity.expiryDate, locale)
  const statusText = tr(locale, `calculator.rateValidity.${validity.status}`, { date: expiry })
  let warning = ''
  if (validity.status !== 'valid') {
    warning = `<p class="warning">${escapeReportHtml(
      tr(
        locale,
        validity.status === 'expired'
          ? 'calculator.warnings.rateExpired'
          : 'calculator.warnings.rateExpiring',
        { date: expiry },
      ),
    )}</p>`
  }
  const days =
    validity.status === 'expired'
      ? tr(locale, 'reports.rateValidity.overdueValue', { days: Math.abs(validity.daysRemaining) })
      : tr(locale, 'reports.rateValidity.daysValue', { days: validity.daysRemaining })
  const rows: Array<[string, string]> = [
    [tr(locale, 'reports.rateValidity.issueDate'), dateText(validity.issueDate, locale)],
    [tr(locale, 'reports.rateValidity.expiryDate'), expiry],
    [tr(locale, 'reports.rateValidity.statusLabel'), statusText],
    [tr(locale, 'reports.rateValidity.daysRemaining'), days],
  ]
  return `${definitionGrid(rows)}${warning}`
}

function renderInputs(inputs: ReportInputsSummary, locale: ReportLocale, shared: boolean): string {
  const entered = inputs.entered
  const rows: Array<[string, string]> = [
    [tr(locale, 'reports.inputs.purpose'), tr(locale, `reports.purposes.${inputs.purpose}`)],
    [
      tr(locale, 'reports.inputs.propertyValue'),
      moneyOrNotEntered(inputs.propertyValue, entered.propertyValue, locale),
    ],
    [
      tr(locale, 'reports.inputs.capital'),
      moneyOrNotEntered(inputs.capital, entered.capital, locale),
    ],
    [
      tr(locale, 'reports.inputs.income'),
      moneyOrNotEntered(inputs.income, entered.income, locale),
    ],
    ...(shared
      ? ([
          [
            tr(locale, 'reports.inputs.loanAmount'),
            moneyOrNotEntered(inputs.loanAmount, entered.loanAmount, locale),
          ],
        ] as Array<[string, string]>)
      : []),
    [
      tr(locale, 'reports.inputs.realtorPercent'),
      percentOrNotEntered(inputs.realtorPercent, entered.realtorPercent, locale),
    ],
    [
      tr(locale, 'reports.inputs.lawyerPercent'),
      percentOrNotEntered(inputs.lawyerPercent, entered.lawyerPercent, locale),
    ],
    [
      tr(locale, 'reports.inputs.appraiserFee'),
      moneyOrNotEntered(inputs.appraiserFee, entered.appraiserFee, locale),
    ],
    [
      tr(locale, 'reports.inputs.renovations'),
      moneyOrNotEntered(inputs.renovations, entered.renovations, locale),
    ],
    [
      tr(locale, 'reports.inputs.otherMonthly'),
      moneyOrNotEntered(inputs.otherMonthly, entered.otherMonthly, locale),
    ],
    [
      tr(locale, 'reports.inputs.oneTimeExpenses'),
      moneyOrNotEntered(inputs.oneTimeExpenses, entered.oneTimeExpenses, locale),
    ],
    [tr(locale, 'reports.inputs.ptiThreshold'), percentText(inputs.ptiThresholdPercent)],
  ]
  if (!shared) {
    rows.push(
      [
        tr(locale, 'reports.inputs.suggestedCapital'),
        moneyOrNotAvailable(inputs.suggestedCapital, locale),
      ],
      [
        tr(locale, 'reports.inputs.closingCosts'),
        moneyOrNotAvailable(inputs.closingCostsTotal, locale),
      ],
      [
        tr(locale, 'reports.inputs.transactionCosts'),
        moneyOrNotAvailable(inputs.transactionCostsTotal, locale),
      ],
      [
        tr(locale, 'reports.inputs.upfrontTotal'),
        moneyOrNotAvailable(inputs.upfrontTotal, locale),
      ],
    )
  }
  return definitionGrid(rows)
}

function renderAssumptions(model: ReportModel, locale: ReportLocale): string {
  const a = model.assumptions
  const items = [
    tr(locale, 'reports.assumptions.inflation', { percent: formatRatePercent(a.inflationPercent) }),
    tr(locale, 'reports.assumptions.interest'),
    tr(locale, 'reports.assumptions.fees'),
    tr(locale, 'reports.assumptions.pti', { percent: formatRatePercent(a.ptiThresholdPercent) }),
    tr(locale, 'reports.assumptions.dti', { percent: formatRatePercent(a.dtiThresholdPercent) }),
    tr(locale, 'reports.assumptions.rateValidity', {
      days: a.rateValidityDays,
      url: a.rateValiditySourceUrl,
    }),
    tr(locale, 'reports.assumptions.recomputed'),
    tr(locale, 'reports.assumptions.disclaimer'),
  ]
  const linked = items.map((item) =>
    escapeReportHtml(item).replace(
      escapeReportHtml(a.rateValiditySourceUrl),
      `<a href="${escapeReportHtml(a.rateValiditySourceUrl)}">${escapeReportHtml(a.rateValiditySourceUrl)}</a>`,
    ),
  )
  return `<ul class="assumptions">${linked.map((item) => `<li>${item}</li>`).join('')}</ul>`
}

function renderTracks(scenario: ReportScenario, locale: ReportLocale): string {
  if (scenario.tracks.length === 0) return ''
  const rows = scenario.tracks
    .map((track) => {
      const reset =
        track.resetMonths > 0
          ? tr(locale, 'reports.trackTable.resetEvery', { months: track.resetMonths })
          : tr(locale, 'reports.trackTable.resetNone')
      const grace =
        track.graceMonths > 0
          ? tr(locale, 'reports.trackTable.graceValue', {
              months: track.graceMonths,
              mode: tr(
                locale,
                track.graceMode === 'fullDeferral'
                  ? 'calculator.track.graceModeFullDeferral'
                  : 'calculator.track.graceModeInterestOnly',
              ),
            })
          : tr(locale, 'reports.trackTable.graceNone')
      const method = tr(
        locale,
        track.method === 'equalPrincipal'
          ? 'calculator.track.methodEqualPrincipal'
          : 'calculator.track.methodSpitzer',
      )
      const margin =
        track.marginPercent !== null
          ? ` <small>(${escapeReportHtml(
              tr(locale, 'reports.trackTable.margin', {
                percent: formatRatePercent(track.marginPercent),
              }),
            )})</small>`
          : ''
      return `<tr>
  <th scope="row">${escapeReportHtml(tr(locale, `calculator.trackTypes.${track.type}`))}</th>
  <td>${escapeReportHtml(formatCurrency(track.amount))}</td>
  <td>${escapeReportHtml(percentText(track.annualRatePercent))}${margin}</td>
  <td>${track.years}</td>
  <td>${escapeReportHtml(method)}</td>
  <td>${escapeReportHtml(reset)}</td>
  <td>${escapeReportHtml(grace)}</td>
  <td>${escapeReportHtml(formatCurrency(track.firstPayment))}</td>
  <td>${escapeReportHtml(formatCurrency(track.totalInterest))}</td>
  <td>${escapeReportHtml(formatCurrency(track.totalPaid))}</td>
</tr>`
    })
    .join('')
  return `<div class="table-wrap"><table>
  <thead><tr>
    <th scope="col">${escapeReportHtml(tr(locale, 'reports.trackTable.track'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'reports.trackTable.amount'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'reports.trackTable.rate'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'reports.trackTable.years'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'reports.trackTable.method'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'reports.trackTable.reset'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'reports.trackTable.grace'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'reports.trackTable.firstPayment'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'reports.trackTable.totalInterest'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'reports.trackTable.totalPaid'))}</th>
  </tr></thead>
  <tbody>${rows}</tbody>
</table></div>`
}

function renderAdvisorMetrics(metrics: ReportAdvisorMetrics, locale: ReportLocale): string {
  const rows: Array<[string, string]> = [
    [tr(locale, 'reports.advisor.weightedRate'), percentText(metrics.weightedAvgInterestRate)],
    [tr(locale, 'reports.advisor.overpay'), percentText(metrics.overpayPercent)],
    [tr(locale, 'reports.advisor.payback'), formatRatio(metrics.avgPaybackRatio)],
    [tr(locale, 'reports.advisor.variableShare'), percentText(metrics.variableSharePercent)],
    [
      `${tr(locale, 'reports.advisor.peakPayment')} (${tr(locale, 'reports.advisor.peakPaymentCaption', {
        year: metrics.peakPaymentYear,
      })})`,
      formatCurrency(metrics.peakMonthlyPayment),
    ],
    [
      tr(locale, 'reports.advisor.balanceAfter5Years'),
      formatCurrency(metrics.balanceAfter5Years),
    ],
    [tr(locale, 'reports.advisor.paymentPer100k'), formatCurrency(metrics.paymentPer100k)],
    [
      tr(locale, 'reports.advisor.recommendedIncome'),
      metrics.recommendedIncome === null
        ? tr(locale, 'reports.inputs.notAvailable')
        : formatCurrency(metrics.recommendedIncome),
    ],
    [tr(locale, 'reports.advisor.totalInterest'), formatCurrency(metrics.totalInterest)],
    [tr(locale, 'reports.advisor.totalIndexation'), formatCurrency(metrics.totalIndexation)],
  ]
  return `${definitionGrid(rows)}<p class="note">${escapeReportHtml(
    tr(locale, 'reports.advisor.assumptionsNote'),
  )}</p>`
}

function renderCashFlow(rows: ReportCashFlowRow[], scenarios: ReportScenario[], locale: ReportLocale): string {
  if (rows.length === 0) return ''
  return rows
    .map((row) => {
      const baseline = baselineLabelForRow(row, scenarios, locale)
      const candidate = labelForRow(row, scenarios, locale)
      const breakEven = row.breaksEvenImmediately
        ? tr(locale, 'reports.cashFlow.breakEvenImmediate')
        : row.breakEvenMonth === null
          ? tr(locale, 'reports.cashFlow.breakEvenNone')
          : tr(locale, 'reports.cashFlow.breakEvenMonth', { month: row.breakEvenMonth })
      const grid = definitionGrid([
        [tr(locale, 'reports.cashFlow.firstPaymentDelta'), formatSignedCurrency(row.firstPaymentDelta)],
        [tr(locale, 'reports.cashFlow.interestDelta'), formatSignedCurrency(row.interestDelta)],
        [tr(locale, 'reports.cashFlow.indexationDelta'), formatSignedCurrency(row.indexationDelta)],
        [tr(locale, 'reports.cashFlow.feesDelta'), formatSignedCurrency(row.feesDelta)],
        [tr(locale, 'reports.cashFlow.balanceDelta'), formatSignedCurrency(row.balanceDelta)],
        [tr(locale, 'reports.cashFlow.netCashFlowDelta'), formatSignedCurrency(row.netCashFlowDelta)],
        [tr(locale, 'reports.cashFlow.breakEven'), breakEven],
      ])
      return `<div class="sub-block">
  <h3>${escapeReportHtml(tr(locale, 'reports.cashFlow.heading', { baseline }))}</h3>
  <p class="note">${escapeReportHtml(candidate)} · ${escapeReportHtml(
    tr(locale, 'reports.cashFlow.horizon', { years: row.horizonYears }),
  )}</p>
  ${grid}
</div>`
    })
    .join('')
}

function renderYearlySchedule(scenario: ReportScenario, locale: ReportLocale): string {
  if (scenario.schedule.length === 0) return ''
  const rows = scenario.schedule
    .map(
      (row) => `<tr>
  <th scope="row">${row.year}</th>
  <td>${escapeReportHtml(formatCurrency(row.paid))}</td>
  <td>${escapeReportHtml(formatCurrency(row.principal))}</td>
  <td>${escapeReportHtml(formatCurrency(row.indexation))}</td>
  <td>${escapeReportHtml(formatCurrency(row.interest))}</td>
  <td>${escapeReportHtml(formatCurrency(row.closing))}</td>
</tr>`,
    )
    .join('')
  return `<div class="table-wrap"><table>
  <thead><tr>
    <th scope="col">${escapeReportHtml(tr(locale, 'calculator.schedule.yearHeader'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'calculator.schedule.annualPaymentHeader'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'calculator.schedule.principalHeader'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'calculator.schedule.indexationHeader'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'calculator.schedule.interestHeader'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'calculator.schedule.balanceHeader'))}</th>
  </tr></thead>
  <tbody>${rows}</tbody>
</table></div>`
}

function renderMonthlySchedule(scenario: ReportScenario, locale: ReportLocale): string {
  if (scenario.monthlySchedule.length === 0) return ''
  const rows = scenario.monthlySchedule
    .map(
      (row) => `<tr>
  <th scope="row">${row.year} · ${row.month}</th>
  <td>${escapeReportHtml(formatCurrency(row.paid))}</td>
  <td>${escapeReportHtml(formatCurrency(row.principal))}</td>
  <td>${escapeReportHtml(formatCurrency(row.indexation))}</td>
  <td>${escapeReportHtml(formatCurrency(row.interest))}</td>
  <td>${escapeReportHtml(formatCurrency(row.closing))}</td>
</tr>`,
    )
    .join('')
  return `<div class="table-wrap"><table>
  <thead><tr>
    <th scope="col">${escapeReportHtml(tr(locale, 'calculator.schedule.monthHeader'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'calculator.schedule.monthPaymentHeader'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'calculator.schedule.principalHeader'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'calculator.schedule.indexationHeader'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'calculator.schedule.interestHeader'))}</th>
    <th scope="col">${escapeReportHtml(tr(locale, 'calculator.schedule.balanceHeader'))}</th>
  </tr></thead>
  <tbody>${rows}</tbody>
</table></div>`
}

interface ScenarioBodyOptions {
  showHeading: boolean
  includeValidity: boolean
  includeYearly: boolean
  includeMonthly: boolean
  advisor: boolean
}

function renderScenarioBody(scenario: ReportScenario, locale: ReportLocale, options: ScenarioBodyOptions): string {
  const error = scenarioErrorText(scenario, locale)
  const name = scenarioLabel(scenario, locale)
  const heading = options.showHeading ? `<h3>${escapeReportHtml(name)}</h3>` : ''
  if (error) {
    return `${heading}<p class="warning">${escapeReportHtml(error)}</p>`
  }
  const parts: string[] = [heading, renderHighlights(scenario, locale)]
  if (options.includeValidity) {
    const validity = renderRateValidity(scenario, locale)
    if (validity) {
      parts.push(validity)
    }
  }
  const tracks = renderTracks(scenario, locale)
  if (tracks) {
    parts.push(`<h4>${escapeReportHtml(tr(locale, 'reports.sections.tracks'))}</h4>${tracks}`)
  }
  if (options.advisor) {
    parts.push(
      `<h4>${escapeReportHtml(tr(locale, 'reports.sections.advisor'))}</h4>${renderAdvisorMetrics(
        scenario.advisorMetrics,
        locale,
      )}`,
    )
  }
  if (options.includeYearly) {
    const yearly = renderYearlySchedule(scenario, locale)
    if (yearly) {
      parts.push(
        `<h4>${escapeReportHtml(tr(locale, 'reports.sections.yearlySchedule'))}</h4>${yearly}`,
      )
    }
  }
  if (options.includeMonthly) {
    const monthly = renderMonthlySchedule(scenario, locale)
    if (monthly) {
      parts.push(
        `<h4>${escapeReportHtml(tr(locale, 'reports.sections.monthlySchedule'))}</h4>${monthly}`,
      )
    }
  }
  return parts.join('')
}

const STYLES = `
* { box-sizing: border-box; }
html { background: #f4f6f9; }
body { margin: 0; color: #17212b; font-family: Arial, "Helvetica Neue", sans-serif; line-height: 1.5; background: #f4f6f9; }
.page { max-width: 980px; margin: 0 auto; padding: 24px; background: #ffffff; }
.report-header { border-bottom: 3px solid #1f6f78; padding-bottom: 14px; margin-bottom: 18px; }
.report-brand { font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #1f6f78; margin: 0 0 4px; }
.report-header h1 { font-size: 26px; margin: 0 0 4px; }
.report-subtitle { margin: 0; font-weight: 700; font-size: 17px; }
.report-meta { margin: 4px 0 0; color: #5b6774; font-size: 13px; }
.print-button { margin-top: 12px; padding: 8px 14px; border: 1px solid #1f6f78; background: #1f6f78; color: #ffffff; font: inherit; font-weight: 700; border-radius: 4px; cursor: pointer; }
.report-section { margin-block: 22px; }
.report-section > h2 { font-size: 19px; margin: 0 0 10px; padding-bottom: 5px; border-bottom: 1px solid #d7dde3; }
h3 { font-size: 17px; margin: 16px 0 8px; }
h4 { font-size: 15px; margin: 14px 0 6px; }
.definition-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; margin: 0; }
.definition-grid > div { border: 1px solid #d7dde3; border-radius: 4px; padding: 8px 10px; background: #fbfcfd; }
.definition-grid dt { font-size: 12px; color: #5b6774; margin: 0 0 2px; }
.definition-grid dd { margin: 0; font-size: 14px; font-weight: 700; }
.table-wrap { overflow-x: auto; margin-block: 8px; }
table { width: 100%; border-collapse: collapse; font-size: 12px; }
th, td { border: 1px solid #cfd6dd; padding: 5px 6px; text-align: start; vertical-align: top; }
thead th { background: #eef3f6; font-weight: 700; }
tbody th { font-weight: 600; }
tr { break-inside: avoid; }
thead { display: table-header-group; }
.warning { margin: 8px 0 0; padding: 8px 10px; border-inline-start: 4px solid #b42318; background: #fef3f2; color: #7a271a; font-weight: 600; }
.note { margin: 6px 0 0; font-size: 12px; color: #5b6774; }
.assumptions { margin: 0; padding-inline-start: 20px; font-size: 13px; }
.assumptions li { margin-block: 4px; }
.assumptions a { color: #1f6f78; word-break: break-all; }
.sub-block { margin-block: 12px; }
.footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #d7dde3; font-size: 11px; color: #5b6774; }
@media print {
  html, body { background: #ffffff; }
  .page { max-width: none; padding: 0; }
  .no-print { display: none !important; }
  .table-wrap { overflow: visible; }
  @page { margin: 14mm; }
}
`

/**
 * Renders the standalone HTML document for a report model in one locale.
 */
export function renderReportHtml(model: ReportModel, locale: ReportLocale): string {
  const dir = locale === 'en' ? 'ltr' : 'rtl'
  const headingKey =
    model.kind === 'single'
      ? 'reports.headingMix'
      : model.mode === 'duel'
        ? 'reports.headingComparisonDuel'
        : 'reports.headingComparisonMulti'
  const heading = tr(locale, headingKey)
  const displayLabel =
    model.label ||
    tr(locale, model.kind === 'single' ? 'reports.untitledMix' : 'reports.untitledComparison')
  const generated = dateText(model.generatedDate, locale)
  const options = model.options
  const assumptions = renderAssumptions(model, locale)
  const inputs = renderInputs(model.inputs, locale, model.kind === 'comparison')

  const sections: string[] = []

  if (model.kind === 'single') {
    sections.push(
      section(
        tr(locale, 'reports.inputs.heading'),
        inputs,
      ),
      section(
        tr(locale, 'reports.sections.highlights'),
        renderScenarioBody(model.scenario, locale, {
          showHeading: false,
          includeValidity: false,
          includeYearly: options.includeYearlySchedule,
          includeMonthly: options.includeMonthlySchedule,
          advisor: options.includeAdvisorMetrics,
        }),
      ),
    )
  } else {
    sections.push(
      section(tr(locale, 'reports.inputs.sharedHeading'), inputs),
      section(
        tr(locale, 'reports.sections.highlights'),
        model.scenarios
          .map((scenario) =>
            renderScenarioBody(scenario, locale, {
              showHeading: true,
              includeValidity: true,
              includeYearly: options.includeYearlySchedule,
              includeMonthly: options.includeMonthlySchedule,
              advisor: options.includeAdvisorMetrics,
            }),
          )
          .join(''),
      ),
    )
    if (options.includeAdvisorMetrics) {
      const cashFlow = renderCashFlow(model.cashFlow, model.scenarios, locale)
      if (cashFlow) {
        sections.push(
          section(
            tr(locale, 'reports.sections.cashFlow'),
            `${cashFlow}<p class="note">${escapeReportHtml(
              tr(locale, 'reports.cashFlow.signNote'),
            )}</p>`,
          ),
        )
      }
    }
  }

  // Rate validity for a single mix gets its own section heading.
  if (model.kind === 'single') {
    const validity = renderRateValidity(model.scenario, locale)
    if (validity) sections.push(section(tr(locale, 'reports.sections.rateValidity'), validity))
  }

  sections.push(section(tr(locale, 'reports.sections.assumptions'), assumptions))

  return `<!DOCTYPE html>
<html lang="${locale}" dir="${dir}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeReportHtml(heading)} - ${escapeReportHtml(displayLabel)}</title>
<style>${STYLES}</style>
</head>
<body>
<main class="page">
<header class="report-header">
  <p class="report-brand">Makeyev Finance</p>
  <h1>${escapeReportHtml(heading)}</h1>
  <p class="report-subtitle">${escapeReportHtml(displayLabel)}</p>
  <p class="report-meta">${escapeReportHtml(
    tr(locale, 'reports.generatedOn', { date: generated }),
  )}</p>
  <button type="button" class="print-button no-print" onclick="window.print()">${escapeReportHtml(
    tr(locale, 'reports.print'),
  )}</button>
</header>
${sections.join('\n')}
<footer class="footer">${escapeReportHtml(tr(locale, 'reports.assumptions.disclaimer'))}</footer>
</main>
</body>
</html>`
}

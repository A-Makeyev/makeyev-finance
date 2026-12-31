import type { Page } from '@playwright/test'
import { test, expect } from '../../fixtures'
import type { CalculatorPage } from '../../pages/CalculatorPage'
import { ComparePage } from '../../pages/ComparePage'
import { ils } from '../../support/ils'
import { installExternalMocks } from '../../support/mocks'

/** Opens /compare with a deterministic unavailable BOI prime (4.75 fallback). */
async function gotoCompare(page: Page): Promise<void> {
  await installExternalMocks(page, { boiKeyRate: null })
  await page.goto('/compare')
}

/**
 * Comparison feature e2e: the /compare page shows N scenarios side by side
 * against shared buyer inputs, with best-in-row highlighting and regulatory
 * status. Every figure is cross-checked against the main calculator's
 * displayed values (same pure functions, so the numbers must agree).
 */

test.describe('mortgage comparison - /compare', () => {
  /** Navigate via the calculator CTA so the comparison is seeded from it. */
  async function gotoSeeded(calc: CalculatorPage): Promise<void> {
    await calc.goto()
    await calc.page.getByTestId('open-comparison').click()
    await expect(calc.page.getByTestId('compare-shell')).toBeVisible()
  }

  test('seeds from the calculator: same mix priced by the comparison rows', async ({
    calc,
    page,
  }) => {
    // The calculator's ₪1,000,000 recommended mix at 15y settles at an ₪8,323
    // average payment - the live BOI key rate the mocks return (4.5) + the 1.5
    // margin = 6.0 prime - and ₪8,323 only holds at 6.0 with the mocked CPI, so
    // waiting on it also waits for the prime to land BEFORE the comparison is
    // seeded. The comparison then prices that same mix with its own (fallback)
    // inflation: the average payment (golden: total 1,451,762.66 / 180 =
    // 8,065.35) and the recommended net income at the 33% ceiling
    // (ceil(8065.35/0.33/500)·500 = 24,500). This is deliberately NOT the 7,801
    // the DIRECT-visit test below asserts: that visit never fetches BOI and so
    // keeps the 4.75 fallback prime, while this one carries the calculator's
    // live 6.0 rate over.
    await calc.goto()
    await expect(calc.avgMonthlyPayment).toHaveText(ils(8_323))
    await calc.page.getByTestId('open-comparison').click()
    await expect(calc.page.getByTestId('compare-shell')).toBeVisible()
    await expect(page.getByTestId('compare-metric-avgPayment-1')).toContainText(ils(8_065))
    await expect(page.getByTestId('compare-metric-recommendedIncome-1')).toContainText(ils(24_500))
  })

  test('default (direct) visit opens scenario 1 with the calculator default mix', async ({
    page,
  }) => {
    await gotoCompare(page)
    await expect(page.getByTestId('compare-shell')).toBeVisible()
    // Desktop renders one result card per scenario.
    await expect(page.getByTestId('compare-result-card-1')).toBeVisible()
    await expect(page.getByTestId('compare-result-card-2')).toBeVisible()
    // Scenario 1 (תמהיל 1) opens with the calculator's own ₪1,000,000
    // תמהיל מומלץ: 400k prime @ 4.75 + 340k fixed @ 4.5 + 260k indexed @ 3.0
    // (the deterministic unavailable-prime route keeps the 4.75 fallback).
    await expect(page.getByTestId('compare-track-amount-1-1')).toHaveValue('400,000')
    await expect(page.getByTestId('compare-track-rate-1-1')).toHaveValue('4.75')
    // Scenario 2 stays blank: the alternative mix is the user's to define.
    await expect(page.getByTestId('compare-track-amount-2-1')).toHaveValue('')
    await expect(page.getByTestId('compare-track-rate-2-1')).toHaveValue('4.5')
    // One priced card has nothing to beat yet: no best highlighting.
    await expect(page.getByTestId('compare-metric-avgPayment-1')).not.toHaveClass(/best/)
    await expect(page.getByTestId('compare-metric-avgPayment-2')).not.toHaveClass(/best/)
    // Scenario 1's mix averages ₪7,801.25/month (hand-checked golden:
    // total 1,404,225 / 180 months); the blank card reads as "no figures
    // yet", not as a ₪0 mortgage.
    await expect(page.getByTestId('compare-metric-avgPayment-1').locator('dd')).toHaveText(
      ils(7_801),
    )
    await expect(page.getByTestId('compare-metric-avgPayment-2').locator('dd')).toHaveText('-')
    // The recommended net income metric: 33% ceiling on the average payment
    // (ceil(7801.25/0.33/500)·500 = 24,000); dash for the blank scenario.
    await expect(page.getByTestId('compare-metric-recommendedIncome-1').locator('dd')).toHaveText(
      ils(24_000),
    )
    await expect(page.getByTestId('compare-metric-recommendedIncome-2').locator('dd')).toHaveText(
      '-',
    )
    await expect(page.getByTestId('compare-result-card-2')).toContainText('הזינו מסלולים')
    // A term now exists, so the payments metric names it instead of the generic.
    await expect(page.getByTestId('compare-metric-totalPayment-1').locator('dt')).toHaveText(
      'סך התשלומים ל-15 שנים',
    )
  })

  test('tweaking one scenario highlights the best value per row', async ({ calc, page }) => {
    await gotoSeeded(calc)
    // Scenario 2 opens blank, so give it something to compare against by
    // duplicating the mix the calculator seeded into scenario 1 (the copy
    // lands in the middle: [mix, copy, blank]).
    await page.getByTestId('compare-duplicate-1').click()
    await expect(page.getByTestId('compare-scenario-editor-3')).toBeVisible()
    // Scenario 1: stretch the scenario term to 20 years - the same loan over
    // 240 months instead of 180, so a lower average payment (6,784.52 vs
    // 8,065.35, seeded at the mocked prime 6.0) and a higher total interest
    // (563,258 vs 405,916). The scenario term slider drives every track.
    await page.getByTestId('compare-term-1').fill('20')

    // The longer term must win the average-payment metric (scenario 1's card)
    // while losing the total-interest metric (scenario 2's card wins).
    await expect(page.getByTestId('compare-metric-totalInterest-2')).toHaveClass(/best/)
    await expect(page.getByTestId('compare-metric-avgPayment-1')).toHaveClass(/best/)
  })

  test('compares cash flow against the baseline and keeps the remaining debt separate', async ({
    page,
  }) => {
    await gotoCompare(page)
    await expect(page.getByTestId('compare-shell')).toBeVisible()
    // Wait for the first two scenarios to mount before clicking duplicate, so
    // the click never lands before hydration attaches the handler.
    await expect(page.getByTestId('compare-scenario-editor-1')).toBeVisible()
    await expect(page.getByTestId('compare-scenario-editor-2')).toBeVisible()
    // Baseline: the default 15-year mix. Candidate: the same mix over 30 years.
    await page.getByTestId('compare-duplicate-1').click()
    await expect(page.getByTestId('compare-scenario-editor-3')).toBeVisible()
    await page.getByTestId('compare-term-2').fill('30')

    const compare = new ComparePage(page)
    await expect(compare.cashFlowSection).toBeVisible()
    await expect(compare.cashFlowSection).toContainText('השוואת תזרים מול הבסיס')

    // The baseline card shows the current mix's own figures beside the
    // deltas, so the reader can see what the differences are measured against.
    await expect(page.getByTestId('compare-cashflow-baseline')).toBeVisible()
    await expect(page.getByTestId('compare-cashflow-baseline-firstPayment')).toContainText('₪')
    await expect(page.getByTestId('compare-cashflow-baseline-firstPayment')).not.toContainText('+')
    await expect(page.getByTestId('compare-cashflow-baseline-outlay')).toContainText('₪')

    // The 30-year mix pays less each month, so the cash-flow delta is positive.
    await expect(compare.cashFlowFirstPayment).toContainText('+')
    // ...but it still owes principal when the 15-year baseline is paid off, and
    // that debt is reported separately instead of being counted as savings.
    await expect(compare.cashFlowBalance).toContainText('-')
    // A signed amount keeps its sign at the start of an LTR-isolated run, so an
    // RTL line cannot flip "-184,322 ₪" into "184,322 ₪-".
    await expect(compare.cashFlowBalance).toHaveText(/^\u2066-/)
    // Immediate break-even is shown as a badge on the result card instead of
    // repeating the break-even line under the cash-flow metrics.
    await expect(compare.cheaperBadge(2)).toContainText('החודש הראשון')
    await expect(compare.cashFlowBreakEven).toHaveCount(0)
    await expect(compare.cashFlowSection).toContainText('יתרת הקרן מוצגת בנפרד')
  })

  test('the early-repayment fee card stays and explains a zero fee', async ({ page }) => {
    await gotoCompare(page)
    await expect(page.getByTestId('compare-shell')).toBeVisible()

    // A mix priced well below the comparison rate owes no early-repayment fee.
    const rates = page.locator('[data-testid^="compare-track-rate-1-"]')
    const count = await rates.count()
    for (let index = 0; index < count; index++) {
      await rates.nth(index).fill('1')
      await rates.nth(index).blur()
    }

    // The card no longer disappears with the data: it keeps the gallery's
    // shape and says why there is nothing to plot.
    const panel = page.getByTestId('compare-trend-prepayment')
    await expect(panel).toBeVisible()
    await expect(panel).toContainText('עמלת פירעון מוקדם לאורך זמן')
    await expect(page.getByTestId('compare-trend-prepayment-empty')).toBeVisible()
    await expect(page.getByTestId('compare-trend-prepayment-empty')).toContainText(
      'אין עמלה להציג',
    )
  })

  test('the cheapest compliant mix is marked as the best-value mix', async ({ page }) => {
    await gotoCompare(page)
    await expect(page.getByTestId('compare-shell')).toBeVisible()
    // One priced mix has nothing to beat yet, so nothing is recommended.
    await expect(page.getByTestId('compare-result-card-1')).not.toHaveClass(/is-best/)
    await expect(page.getByTestId('compare-result-card-2')).not.toHaveClass(/is-best/)

    // Duplicate mix 1, then stretch the copy's term to 30 years: the same mix
    // over twice the term owes the bank materially more interest per shekel
    // borrowed, so the untouched 15-year original is the cheaper credit and
    // takes the teal ring + badge.
    await page.getByTestId('compare-duplicate-1').click()
    await expect(page.getByTestId('compare-scenario-editor-3')).toBeVisible()
    await page.getByTestId('compare-term-2').fill('30')

    await expect(page.getByTestId('compare-result-card-1')).toHaveClass(/is-best/)
    await expect(page.getByTestId('compare-result-card-1')).toContainText(
      'התמהיל המשתלם ביותר',
    )
    await expect(page.getByTestId('compare-result-card-1')).toHaveAttribute(
      'data-best-mix',
      'true',
    )
    await expect(page.getByTestId('compare-result-card-2')).not.toHaveClass(/is-best/)
    await expect(page.getByTestId('compare-result-card-2')).not.toContainText(
      'התמהיל המשתלם ביותר',
    )

    // The badge itself carries the reason, briefly, so no separate caption is
    // needed on the page.
    await expect(
      page.getByTestId('compare-result-card-1').locator('.compare-best-mix-badge'),
    ).toHaveText('התמהיל המשתלם ביותר: עלות אשראי נמוכה')

    // The ring and the badge share the theme's deep teal (--calc-teal-dark),
    // not the brand green: both flip together in dark mode.
    const colors = (await page.evaluate(`(() => {
      const card = document.querySelector('[data-testid="compare-result-card-1"]')
      const badge = card.querySelector('.compare-best-mix-badge')
      return {
        border: getComputedStyle(card).borderTopColor,
        badge: getComputedStyle(badge).backgroundColor,
      }
    })()`)) as { border: string; badge: string }
    expect(colors.border).toBe(colors.badge)
    expect(colors.border).not.toBe('rgb(35, 185, 55)')
  })

  test('blank shared inputs hint the values the priced scenarios need', async ({ page }) => {
    await gotoCompare(page)
    // Scenario 1 carries the calculator's ₪1,000,000 recommended mix and
    // scenario 2 is blank, so the hints come from that one priced column:
    // the value financing ₪1M at the 75% first-home limit, its required 25%
    // equity, and the income whose 33% ceiling allowance carries the mix's
    // 7,507.82 first payment.
    await expect(page.getByTestId('compare-property-value')).toHaveAttribute(
      'placeholder',
      '1,333,500',
    )
    await expect(page.getByTestId('compare-capital')).toHaveAttribute('placeholder', '250,000')
    await expect(page.getByTestId('compare-income')).toHaveAttribute('placeholder', '23,000')

    // Typing the property value drops its own hint (advice only shows while
    // the field is blank) and re-derives the equity hint from the typed value
    // (25% of ₪1.2M), following תכלית הרכישה.
    await page.getByTestId('compare-property-value').fill('1,200,000')
    expect(await page.getByTestId('compare-property-value').getAttribute('placeholder')).toBeNull()
    await expect(page.getByTestId('compare-capital')).toHaveAttribute('placeholder', '300,000')

    // תכלית הרכישה re-prices the same hint: an investment property needs 50%
    // of the ₪1.2M value in equity.
    await page.getByTestId('compare-purpose').selectOption('investment')
    await expect(page.getByTestId('compare-capital')).toHaveAttribute('placeholder', '600,000')
  })

  test('duplicate scenario, edit the copy, then remove it', async ({ calc, page }) => {
    await gotoSeeded(calc)
    await page.getByTestId('compare-duplicate-1').click()
    // Three scenarios now; the copy sits next to the original with equal amounts.
    await expect(page.getByTestId('compare-track-2-1')).toBeVisible()
    const original = page.getByTestId('compare-track-amount-1-1')
    const copy = page.getByTestId('compare-track-amount-2-1')
    await expect(copy).toHaveValue(await original.inputValue())

    // Editing the copy leaves the original untouched.
    await copy.fill('800,000')
    await copy.blur()
    await expect(original).toHaveValue('400,000')

    // Remove the middle scenario (the edited copy) back down to two: the blank
    // alternative that was scenario 2 moves up into its place.
    await page.getByTestId('compare-scenario-remove-2').click()
    await expect(page.getByTestId('compare-track-amount-2-1')).toHaveValue('')
    await expect(page.getByTestId('compare-scenario-remove-2')).toHaveCount(0)
  })

  test('the one shared sum prices every mix (calculator parity)', async ({ page }) => {
    await gotoCompare(page)
    // One loan for the whole page: it opens with the calculator's ₪1,000,000
    // prefill, and scenario 1's recommended preset is highlighted.
    await expect(page.getByTestId('compare-mortgage-sum')).toHaveValue('1,000,000')
    await expect(page.getByTestId('compare-preset-1-basket4')).toHaveClass(/active/)
    // Scenario 2 opens blank. Picking the recommended preset prices it at the
    // shared loan right away - the 40/34/26 split of ₪1,000,000 (golden) -
    // with no per-scenario loan to type.
    await page.getByTestId('compare-preset-2-basket4').click()
    await expect(page.getByTestId('compare-track-amount-2-1')).toHaveValue('400,000')
    await expect(page.getByTestId('compare-track-amount-2-2')).toHaveValue('340,000')
    await expect(page.getByTestId('compare-track-amount-2-3')).toHaveValue('260,000')
    // Re-typing the sum re-allocates EVERY scenario's mix (both carry the
    // basket4 lineup), so the columns stay directly comparable.
    await page.getByTestId('compare-mortgage-sum').fill('2,000,000')
    await expect(page.getByTestId('compare-track-amount-1-1')).toHaveValue('800,000')
    await expect(page.getByTestId('compare-track-amount-2-3')).toHaveValue('520,000')
    // A property value re-derives the one loan: capital 200k on a 1.2M
    // property mirrors 1M into the sum field.
    await page.getByTestId('compare-property-value').fill('1,200,000')
    await page.getByTestId('compare-capital').fill('200,000')
    await expect(page.getByTestId('compare-mortgage-sum')).toHaveValue('1,000,000')
  })

  test('adding a track auto-fills its amount from the shared mortgage sum', async ({ page }) => {
    await gotoCompare(page)
    // Scenario 2 opens blank while the shared sum is ₪1,000,000. Adding a track
    // funds the new mix from that loan (500k + 500k) instead of leaving two
    // empty amount fields, and the column is priced right away.
    await expect(page.getByTestId('compare-track-amount-2-1')).toHaveValue('')
    await page.getByTestId('compare-track-add-2').click()
    await expect(page.getByTestId('compare-track-amount-2-1')).toHaveValue('500,000')
    await expect(page.getByTestId('compare-track-amount-2-2')).toHaveValue('500,000')
    await expect(page.getByTestId('compare-metric-loan-2')).toContainText(ils(1_000_000))
    // The scenario now has figures, so its result card and payments table appear.
    await expect(page.getByTestId('compare-schedule-2')).toBeVisible()
  })

  test('shared inputs reprice every scenario; LTV status flips to a violation', async ({
    calc,
    page,
  }) => {
    await gotoSeeded(calc)
    // Property 1.2M, capital 200k → loan context 1M = 83.3% > 75% first-home
    // limit: both scenario columns show the LTV violation.
    await page.getByTestId('compare-property-value').fill('1,200,000')
    await page.getByTestId('compare-capital').fill('200,000')

    await expect(page.getByTestId('compare-result-card-1')).toContainText('חריגה מתקרת המימון')
    // Upfront metric shows the recommended cash figure for the shared deal.
    await expect(page.getByTestId('compare-metric-upfront-1')).toContainText(ils(335_400))
  })

  test('PTI grades the payment, and typed fees join the upfront cash', async ({ page }) => {
    await gotoCompare(page)
    // Income 24,000: the opening mix's 7,507.82 first payment is 31.3% of it,
    // under the 33% ceiling - no PTI warning in the priced card.
    await page.getByTestId('compare-income').fill('24,000')
    const card1 = page.getByTestId('compare-result-card-1')
    await expect(card1).toContainText('החזר בתקרה המומלצת')
    // The recommended-income metric reports the average-based advice:
    // ceil(7801.25/0.33/500)·500 = 24,000 at the default inputs.
    await expect(page.getByTestId('compare-metric-recommendedIncome-1').locator('dd')).toHaveText(
      ils(24_000),
    )

    // Drop income below the first payment's ceiling: 7,507.82 / 22,500 = 33.4%.
    await page.getByTestId('compare-income').fill('22,500')
    await expect(card1).toContainText('מעל תקרת החזר')
    // The warning clears exactly at the reported minimum income
    // (7,507.82 / 23,000 = 32.6%): the boundary itself, not just past it.
    await page.getByTestId('compare-income').fill('23,000')
    await expect(card1).toContainText('החזר בתקרה המומלצת')
    // The metric stays the average-based advice, unaffected by the hourly rate.
    await expect(page.getByTestId('compare-metric-recommendedIncome-1').locator('dd')).toHaveText(
      ils(24_000),
    )

    // The typed transaction costs join the recommended upfront cash: 300,000
    // suggested capital + 35,400 default fees on the 1.2M deal.
    await page.getByTestId('compare-property-value').fill('1,200,000')
    await page.getByTestId('compare-capital').fill('200,000')
    await expect(page.getByTestId('compare-metric-upfront-1')).toContainText(ils(335_400))
    // A typed 3% realtor replaces the 2% default: 36,000 → 42,480 VAT, so the
    // upfront total rises by the 14,160 difference to 349,560.
    await page.getByTestId('compare-realtor-percent').fill('3')
    await expect(page.getByTestId('compare-metric-upfront-1')).toContainText(ils(349_560))
    // The realtor fee pairs the percent with an editable ₪ mirror (calculator
    // parity): 3% of 1.2M → 42,480 VAT-included.
    await expect(page.getByTestId('compare-realtor-amount')).toHaveValue('42,480')
    // Editing the ₪ side sets the equivalent percent (percent stays canonical).
    await page.getByTestId('compare-realtor-amount').fill('30,000')
    await expect(page.getByTestId('compare-realtor-percent')).toHaveValue('2.12')
  })

  test('other expenses fold into PTI, the boundary, and the upfront cash', async ({ page }) => {
    await gotoCompare(page)
    // Income 24,000: the opening mix's 7,507.82 first payment is 31.3% of it,
    // under the 33% ceiling - no PTI warning in the priced card.
    await page.getByTestId('compare-income').fill('24,000')
    const card1 = page.getByTestId('compare-result-card-1')
    await expect(card1).toContainText('החזר בתקרה המומלצת')
    // The recommended-income metric already reports the average-based advice:
    // ceil(7801.25/0.33/500)·500 = 24,000 at the default inputs.
    await expect(page.getByTestId('compare-metric-recommendedIncome-1').locator('dd')).toHaveText(
      ils(24_000),
    )

    // The shared expenses block opens with one blank row (calculator parity);
    // the row test ids carry the internal id suffix, so match the prefix.
    const monthly = page.locator('[data-testid^="compare-expense-amount-"]')
    await expect(monthly).toHaveCount(1)
    // ₪1,000/month lifts the obligation to 8,507.82 = 35.4%: over the ceiling.
    await monthly.fill('1,000')
    await expect(card1).toContainText('מעל תקרת החזר')
    // The warning clears exactly at the reported minimum income
    // (8,507.82 / 26,000 = 32.7%): the boundary itself, not just past it.
    await page.getByTestId('compare-income').fill('26,000')
    await expect(card1).toContainText('החזר בתקרה המומלצת')
    // The recommended income folds the expense in too: 7801.25 + 1000 =
    // 8801.25 → ceil(8801.25/0.33/500)·500 = 27,000.
    await expect(page.getByTestId('compare-metric-recommendedIncome-1').locator('dd')).toHaveText(
      ils(27_000),
    )

    // The one-time amount joins the recommended upfront cash: 300,000
    // suggested capital + 35,400 fees on the 1.2M deal, then +5,000.
    await page.getByTestId('compare-property-value').fill('1,200,000')
    await page.getByTestId('compare-capital').fill('200,000')
    await expect(page.getByTestId('compare-metric-upfront-1')).toContainText(ils(335_400))
    await page.locator('[data-testid^="compare-expense-onetime-"]').fill('5,000')
    await expect(page.getByTestId('compare-metric-upfront-1')).toContainText(ils(340_400))

    // The single fixed pair has no remove button; clearing both amounts reprices
    // everything back down.
    await expect(page.locator('[data-testid^="compare-expense-remove-"]')).toHaveCount(0)
    await page.locator('[data-testid^="compare-expense-onetime-"]').fill('')
    await page.locator('[data-testid^="compare-expense-amount-"]').fill('')
    await expect(page.getByTestId('compare-metric-upfront-1')).toContainText(ils(335_400))
    await expect(card1).toContainText('החזר בתקרה המומלצת')
  })

  test('result cards fit the page instead of scrolling sideways', async ({ calc, page }) => {
    await gotoSeeded(calc)
    // Figures in every card: the currency values and the status chips are what
    // used to widen the layout (the metric names and values were all nowrap).
    await page.getByTestId('compare-track-amount-2-1').fill('900,000')
    await page.getByTestId('compare-track-amount-2-1').blur()
    await page.getByTestId('compare-duplicate-1').click()
    await expect(page.getByTestId('compare-scenario-editor-3')).toBeVisible()

    for (const width of [768, 860, 900, 1024, 1100, 1280, 1600]) {
      await page.setViewportSize({ width, height: 900 })
      const overflow = (await page.evaluate(
        'document.documentElement.scrollWidth - document.documentElement.clientWidth',
      )) as number
      expect(overflow, `page scrolls sideways at ${width}px`).toBeLessThanOrEqual(1)
    }
  })

  test('mobile: stacked card view with a scenario switcher (no table)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    await gotoCompare(page)
    await expect(page.getByTestId('compare-card')).toBeVisible()
    await expect(page.getByTestId('compare-result-card-1')).toHaveCount(0)
    // Tab 2 shows scenario 2's metrics; the editor switches with it.
    await page.getByTestId('compare-switch-tab-2').click()
    await expect(page.getByTestId('compare-card')).toContainText('תמהיל 2')
    await expect(page.getByTestId('compare-scenario-editor-2')).toBeVisible()
    // No horizontal overflow at 375px.
    const overflow = (await page.evaluate(
      'document.documentElement.scrollWidth - document.documentElement.clientWidth',
    )) as number
    expect(overflow).toBeLessThanOrEqual(1)
  })

  test('seven trend panels below the cards, each comparing every priced mix', async ({ page }) => {
    await gotoCompare(page)
    // Card 1 is seeded with the calculator mix; card 2 is blank. The charts live
    // in their own gallery below the cards: the payment composition chart first,
    // then the five line charts (the monthly-payment line duplicated its story
    // and was removed; the prepayment fee curve was added with the calculator's
    // own projection), and the rate-scenario panel beside the fee curve.
    await expect(page.getByTestId('compare-trend')).toBeVisible()
    await expect(page.getByTestId('compare-trends')).toContainText('תשלומים לאורך זמן')
    await expect(page.getByTestId('compare-trend-payment')).toHaveCount(0)

    // Regression: the SVG gridline class once shared the grid container's class
    // name, so the container inherited `opacity: 0.6` and dimmed every chart's
    // text. The container must be fully opaque.
    const opacity = (await page.getByTestId('compare-trend').evaluate(
      (node) => getComputedStyle(node).opacity,
    )) as string
    expect(opacity).toBe('1')

    const lineMetrics = ['balance', 'total', 'interest', 'indexation', 'prepayment']
    for (const metric of lineMetrics) {
      const panel = page.getByTestId(`compare-trend-${metric}`)
      await expect(panel).toBeVisible()
      // One line per PRICED mix: the blank scenario has none.
      await expect(panel.locator('.compare-trend-line')).toHaveCount(1)
    }

    // The composition panel mirrors the calculator's combined chart: stacked
    // קרן נטו / הצמדה / ריבית columns (bars), with a three-item legend.
    const compositionPanel = page.getByTestId('compare-trend-composition')
    await expect(compositionPanel).toBeVisible()
    await expect(compositionPanel).toContainText('הרכב התשלום החודשי')
    await expect(compositionPanel.locator('.compare-trend-line')).toHaveCount(0)
    await expect(compositionPanel.locator('.compare-trend-bar').first()).toBeVisible()
    const compositionLegend = compositionPanel.locator('.compare-trend-inline-legend')
    await expect(compositionLegend).toContainText('קרן נטו')
    await expect(compositionLegend).toContainText('הצמדה')
    await expect(compositionLegend).toContainText('ריבית')
    await expect(compositionLegend).not.toContainText('compare.')
    // The seeded mix carries an indexed track, so every year has the purple
    // indexation segment on top of net principal.
    expect(
      await compositionPanel.locator('.compare-trend-bar-indexation').count(),
    ).toBeGreaterThan(0)
    // The same components are available as text, year by year.
    const compositionTable = page.getByTestId('compare-trend-composition-table-0')
    await expect(compositionTable.locator('tbody tr')).toHaveCount(15)
    await expect(compositionTable.locator('thead')).toContainText('קרן נטו')
    await expect(compositionTable.locator('thead')).toContainText('הצמדה')
    const oneMixBars = await compositionPanel.locator('.compare-trend-bar').count()
    const oneMixCostBars = await page
      .getByTestId('compare-trend-interest')
      .locator('.compare-trend-cost-bar')
      .count()

    // The other five panels each have their own visual language, so they do
    // not read as copies: balance is a filled area, total carries a dot per
    // year, interest pairs yearly bars with a dashed running-total line,
    // indexation pairs annual stems with a solid diamond-marked line, and the
    // prepayment fee is a plain line.
    await expect(page.getByTestId('compare-trend-balance').locator('.compare-trend-area')).toHaveCount(1)
    const interestPanel = page.getByTestId('compare-trend-interest')
    await expect(interestPanel.locator('.compare-trend-cost-bar')).toHaveCount(15)
    await expect(interestPanel.locator('.compare-trend-line-dashed')).toHaveCount(1)
    await expect(interestPanel.locator('.compare-trend-line')).toHaveCount(1)
    const indexationPanel = page.getByTestId('compare-trend-indexation')
    // One stem and one diamond per schedule year per priced mix; no bars and
    // no dashed stroke, so the panel cannot be mistaken for the interest one.
    await expect(indexationPanel.locator('.compare-trend-cost-stem')).toHaveCount(15)
    await expect(indexationPanel.locator('.compare-trend-diamond')).toHaveCount(15)
    await expect(indexationPanel.locator('.compare-trend-cost-bar')).toHaveCount(0)
    await expect(indexationPanel.locator('.compare-trend-line-dashed')).toHaveCount(0)
    await expect(indexationPanel.locator('.compare-trend-line')).toHaveCount(1)
    const interestLegend = page
      .getByTestId('compare-trend-interest')
      .locator('.compare-trend-inline-legend')
    await expect(interestLegend).toContainText('ריבית שנתית')
    await expect(interestLegend).toContainText('סה"כ מצטבר')
    const indexationLegend = page
      .getByTestId('compare-trend-indexation')
      .locator('.compare-trend-inline-legend')
    await expect(indexationLegend).toContainText('הצמדה שנתית')
    await expect(indexationLegend).toContainText('סה"כ מצטבר')
    await expect(page.getByTestId('compare-trend-prepayment')).toContainText(
      'עמלת פירעון מוקדם לאורך זמן',
    )
    expect(
      await page.getByTestId('compare-trend-total').locator('.compare-trend-point').count(),
    ).toBeGreaterThan(0)

    // The fee curve is priced at year ends from the scenario's own schedule:
    // one dot and one vertex per PRICED year. The schedule's final year has no
    // fee row (the loan is over), so the curve must stop before it rather than
    // drop to zero.
    const prepaymentPanel = page.getByTestId('compare-trend-prepayment')
    const feeDots = await prepaymentPanel.locator('.compare-trend-point').count()
    expect(feeDots).toBeGreaterThan(0)
    const feeVertices = (await prepaymentPanel.locator('.compare-trend-line').evaluate((node) => {
      const tokens = (node.getAttribute('d') ?? '').trim().split(/\s+/)
      return Math.ceil(tokens.length / 3)
    })) as number
    expect(feeVertices).toBe(feeDots)
    // The balance line spans the whole schedule, so the fee curve is exactly
    // one vertex shorter: its final year is not priced.
    const balanceVertices = (await page
      .getByTestId('compare-trend-balance')
      .locator('.compare-trend-line')
      .evaluate((node) => {
        const tokens = (node.getAttribute('d') ?? '').trim().split(/\s+/)
        return Math.ceil(tokens.length / 3)
      })) as number
    expect(feeDots).toBe(balanceVertices - 1)

    // The composition panel leads the gallery across the full row; the five
    // line panels fall two per row beneath it (balance + total, interest +
    // indexation, then the prepayment fee next to the rate-scenario panel).
    const box = async (metric: string) =>
      (await page.getByTestId(`compare-trend-${metric}`).boundingBox())!
    const balance = await box('balance')
    const total = await box('total')
    const interest = await box('interest')
    const indexation = await box('indexation')
    const prepayment = await box('prepayment')
    const rate = (await page.getByTestId('compare-rate-chart').boundingBox())!
    const composition = await box('composition')
    // Composition spans the row on its own, above the line panels.
    expect(composition.width).toBeGreaterThan(balance.width * 1.5)
    expect(composition.y).toBeLessThan(balance.y)
    // Balance and total share the next row at equal half-row width.
    expect(Math.abs(total.y - balance.y)).toBeLessThan(4)
    expect(Math.abs(total.width - balance.width)).toBeLessThan(4)
    // Interest and indexation take the row after them, at the same half-row width.
    expect(Math.abs(interest.width - balance.width)).toBeLessThan(4)
    expect(Math.abs(indexation.width - balance.width)).toBeLessThan(4)
    expect(Math.abs(indexation.y - interest.y)).toBeLessThan(4)
    expect(interest.y).toBeGreaterThan(balance.y + balance.height / 2)
    // The fee curve starts the last row, and the rate panel is its peer on the
    // other half: same width, same row, to its left in the RTL grid.
    expect(Math.abs(prepayment.width - balance.width)).toBeLessThan(4)
    expect(prepayment.y).toBeGreaterThan(indexation.y + indexation.height / 2)
    expect(Math.abs(rate.width - balance.width)).toBeLessThan(4)
    expect(Math.abs(rate.y - prepayment.y)).toBeLessThan(4)
    expect(rate.x).toBeLessThan(prepayment.x)

    // One legend entry for the one priced mix.
    await expect(page.getByTestId('compare-trend-legend').locator('li')).toHaveCount(1)

    // Pricing the second scenario adds its series to EVERY chart, so the mixes
    // are read against each other: five line panels times two mixes, plus the
    // rate panel's no-change line per mix (its step paths are shaded bands).
    await page.getByTestId('compare-preset-2-basket4').click()
    await expect(page.getByTestId('compare-trend-legend').locator('li')).toHaveCount(2)
    await expect(page.getByTestId('compare-trends').locator('.compare-trend-line')).toHaveCount(12)
    for (const metric of lineMetrics) {
      await expect(page.getByTestId(`compare-trend-${metric}`).locator('.compare-trend-line')).toHaveCount(2)
    }
    // The second mix stacks its own bars alongside the first.
    expect(await compositionPanel.locator('.compare-trend-bar').count()).toBeGreaterThan(oneMixBars)
    // The cost panels add the second mix's annual marks and line too.
    expect(
      await page.getByTestId('compare-trend-interest').locator('.compare-trend-cost-bar').count(),
    ).toBeGreaterThan(oneMixCostBars)
    await expect(
      page.getByTestId('compare-trend-indexation').locator('.compare-trend-cost-stem'),
    ).toHaveCount(30)
    await expect(
      page.getByTestId('compare-trend-indexation').locator('.compare-trend-diamond'),
    ).toHaveCount(30)
    await expect(
      page.getByTestId('compare-trend-indexation').locator('.compare-trend-line'),
    ).toHaveCount(2)
  })

  test('the composition tooltip keeps its width at the last year', async ({ page }) => {
    await gotoCompare(page)
    const plot = page.getByTestId('compare-trend-composition-plot')
    const plotBox = await plot.boundingBox()
    expect(plotBox).not.toBeNull()
    // Hover the far-right year: an auto-width absolutely positioned tooltip
    // used to shrink to the room left of its anchor there, wrapping the
    // composition rows into a narrow column.
    await plot.hover({
      position: { x: plotBox!.width - 8, y: Math.min(120, plotBox!.height / 2) },
    })
    const tooltip = plot.locator('.compare-trend-tooltip')
    await expect(tooltip).toBeVisible()
    const tooltipBox = await tooltip.boundingBox()
    expect(tooltipBox).not.toBeNull()
    expect(tooltipBox!.width).toBeGreaterThan(200)
    // The clamp keeps the callout inside the plot instead of clipping it.
    await expect
      .poll(async () => {
        const box = await tooltip.boundingBox()
        return box ? box.x + box.width : Number.POSITIVE_INFINITY
      })
      .toBeLessThanOrEqual(plotBox!.x + plotBox!.width + 1)
  })

  test('a long indexed mix keeps its negative net principal below zero', async ({ page }) => {
    await gotoCompare(page)
    // Scenario 2: the single fixed preset, turned into a fully indexed 30-year
    // track. Its first years add more CPI drift than the principal repays, so
    // the composition chart's y axis must extend below zero and draw the zero
    // line instead of clamping the segment.
    await page.getByTestId('compare-preset-2-basket1').click()
    const type = page.getByTestId('compare-track-type-2-1')
    await expect(async () => {
      await type.selectOption('fixedIndexed')
      await expect(type).toHaveValue('fixedIndexed')
    }).toPass()
    await page.getByTestId('compare-term-2').fill('30')
    // The compare page prices CPI at its 2% fallback; at 6% the first years'
    // principal payment is smaller than that drift, making net principal
    // negative.
    await page.getByTestId('compare-track-rate-2-1').fill('6')

    const panel = page.getByTestId('compare-trend-composition')
    await expect(panel.locator('.compare-trend-zero-line')).toHaveCount(1)
    const probe = (await panel.evaluate(`(() => {
      const root = document.querySelector('[data-testid="compare-trend-composition"]')
      const svg = root.querySelector('svg')
      return {
        negativeTicks: [...svg.querySelectorAll('text.compare-trend-tick')].some((node) =>
          (node.textContent || '').replace(/[\u2066\u2069]/g, '').trim().startsWith('-'),
        ),
        indexationBars: svg.querySelectorAll('rect.compare-trend-bar-indexation').length,
        hasNaN: svg.innerHTML.includes('NaN'),
      }
    })()`)) as { negativeTicks: boolean; indexationBars: number; hasNaN: boolean }
    expect(probe.negativeTicks, 'the axis extends below zero').toBe(true)
    expect(probe.indexationBars).toBeGreaterThan(0)
    expect(probe.hasNaN, 'no broken geometry').toBe(false)
    // The hidden text equivalent carries the same signed component (year one's
    // net principal is -484 at the 2% fallback CPI and a 6% rate).
    const table = page.getByTestId('compare-trend-composition-table-1')
    await expect(table.locator('tbody tr').first()).toContainText('-484')
  })

  test('the rate-scenario panel is graph-only and sits beside the fee curve', async ({ page }) => {
    await gotoCompare(page)
    const chart = page.getByTestId('compare-rate-chart')
    await expect(chart).toBeVisible()
    await expect(chart).toContainText('החזר חודשי לפי תרחיש ריבית')

    // A card in the trend gallery, not a section of its own: one heading level
    // per panel and the shared mix legend above.
    await expect(page.getByTestId('compare-trends').getByTestId('compare-rate-chart')).toHaveCount(1)
    await expect(page.getByTestId('compare-rate-scenarios')).toHaveCount(0)

    // One no-change line and one shaded +1pp/-1pp band per mix, plus a vertical
    // marker at every contractual reset. The band replaces the two step strokes
    // so several mixes stay readable.
    await expect(chart.locator('.compare-trend-line')).toHaveCount(1)
    await expect(chart.locator('.compare-rate-band')).toHaveCount(1)
    await expect(chart.locator('.compare-rate-key > span')).toHaveCount(2)
    await expect(chart.locator('.compare-rate-key')).toContainText("טווח: ±1 נק'")
    // Every priced mix resets, so there is no missing-range caption.
    await expect(page.getByTestId('compare-rate-chart-note')).toHaveCount(0)
    // The panel names each mix's own reset years next to it.
    const resetList = chart.locator('.compare-rate-mix-list')
    await expect(resetList.locator('li')).toHaveCount(1)
    await expect(resetList).toContainText('עדכוני ריבית')
    await expect(resetList).toContainText('6')
    await expect(resetList).toContainText('11')
    const markers = await chart.locator('.forecast-reset-line').count()
    expect(markers).toBeGreaterThan(0)

    // Graph only: the old table cards are gone from the page. The same figures
    // stay available to screen readers as a table per mix.
    await expect(chart.locator('.table-wrap')).toHaveCount(0)
    const table = page.getByTestId('compare-rate-table-0')
    await expect(table).toHaveCount(1)
    expect(await table.locator('tbody tr').count()).toBeGreaterThan(0)
    await expect(table.locator('tbody tr.is-reset')).toHaveCount(markers)
    await expect(table.locator('tbody tr').first().locator('td')).toHaveCount(3)

    const amounts = async (rowIndex: number) =>
      (await table.locator('tbody tr').nth(rowIndex).locator('td').allTextContents()).map((text) =>
        Number(text.replace(/[^\d.]/g, '')),
      )

    const firstReset = table.locator('tbody tr.is-reset').first()
    const resetYear = Number(await firstReset.locator('th').textContent())
    // Before the reset all three paths pay the same; at the reset year the
    // +1pp path pays more and the -1pp path pays less.
    const before = await amounts(resetYear - 2)
    expect(before[1]).toBe(before[0])
    expect(before[2]).toBe(before[0])
    const after = await amounts(resetYear - 1)
    expect(after[1]).toBeGreaterThan(after[0])
    expect(after[2]).toBeLessThan(after[0])

    // Pricing the second mix adds its own no-change line and range band, and
    // its own data table, so the mixes are read against each other on one
    // chart and share the one gallery legend.
    await page.getByTestId('compare-preset-2-basket4').click()
    await expect(chart.locator('.compare-trend-line')).toHaveCount(2)
    await expect(chart.locator('.compare-rate-band')).toHaveCount(2)
    await expect(page.getByTestId('compare-trend-legend').locator('li')).toHaveCount(2)
    await expect(page.getByTestId('compare-rate-table-1')).toHaveCount(1)
  })

  test('keeps every mix and a short term, with a no-change path when nothing resets', async ({
    page,
  }) => {
    await gotoCompare(page)
    const chart = page.getByTestId('compare-rate-chart')

    // A fixed-only second mix has no contractual reset. It still draws its base
    // payment path, so both mixes are on the chart instead of only the first;
    // only the first mix contributes a shaded scenario band.
    await page.getByTestId('compare-preset-2-basket1').click()
    await expect(chart.locator('.compare-trend-line')).toHaveCount(2)
    await expect(chart.locator('.compare-rate-band')).toHaveCount(1)
    await expect(page.getByTestId('compare-trend-legend').locator('li')).toHaveCount(2)
    // The caption explains why the fixed mix has one line while the variable
    // mix has a shaded range, and the reset list says which is which.
    const note = page.getByTestId('compare-rate-chart-note')
    await expect(note).toContainText('מועד עדכון ריבית חוזי')
    const resetList = chart.locator('.compare-rate-mix-list')
    await expect(resetList.locator('li')).toHaveCount(2)
    await expect(resetList).toContainText('עדכוני ריבית')
    await expect(resetList).toContainText('ללא עדכון ריבית')
    const secondTable = page.getByTestId('compare-rate-table-1')
    await expect(secondTable).toHaveCount(1)
    // Its table has only the no-change column: there is no step to price.
    await expect(secondTable.locator('tbody tr').first().locator('td')).toHaveCount(1)

    // A term shorter than the five-year reset cycle empties the reset set. The
    // panel used to disappear; now each mix keeps its no-change path.
    await page.getByTestId('compare-term-1').fill('4')
    await page.getByTestId('compare-term-2').fill('4')
    await expect(chart).toBeVisible()
    await expect(chart.locator('.compare-trend-line')).toHaveCount(2)
    await expect(chart.locator('.compare-rate-band')).toHaveCount(0)
    await expect(chart.locator('.forecast-reset-line')).toHaveCount(0)
    await expect(note).toContainText('אין מועד עדכון ריבית')
    await expect(resetList.locator('li')).toHaveCount(2)
    await expect(resetList).toContainText('ללא עדכון ריבית')
    await expect(resetList).not.toContainText('עדכוני ריבית')
    // Only the no-change line is keyed, since no step path is drawn.
    const key = chart.locator('.compare-rate-key')
    await expect(key.locator('> span')).toHaveCount(1)
    await expect(key).toContainText('ללא שינוי')
    await expect(chart).not.toContainText('עלייה של')
    // Both mixes still expose a one-column data table.
    await expect(
      page.getByTestId('compare-rate-table-0').locator('tbody tr').first().locator('td'),
    ).toHaveCount(1)
    await expect(secondTable.locator('tbody tr').first().locator('td')).toHaveCount(1)
  })

  test('a mix that ends early drops to the axis on the interest chart only', async ({ page }) => {
    await gotoCompare(page)
    // Two priced mixes, terms 10 and 20.
    await page.getByTestId('compare-preset-2-basket4').click()
    await page.getByTestId('compare-term-1').fill('10')
    await page.getByTestId('compare-term-2').fill('20')

    const readLines = async (metric: string) =>
      (await page.getByTestId(`compare-trend-${metric}`).evaluate((node) => {
        return Array.from(node.querySelectorAll('.compare-trend-line')).map((path) => {
          const tokens = (path.getAttribute('d') ?? '').trim().split(/\s+/)
          const points: { x: number; y: number }[] = []
          for (let index = 0; index + 2 < tokens.length; index += 3) {
            points.push({ x: Number(tokens[index + 1]), y: Number(tokens[index + 2]) })
          }
          return points
        })
      })) as { x: number; y: number }[][]

    // The 10-year mix is drawn to year 10 and no further on balance and total:
    // 10 points against the 20-year mix's 20, and no vertical closing segment.
    for (const metric of ['balance', 'total']) {
      const lines = await readLines(metric)
      expect(lines, metric).toHaveLength(2)
      expect(lines.map((line) => line.length).sort((a, b) => a - b), metric).toEqual([10, 20])
      for (const line of lines) {
        expect(
          line[line.length - 1].x,
          `${metric} ends on a year step, not a vertical drop`,
        ).not.toBe(line[line.length - 2].x)
      }
    }

    // Cumulative interest closes the finished mix with a vertical drop to the
    // chart's baseline at year 10: 10 real years plus the terminator.
    const interest = await readLines('interest')
    expect(interest).toHaveLength(2)
    expect(interest.map((line) => line.length).sort((a, b) => a - b)).toEqual([11, 20])
    const short = interest.find((line) => line.length === 11)!
    const long = interest.find((line) => line.length === 20)!
    const previous = short[short.length - 2]
    const last = short[short.length - 1]
    expect(last.x).toBe(previous.x)
    expect(last.y).toBeGreaterThan(previous.y)
    // The drop is at year 10 (the long mix's tenth yearly point) and lands on
    // the lowest y of the plot, i.e. the zero axis.
    expect(last.x).toBe(long[9].x)
    expect(last.y).toBe(Math.max(...interest.flat().map((point) => point.y)))
    // The running mix still ends on a year step, with no drop of its own.
    expect(long[long.length - 1].x).not.toBe(long[long.length - 2].x)
  })

  test('each priced card shows its mix donut above the yearly payments table', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('site_language', 'hebrew'))
    await gotoCompare(page)
    const table = page.getByTestId('compare-schedule-1')
    await expect(table).toBeVisible()
    await expect(page.getByTestId('compare-schedule-1-scroll')).toBeVisible()

    // The composition donut sits directly above the table and carries the same
    // data as text in its legend (never chart-only): the seeded basket4 mix is
    // three slices, each with a type name, amount and share.
    const donut = page.getByTestId('compare-mix-donut-1')
    await expect(donut).toBeVisible()
    await expect(donut.locator('svg')).toBeVisible()
    await expect(donut.locator('.mix-legend li')).toHaveCount(3)
    await expect(donut.locator('.mix-legend li').first()).toContainText('%')
    const donutBox = (await donut.boundingBox())!
    const tableBox = (await table.boundingBox())!
    expect(donutBox.y + donutBox.height).toBeLessThanOrEqual(tableBox.y + 1)

    // The scroll container hides its scrollbar but stays scrollable.
    const hidden = (await page.getByTestId('compare-schedule-1-scroll').evaluate(
      (node) => getComputedStyle(node).scrollbarWidth,
    )) as string
    expect(hidden).toBe('none')

    // With no bar to drag, the scroller takes keyboard focus itself, and its
    // region name says which mix's table it is.
    const scroller = page.getByTestId('compare-schedule-1-scroll')
    await expect(scroller).toHaveAttribute('role', 'region')
    await expect(scroller).toHaveAttribute('tabindex', '0')
    await scroller.scrollIntoViewIfNeeded()
    await scroller.focus()
    await expect(scroller).toBeFocused()
    await page.keyboard.press('PageDown')
    await expect
      .poll(() => scroller.evaluate((node) => node.scrollTop))
      .toBeGreaterThan(0)
    // The blank card has neither a table nor a donut.
    await expect(page.getByTestId('compare-schedule-2')).toHaveCount(0)
    await expect(page.getByTestId('compare-mix-donut-2')).toHaveCount(0)
  })

  test('payments table headers and figures share the RTL reading edge', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('site_language', 'hebrew'))
    await gotoCompare(page)
    await expect(page.getByTestId('compare-schedule-1')).toBeVisible()

    // Headers and figures both start at each column's right edge (the reading
    // edge in RTL), so a label sits above its own numbers.
    const layout = await page.evaluate(() => {
      const table = document.querySelector('[data-testid="compare-schedule-1"] .payments-table')!
      const headers = Array.from(table.querySelectorAll('thead th'))
      const figures = Array.from(table.querySelectorAll('tbody tr:first-child > *'))
      return {
        headers: headers.map((cell) => ({
          align: getComputedStyle(cell).textAlign,
          width: cell.getBoundingClientRect().width,
        })),
        figures: figures.map((cell) => ({
          align: getComputedStyle(cell).textAlign,
          width: cell.getBoundingClientRect().width,
        })),
      }
    })
    for (const header of layout.headers) expect(header.align).toBe('start')
    for (const figure of layout.figures) expect(figure.align).toBe('start')
    // Year column: a 2-digit year plus "שנה" only, well under the numeric columns.
    expect(layout.headers[0].width).toBeLessThan(layout.headers[1].width)
    expect(layout.figures[0].width).toBeLessThan(layout.figures[1].width)

    // The space under the bordered table matches the card's side gutter (the
    // table used to sit 8px higher than the right/left padding asked for).
    const gaps = (await page.evaluate(`(() => {
      const card = document.querySelector('[data-testid="compare-result-card-1"]')
      const scroller = document.querySelector('[data-testid="compare-schedule-1-scroll"]')
      const c = card.getBoundingClientRect()
      const s = scroller.getBoundingClientRect()
      const border = parseFloat(getComputedStyle(card).borderTopWidth) || 0
      return {
        bottom: c.bottom - s.bottom - border,
        side: Math.min(s.left - c.left, c.right - s.right) - border,
      }
    })()`)) as { bottom: number; side: number }
    expect(Math.abs(gaps.bottom - gaps.side)).toBeLessThanOrEqual(1)
  })

  test('an error scenario offers a one-click auto-fix', async ({ page }) => {
    await gotoCompare(page)
    await expect(page.getByTestId('compare-shell')).toBeVisible()
    const card = page.getByTestId('compare-result-card-1')
    // Turning the opening mix's fixed track into a variable type puts 100% on
    // variable tracks, over the Bank of Israel ⅔ ceiling. A freshly
    // hydrated page can replace the select right after the first change, so
    // retry until the controlled value sticks instead of assuming the first
    // shot landed.
    const typeSelect = page.getByTestId('compare-track-type-1-2')
    await expect(typeSelect).toHaveValue('fixed')
    await expect(async () => {
      await typeSelect.selectOption('variable5y')
      await expect(typeSelect).toHaveValue('variable5y')
    }).toPass()
    await expect(card).toContainText('חריגה מתקרת הריבית המשתנה')

    const fix = page.getByTestId('compare-autofix-1')
    await expect(fix).toBeVisible()
    await expect(fix).toContainText('תיקון תמהיל אוטומטית')
    await fix.click()

    // The repair clears the violation and keeps the scenario priced at the
    // same shared loan (the excess moves to the fixed side).
    await expect(card).not.toContainText('חריגה מתקרת הריבית המשתנה')
    await expect(page.getByTestId('compare-metric-loan-1')).toContainText(ils(1_000_000))
    await expect(fix).toHaveCount(0)
  })

  test('a repeated track type is allowed and the variable cap still blocks', async ({ page }) => {
    await gotoCompare(page)
    const card = page.getByTestId('compare-result-card-1')
    // Scenario 1's default basket4 mix: prime / fixed / variable-indexed-5y.
    // Turning the fixed track into a second prime repeats a type, which is now
    // allowed, but every track is variable so the Bank of Israel cap applies.
    const typeSelect = page.getByTestId('compare-track-type-1-2')
    await expect(typeSelect).toHaveValue('fixed')
    await expect(async () => {
      await typeSelect.selectOption('prime')
      await expect(typeSelect).toHaveValue('prime')
    }).toPass()
    await expect(card).toContainText('חריגה מתקרת הריבית המשתנה')
    await expect(card).not.toContainText('אותו מסלול מופיע יותר מפעם אחת בתמהיל')

    // One-click repair restores a valid mix and keeps the shared loan.
    const fix = page.getByTestId('compare-autofix-1')
    await expect(fix).toBeVisible()
    await fix.click()
    await expect(card).not.toContainText('חריגה מתקרת הריבית המשתנה')
    await expect(page.getByTestId('compare-metric-loan-1')).toContainText(ils(1_000_000))
    await expect(fix).toHaveCount(0)
  })

  test('the payments tables line up across cards and fit without sideways scroll', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await gotoCompare(page)
    // Price a second mix and duplicate the first, so three cards share one row.
    await page.getByTestId('compare-preset-2-basket4').click()
    await page.getByTestId('compare-duplicate-1').click()
    await expect(page.getByTestId('compare-schedule-3')).toBeVisible()

    const tops = async (prefix: string) =>
      Promise.all(
        [1, 2, 3].map(async (n) => (await page.getByTestId(`${prefix}${n}`).boundingBox())!.y),
      )
    // Three across: every card starts at the same height.
    const cardTops = await tops('compare-result-card-')
    for (const y of cardTops) expect(Math.abs(y - cardTops[0])).toBeLessThan(2)

    // The tables are pinned to the bottom of equal-height cards, so they start at
    // the same height even when the metrics/status above them differ.
    const tableTops = await tops('compare-schedule-')
    for (const y of tableTops) expect(Math.abs(y - tableTops[0])).toBeLessThan(2)

    // Every column is visible: no table overflows its scroll box.
    for (const n of [1, 2, 3]) {
      const overflow = (await page
        .getByTestId(`compare-schedule-${n}-scroll`)
        .evaluate((node) => (node as HTMLElement).scrollWidth - (node as HTMLElement).clientWidth)) as number
      expect(overflow).toBeLessThanOrEqual(1)
    }
  })

  test('English page renders LTR with translated labels', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('site_language', 'english'))
    await gotoCompare(page)
    await expect(page.getByTestId('compare-shell')).toBeVisible()
    await expect(page.getByTestId('compare-result-card-1')).toContainText('Average monthly payment')
    await expect(page.getByTestId('compare-result-card-1')).toContainText('Recommended net income')
    const dir = (await page.evaluate('document.documentElement.dir')) as string
    expect(dir).toBe('ltr')
  })

  test('Hebrew page renders RTL', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('site_language', 'hebrew'))
    await gotoCompare(page)
    await expect(page.getByTestId('compare-shell')).toBeVisible()
    const dir = (await page.evaluate('document.documentElement.dir')) as string
    expect(dir).toBe('rtl')
  })

  test('dark theme: compare surfaces flip with the tokens', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('site_theme', 'dark'))
    await gotoCompare(page)
    await expect(page.getByTestId('compare-shell')).toBeVisible()
    const colors = (await page.evaluate(`(() => {
      const panel = document.querySelector('.compare-shared')
      return {
        background: getComputedStyle(panel).backgroundColor,
        ink: getComputedStyle(panel).color,
      }
    })()`)) as { background: string; ink: string }
    // Dark theme's --calc-paper is #16201f; the panel must not stay light.
    expect(colors.background).not.toBe('rgb(255, 253, 248)')
  })
})

/**
 * Scenario-editor layout invariants, as a list of problems (empty = sound).
 *
 * Regression guard: the editors originally reused the calculator's 5-column
 * track grid inside a ~440-610px column, where the fields' intrinsic widths
 * widened the fieldset to ~960-1040px - it spilled hundreds of pixels outside
 * its card (over the neighbouring scenario) and dragged the per-track remove
 * button with it. Fields must now stay inside their own card at every width,
 * every select must be able to show its text, and the result cards must
 * not scroll sideways.
 */
const LAYOUT_PROBLEMS = `(() => {
  const problems = []
  const doc = document.documentElement
  const overflow = doc.scrollWidth - doc.clientWidth
  if (overflow > 1) problems.push('page overflows by ' + overflow + 'px')
  const within = (inner, outer, tolerance) =>
    inner.left >= outer.left - tolerance && inner.right <= outer.right + tolerance

  // Text a field cannot show is text the browser cuts in half, and a select
  // never wraps: every option has to fit the room the field really has (its
  // 36px of inline-end padding already reserves the chevron).
  const textWidth = (element, text) => {
    const probe = document.createElement('span')
    probe.style.position = 'absolute'
    probe.style.visibility = 'hidden'
    probe.style.whiteSpace = 'pre'
    probe.style.font = getComputedStyle(element).font
    probe.textContent = text
    document.body.appendChild(probe)
    const width = probe.getBoundingClientRect().width
    probe.remove()
    return width
  }
  // Glyph advances are fractional, so rounding a select's text and its room to
  // whole pixels can flip this comparison by a hair even when nothing is cut
  // off. The failure this guard exists for was an option losing about half its
  // text (the type list at ~82px), so a couple of pixels of slack costs no
  // coverage and keeps platform font rasterisation from failing the run.
  const SLACK = 3
  const fits = (select, texts, where) => {
    const style = getComputedStyle(select)
    const room =
      select.clientWidth -
      parseFloat(style.paddingInlineStart) -
      parseFloat(style.paddingInlineEnd)
    texts.forEach((text) => {
      const needed = textWidth(select, text)
      if (needed > room + SLACK) {
        problems.push(
          where + ' needs ' + needed.toFixed(1) + 'px for "' + text + '" but has ' + room.toFixed(1) + 'px',
        )
      }
    })
  }
  // The purchase purpose is a fixed three-way pick the page prices its LTV
  // limits from, so all three options must stay readable...
  const purpose = document.querySelector('[data-testid="compare-purpose"]')
  if (purpose) {
    fits(purpose, Array.from(purpose.options).map((option) => option.text), 'purpose select')
  }
  // ...while the track type list is the calculator's fixed regulatory
  // vocabulary (longest entry wishes it had 400px), so only the chosen value
  // has to be readable.
  document.querySelectorAll('.compare-track select').forEach((select, index) => {
    if (!select.checkVisibility()) return
    const chosen = select.options[select.selectedIndex]
    fits(select, [chosen ? chosen.text : ''], 'track select ' + (index + 1))
  })

  // No sideways scrolling: the result cards must fit their grid at every
  // width the card layout is used (768px up).
  const resultsGrid = document.querySelector('.compare-results-grid')
  if (resultsGrid) {
    if (resultsGrid.scrollWidth - resultsGrid.clientWidth > 1) {
      problems.push(
        'compare results grid scrolls sideways by ' + (resultsGrid.scrollWidth - resultsGrid.clientWidth) + 'px',
      )
    }
    const gridBox = resultsGrid.getBoundingClientRect()
    resultsGrid.querySelectorAll('.compare-result-card').forEach((card, index) => {
      if (!within(card.getBoundingClientRect(), gridBox, 1)) {
        problems.push('result card ' + (index + 1) + ' spills out of the results grid')
      }
    })
  }

  document.querySelectorAll('.compare-scenario-editor').forEach((card, cardIndex) => {
    const cardBox = card.getBoundingClientRect()
    card.querySelectorAll('.mortgage-track').forEach((track, trackIndex) => {
      const where = 'card ' + (cardIndex + 1) + ' track ' + (trackIndex + 1)
      const trackBox = track.getBoundingClientRect()
      if (!within(trackBox, cardBox, 1)) {
        problems.push(where + ' sits ' + Math.round(trackBox.width) + 'px wide in a ' + Math.round(cardBox.width) + 'px card')
      }
      track.querySelectorAll('.input-wrap, .select-wrap').forEach((wrap, wrapIndex) => {
        if (!wrap.checkVisibility()) return
        const wrapBox = wrap.getBoundingClientRect()
        if (!within(wrapBox, trackBox, 1)) {
          problems.push(where + ' field ' + (wrapIndex + 1) + ' spills out of the track')
        }
        // Squeezed columns are the other half of the same failure: a field
        // narrow enough to hide its own number is as broken as one that
        // overlaps the next scenario.
        if (wrapBox.width < 96) {
          problems.push(where + ' field ' + (wrapIndex + 1) + ' is only ' + Math.round(wrapBox.width) + 'px wide')
        }
      })
      const remove = track.querySelector('.remove-track')
      const legend = track.querySelector('legend')
      if (remove && legend) {
        const a = remove.getBoundingClientRect()
        const b = legend.getBoundingClientRect()
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) {
          problems.push(where + ' remove button overlaps its legend')
        }
      }
      // The remove button belongs on the fieldset's inline-end chevron column
      // (the same spot it keeps in the calculator), above the fields - not
      // floating in the card's corner. The two-equal-column track puts the last
      // field (method, a select) on the inline-end, so its chevron is the one
      // the absolutely positioned button lines up with.
      const chevrons = Array.from(track.querySelectorAll('.select-chevron')).filter((element) => element.checkVisibility())
      const chevron = chevrons[chevrons.length - 1]
      if (remove && chevron) {
        const a = remove.getBoundingClientRect()
        const b = chevron.getBoundingClientRect()
        const delta = Math.abs(a.left + a.width / 2 - (b.left + b.width / 2))
        if (delta > 8) {
          problems.push(where + ' remove button is ' + Math.round(delta) + 'px off the chevron column')
        }
        if (a.bottom > b.top) {
          problems.push(where + ' remove button is not above the field rows')
        }
      }
      // The term slider's value bubble drops below its row; it must land in the
      // reserved strip above the preset mixes, not on top of the buttons below
      // it (the slider now sits directly above them).
      if (trackIndex === 0) {
        const bubble = card.querySelector('.compare-term-row .slider-current')
        const presets = card.querySelector('.compare-preset-list')
        if (
          bubble &&
          presets &&
          bubble.getBoundingClientRect().bottom > presets.getBoundingClientRect().top + 1
        ) {
          problems.push(where + ' slider value overlaps the preset mixes')
        }
      }
    })
  })
  return problems
})()`

/**
 * The page's fonts come from the Google Fonts CDN and swap in after first
 * paint, so a measurement taken too early reads the fallback font's metrics.
 * Those differ (the CI runner's Linux fallback is a pixel wider than a local
 * Windows render), which turned the select-fit guard into a first-paint race.
 * Wait for the swap to settle, exactly as the market-strip and chart checks do.
 */
async function measureLayout(page: Page): Promise<string[]> {
  await page.evaluate('document.fonts.ready')
  return (await page.evaluate(LAYOUT_PROBLEMS)) as string[]
}

/** Desktop widths, from the 768px results-grid switch up to the 1280px shell. */
const EDITOR_WIDTHS = [768, 900, 1024, 1160, 1280, 1600]

for (const language of ['hebrew', 'english'] as const) {
  test(`scenario editors stay inside their cards at every width - ${language}`, async ({
    page,
  }) => {
    await page.addInitScript((lang) => localStorage.setItem('site_language', lang), language)
    await gotoCompare(page)
    await expect(page.getByTestId('compare-shell')).toBeVisible()
    // Scenario 1 opens with the calculator's 3-track mix, so its remove
    // buttons render from the start - the anchoring is measured at every
    // width without adding anything.
    await expect(page.getByTestId('compare-track-remove-1-1')).toBeVisible()

    for (const width of EDITOR_WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      await expect(page.locator('html')).toHaveAttribute(
        'dir',
        language === 'hebrew' ? 'rtl' : 'ltr',
      )
      expect(await measureLayout(page), `compare layout at ${width}px`).toEqual([])
    }

    // A third scenario reflows the editor grid; re-check the invariants with the
    // extra card (the results grid never packs three across, so cards stay wide
    // enough for the payments table).
    await page.setViewportSize({ width: 1024, height: 900 })
    await page.getByTestId('compare-duplicate-1').click()
    await expect(page.getByTestId('compare-scenario-editor-3')).toBeVisible()
    expect(await measureLayout(page), 'compare layout with 3 scenarios').toEqual([])
  })
}

test('phone and tablet widths hold the same invariants', async ({ page }) => {
  // Below 768px the page swaps the results grid for the stacked card and the
  // scenario switcher; the field/select invariants still have to hold there.
  for (const language of ['hebrew', 'english'] as const) {
    await page.addInitScript((lang) => localStorage.setItem('site_language', lang), language)
    for (const width of [360, 420, 650]) {
      await page.setViewportSize({ width, height: 900 })
      await gotoCompare(page)
      await expect(page.getByTestId('compare-shell')).toBeVisible()
      expect(
        await measureLayout(page),
        `compare layout at ${width}px (${language})`,
      ).toEqual([])
    }
  }
})

test('back link returns to the calculator and flips with the reading direction', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('site_language', 'hebrew'))
  await gotoCompare(page)
  const back = page.getByTestId('compare-back')
  await expect(back).toBeVisible()
  await expect(back).toHaveAttribute('href', '/calculators')
  await expect(back).toContainText('חזרה למחשבון')

  const arrow = async () =>
    (await page.evaluate(`(() => {
      const icon = document.querySelector('.compare-back-icon')
      const link = document.querySelector('.compare-back')
      const i = icon.getBoundingClientRect()
      const l = link.getBoundingClientRect()
      return {
        transform: getComputedStyle(icon).transform,
        fromStart: i.left - l.left,
        fromEnd: l.right - i.right,
      }
    })()`)) as { transform: string; fromStart: number; fromEnd: number }

  // The arrow trails the label in reading order in both directions: on the
  // inline end in LTR (the right), mirrored to the inline end in RTL (the
  // left) by the stylesheet, so "back" points the way the layout reads.
  const rtl = await arrow()
  expect(rtl.transform).toBe('matrix(-1, 0, 0, 1, 0, 0)')
  expect(rtl.fromStart, 'RTL arrow sits at the inline end (the left)').toBeLessThan(2)

  await page.addInitScript(() => localStorage.setItem('site_language', 'english'))
  await gotoCompare(page)
  await expect(page.getByTestId('compare-back')).toContainText('Back to the mortgage calculator')
  const ltr = await arrow()
  expect(ltr.transform).toBe('none')
  expect(ltr.fromEnd, 'LTR arrow sits at the inline end (the right)').toBeLessThan(2)
})

test('English compare heading fits a 360px viewport', async ({ page }) => {
  // "Mortgage mix comparison" was the longest hero title on the site (it was
  // "Mortgage scenario comparison") and used to overhang the viewport (the
  // hero h1 is nowrap by default).
  await page.addInitScript(() => localStorage.setItem('site_language', 'english'))
  await page.setViewportSize({ width: 360, height: 800 })
  await gotoCompare(page)
  await expect(page.getByTestId('compare-shell')).toBeVisible()
  const overflow = (await page.evaluate(
    'document.documentElement.scrollWidth - document.documentElement.clientWidth',
  )) as number
  expect(overflow, 'horizontal overflow').toBeLessThanOrEqual(1)
})

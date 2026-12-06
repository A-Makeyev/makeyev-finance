# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/refinance.spec.ts >> mortgage refinance - /refinance >> the calculator action seeds the existing mortgage with the current mix
- Location: e2e/tests/ui/refinance.spec.ts:165:7

# Error details

```
Error: expect(locator).toHaveValue(expected) failed

Locator:  getByTestId('refinance-rate-1')
Expected: "5.75"
Received: "6"
Timeout:  12000ms

Call log:
  - Expect "toHaveValue" getByTestId('refinance-rate-1') with timeout 12000ms
  - waiting for getByTestId('refinance-rate-1')
    28 × locator resolved to <input value="6" inputmode="decimal" data-testid="refinance-rate-1"/>
       - unexpected value "6"

```

```yaml
- textbox "ריבית שנתית נוכחית %": "6"
```

# Test source

```ts
  81  |       'ההצעה המשתלמת ביותר',
  82  |     )
  83  | 
  84  |     // The payoff total and the new principal are results, not editor fields.
  85  |     await expect(refinance.proposedPanel).not.toContainText('סך היתרות')
  86  |     await expect(refinance.proposedPanel).not.toContainText('קרן ההלוואה החדשה')
  87  |     await expect(refinance.existingTotalBalance).toBeVisible()
  88  |     await expect(refinance.activeProposalResult).toContainText('קרן ההלוואה החדשה')
  89  | 
  90  |     // One clearly cheaper offer wins alone and earns the badge.
  91  |     await refinance.proposalTab(2).click()
  92  |     await refinance.newRate.fill('3.5')
  93  |     await expect(refinance.proposalBestBadges).toHaveCount(1)
  94  |     await expect(refinance.proposalBestBadges).toHaveAttribute(
  95  |       'data-testid',
  96  |       'refinance-proposal-result-2',
  97  |     )
  98  |   })
  99  | 
  100 |   test('hydrates without a server/client mismatch', async ({ page }) => {
  101 |     const messages: string[] = []
  102 |     page.on('console', (message) => {
  103 |       if (message.type() === 'error' || message.type() === 'warning') {
  104 |         messages.push(message.text())
  105 |       }
  106 |     })
  107 |     await page.goto('/refinance')
  108 |     await expect(new RefinancePage(page).heading).toBeVisible()
  109 |     await page.waitForFunction("document.documentElement.dataset.hydrated === 'true'")
  110 | 
  111 |     const mismatches = messages.filter((text) => /hydrat|did not match|server rendered/i.test(text))
  112 |     expect(mismatches, `console:\n${messages.join('\n')}`).toEqual([])
  113 |   })
  114 | 
  115 |   test('renders in English LTR at 360px without overflowing', async ({ page }) => {
  116 |     await page.setViewportSize({ width: 360, height: 800 })
  117 |     await page.goto('/en/refinance')
  118 |     await page.waitForFunction("document.documentElement.dataset.hydrated === 'true'")
  119 | 
  120 |     expect(await page.evaluate(() => document.documentElement.dir)).toBe('ltr')
  121 |     await expect(page.getByRole('heading', { name: 'Mortgage refinancing', level: 1 })).toBeVisible()
  122 |     const overflow = await page.evaluate(
  123 |       () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  124 |     )
  125 |     expect(overflow).toBeLessThanOrEqual(1)
  126 |   })
  127 | 
  128 |   test('is reachable from the calculator header, not only from compare', async ({ calc }) => {
  129 |     await calc.goto()
  130 |     const link = calc.page.getByTestId('open-refinance')
  131 |     await expect(link).toBeVisible()
  132 |     await link.click()
  133 |     await expect(calc.page).toHaveURL(/\/refinance$/)
  134 |   })
  135 | 
  136 |   test('the way back leads with an arrow that points back', async ({ page }) => {
  137 |     for (const [path, direction] of [
  138 |       ['/refinance', 'rtl'],
  139 |       ['/en/refinance', 'ltr'],
  140 |     ] as const) {
  141 |       await page.goto(path)
  142 |       await page.waitForFunction("document.documentElement.dataset.hydrated === 'true'")
  143 | 
  144 |       const geometry = (await page.evaluate(`(() => {
  145 |         const link = document.querySelector('[data-testid="refinance-back"]')
  146 |         const icon = link.querySelector('.compare-back-icon')
  147 |         const label = link.getBoundingClientRect()
  148 |         const arrow = icon.getBoundingClientRect()
  149 |         return {
  150 |           leads: link.firstElementChild === icon,
  151 |           mirrored: getComputedStyle(icon).transform !== 'none',
  152 |           onRight: arrow.x + arrow.width / 2 > label.x + label.width / 2,
  153 |         }
  154 |       })()`)) as { leads: boolean; mirrored: boolean; onRight: boolean }
  155 | 
  156 |       // The arrow precedes the label in reading order; in RTL that puts it on
  157 |       // the right and mirrors it to point back (right), unlike the trailing
  158 |       // arrow of the compare page's own way back.
  159 |       expect(geometry.leads).toBe(true)
  160 |       expect(geometry.mirrored).toBe(direction === 'rtl')
  161 |       expect(geometry.onRight).toBe(direction === 'rtl')
  162 |     }
  163 |   })
  164 | 
  165 |   test('the calculator action seeds the existing mortgage with the current mix', async ({
  166 |     calc,
  167 |   }) => {
  168 |     await calc.goto()
  169 |     const amount = await calc.track(1).amount().inputValue()
  170 |     const years = await calc.track(1).years().inputValue()
  171 |     const rate = await calc.track(1).rate().inputValue()
  172 | 
  173 |     await calc.page.getByTestId('open-refinance').click()
  174 |     // A live prime arriving makes the mix unsaved; leaving from the dialog must
  175 |     // still land on the seeded page.
  176 |     if (await calc.unsavedDialog.isVisible()) await calc.unsavedLeave.click()
  177 |     await expect(calc.page).toHaveURL(/\/refinance$/)
  178 | 
  179 |     const refinance = new RefinancePage(calc.page)
  180 |     await expect(refinance.balance).toHaveValue(amount)
> 181 |     await expect(refinance.rate).toHaveValue(rate)
      |                                  ^ Error: expect(locator).toHaveValue(expected) failed
  182 |     await expect(refinance.remaining).toHaveValue(String(Number(years) * 12))
  183 |   })
  184 | 
  185 |   test('the calculator nav item seeds the same existing mortgage', async ({ calc }) => {
  186 |     await calc.page.setViewportSize({ width: 1440, height: 900 })
  187 |     await calc.goto()
  188 |     const amount = await calc.track(1).amount().inputValue()
  189 | 
  190 |     const app = new WebAppPage(calc.page)
  191 |     await app.calculatorsToggle.hover()
  192 |     await app.toolLink('refinance').click()
  193 |     if (await calc.unsavedDialog.isVisible()) await calc.unsavedLeave.click()
  194 |     await expect(calc.page).toHaveURL(/\/refinance$/)
  195 | 
  196 |     const refinance = new RefinancePage(calc.page)
  197 |     await expect(refinance.balance).toHaveValue(amount)
  198 |   })
  199 | 
  200 |   test('starts below the fixed chrome and keeps the footer below the page', async ({ page }) => {
  201 |     const refinance = new RefinancePage(page)
  202 |     await refinance.goto()
  203 | 
  204 |     const nav = (await page.getByTestId('navbar').boundingBox())!
  205 |     const heading = (await refinance.heading.boundingBox())!
  206 |     expect(heading.y).toBeGreaterThanOrEqual(nav.y + nav.height)
  207 | 
  208 |     const viewport = page.viewportSize()!
  209 |     const footer = (await page.locator('footer').boundingBox())!
  210 |     expect(footer.y).toBeGreaterThanOrEqual(viewport.height - 1)
  211 |   })
  212 | 
  213 |   test('uses the same rotating select chevron as the calculator', async ({ page }) => {
  214 |     const refinance = new RefinancePage(page)
  215 |     await refinance.goto()
  216 | 
  217 |     // FlipSelect marks its wrapper open on mousedown; the chevron rotation is
  218 |     // the calculator's own CSS, not a native select arrow.
  219 |     await page.getByTestId('refinance-type-1').dispatchEvent('mousedown')
  220 |     await expect(page.locator('.select-wrap.open .select-chevron')).toHaveCount(1)
  221 |     const transform = await page
  222 |       .locator('.select-wrap.open .select-chevron')
  223 |       .evaluate((element) => getComputedStyle(element).transform)
  224 |     expect(transform).not.toBe('none')
  225 |   })
  226 | 
  227 |   test('only a resetting track asks for a reset date, and the assumption moves its payment', async ({ page }) => {
  228 |     const refinance = new RefinancePage(page)
  229 |     await refinance.goto()
  230 |     await refinance.fillExisting('100,000', '5', '120')
  231 |     await refinance.fillProposal('10', '5', '0')
  232 |     await refinance.expectReady()
  233 | 
  234 |     // A fixed track has no next reset date to record.
  235 |     await expect(refinance.nextReset).toHaveCount(0)
  236 |     const flatInterest = await refinance.existingInterest.textContent()
  237 | 
  238 |     await refinance.existingType.selectOption('variable')
  239 |     await expect(refinance.nextReset).toBeVisible()
  240 |     // With the assumption still at 0 the variable track prices flat.
  241 |     await expect(refinance.existingInterest).toHaveText(flatInterest ?? '')
  242 | 
  243 |     // A resetting variable track over 10 years resets before maturity, so a
  244 |     // +1pp assumption raises the remaining interest.
  245 |     await refinance.resetStep.fill('1')
  246 |     await expect(refinance.existingInterest).not.toHaveText(flatInterest ?? '')
  247 |   })
  248 | 
  249 |   test('keeps a missing balance unknown and hides the projection', async ({ page }) => {
  250 |     const refinance = new RefinancePage(page)
  251 |     await refinance.goto()
  252 |     await refinance.fillExisting('100,000', '6', '120')
  253 |     await refinance.fillProposal('10', '4', '2,000')
  254 |     await refinance.expectReady()
  255 | 
  256 |     await refinance.balance.fill('')
  257 | 
  258 |     await expect(refinance.results).toHaveCount(0)
  259 |     await expect(refinance.incomplete).toHaveCount(0)
  260 |   })
  261 | })
  262 | 
```
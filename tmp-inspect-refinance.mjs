import { chromium } from 'playwright'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 1400 } })
await page.goto('http://127.0.0.1:3211/refinance')
await page.waitForFunction("document.documentElement.dataset.hydrated === 'true'")
await page.getByTestId('refinance-balance-1').fill('100000')
await page.getByTestId('refinance-rate-1').fill('6')
await page.getByTestId('refinance-remaining-1').fill('120')
await page.getByTestId('refinance-new-term').fill('10')
await page.getByTestId('refinance-new-rate').fill('4')
await page.getByTestId('refinance-proposed-balloon-1').fill('30')
await page.getByTestId('refinance-results').waitFor()
await page.waitForTimeout(800)
const cards = await page.locator('.refinance-result-card').evaluateAll((elements) =>
  elements.slice(0, 2).map((element) => {
    const rect = element.getBoundingClientRect()
    return {
      title: element.querySelector('h2')?.textContent,
      height: Math.round(rect.height),
      children: Array.from(element.children).map((child) => {
        const box = child.getBoundingClientRect()
        return {
          tag: child.tagName,
          className: child.className,
          top: Math.round(box.top - rect.top),
          height: Math.round(box.height),
          text: child.textContent?.trim().slice(0, 60),
        }
      }),
    }
  }),
)
console.log(JSON.stringify(cards, null, 2))
await page.getByTestId('refinance-results').screenshot({ path: 'tmp-refinance-results.png' })
await browser.close()

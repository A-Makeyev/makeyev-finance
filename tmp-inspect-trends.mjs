import { chromium } from 'playwright'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 1400 } })
await page.goto('http://127.0.0.1:3211/compare')
await page.waitForSelector('[data-testid="compare-shell"]')
await page.waitForTimeout(1200)
const cards = await page.locator('.compare-trend').evaluateAll((elements) =>
  elements.map((element) => {
    const rect = element.getBoundingClientRect()
    const plot = element.querySelector('.compare-trend-plot')
    const plotRect = plot?.getBoundingClientRect()
    const svg = plot?.querySelector(':scope > svg')
    const svgRect = svg?.getBoundingClientRect()
    const rateList = element.querySelector('.compare-rate-mix-list')
    const legend = element.querySelector('.compare-trend-inline-legend')
    return {
      title: element.querySelector('h3')?.textContent,
      cardHeight: Math.round(rect.height),
      legendHeight: legend ? Math.round(legend.getBoundingClientRect().height) : null,
      rateListHeight: rateList ? Math.round(rateList.getBoundingClientRect().height) : null,
      plotHeight: plotRect ? Math.round(plotRect.height) : null,
      svgHeight: svgRect ? Math.round(svgRect.height) : null,
      gapBelowPlot: plotRect ? Math.round(rect.bottom - plotRect.bottom) : null,
      cardTop: Math.round(rect.top),
    }
  }),
)
console.log(JSON.stringify(cards, null, 2))
await browser.close()

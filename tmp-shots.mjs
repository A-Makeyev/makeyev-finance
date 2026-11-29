import { chromium } from '@playwright/test'
import fs from 'node:fs'

const OUT = 'C:/Users/anato/AppData/Local/Temp/opencode/shopshots'
fs.mkdirSync(OUT, { recursive: true })

const pages = [
  ['shop-he', '/shop', 'he'],
  ['shop-en', '/en/shop', 'en'],
  ['product-he', '/shop/products/stonks-only-go-up', 'he'],
  ['product-en', '/en/shop/products/stonks-only-go-up', 'en'],
  ['bag-he', '/shop/bag', 'he'],
  ['wishlist-he', '/shop/wishlist', 'he'],
]

const browser = await chromium.launch()
for (const [name, path, theme] of pages) {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 1000 },
      deviceScaleFactor: 1,
    })
    await context.addInitScript((t) => localStorage.setItem('site_theme', t), theme)
    const page = await context.newPage()
    await page.goto(`http://localhost:3200${path}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1200)
    await page.screenshot({ path: `${OUT}/${name}-${width}.png`, fullPage: width === 1440 })
    await context.close()
  }
}

// Dark theme desktop of the catalogue + product
for (const [name, path] of [
  ['shop-dark', '/shop'],
  ['product-dark', '/en/shop/products/fafo'],
]) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  await context.addInitScript(() => localStorage.setItem('site_theme', 'dark'))
  const page = await context.newPage()
  await page.goto(`http://localhost:3200${path}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${OUT}/${name}-1440.png`, fullPage: true })
  await context.close()
}

await browser.close()
console.log('done', OUT)

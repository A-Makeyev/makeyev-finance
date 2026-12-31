import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { test, expect } from '../../fixtures'
import { mockGetSessionNull } from '../../support/authMocks'
import { seedTheme } from '../../fixtures/seed'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

const LIGHT_PAGES = [
  '/',
  '/calculators',
  '/compare',
  '/refinance',
  '/eligibility',
  '/combined',
  '/rates',
  '/contact',
  '/services',
  '/articles',
  '/articles/mortgage-decisions',
  '/login',
]

const DARK_EN_PAGES = [
  '/en/calculators',
  '/en/compare',
  '/en/refinance',
  '/en/eligibility',
  '/en/rates',
  '/en/contact',
]

const MOBILE_PAGES = ['/calculators', '/compare', '/contact']

async function scan(page: Page, route: string) {
  await page.goto(route, { waitUntil: 'domcontentloaded', timeout: 45000 })
  await page
    .waitForFunction(() => document.documentElement.dataset.hydrated === 'true', null, {
      timeout: 20000,
    })
    .catch(() => {})
  await page.waitForTimeout(400)
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  return results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.map((n) => ({
      target: n.target.join(' '),
      html: n.html.slice(0, 180),
      summary: n.failureSummary,
    })),
  }))
}

test.describe('accessibility (axe)', () => {
  test.beforeEach(async ({ mockedPage }) => {
    test.setTimeout(180_000)
    await mockedPage.emulateMedia({ reducedMotion: 'reduce' })
    await mockGetSessionNull(mockedPage)
  })

  test('Hebrew light pages have no WCAG A/AA violations at desktop width', async ({
    mockedPage,
  }) => {
    await mockedPage.setViewportSize({ width: 1280, height: 900 })
    for (const route of LIGHT_PAGES) {
      const violations = await scan(mockedPage, route)
      expect(violations, `WCAG violations on ${route}: ${JSON.stringify(violations, null, 2)}`).toEqual(
        [],
      )
    }
  })

  test('English dark pages have no WCAG A/AA violations at desktop width', async ({
    mockedPage,
  }) => {
    await seedTheme(mockedPage, 'dark')
    await mockedPage.setViewportSize({ width: 1280, height: 900 })
    for (const route of DARK_EN_PAGES) {
      const violations = await scan(mockedPage, route)
      expect(violations, `WCAG violations on ${route}: ${JSON.stringify(violations, null, 2)}`).toEqual(
        [],
      )
    }
  })

  test('key pages have no WCAG A/AA violations at mobile width', async ({ mockedPage }) => {
    await mockedPage.setViewportSize({ width: 360, height: 780 })
    for (const route of MOBILE_PAGES) {
      const violations = await scan(mockedPage, route)
      expect(violations, `WCAG violations on ${route}: ${JSON.stringify(violations, null, 2)}`).toEqual(
        [],
      )
    }
  })
})

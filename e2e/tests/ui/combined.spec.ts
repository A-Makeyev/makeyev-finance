import { expect, test } from '../../fixtures'
import { CombinedPage } from '../../pages/CombinedPage'
import { mockGetSessionNull, mockGetSessionUser } from '../../support/authMocks'

/**
 * Combined-loan view: saved mixes stay separate sources, two or more are needed
 * for a combined result, and the wide table scrolls inside its own wrapper.
 */

const MIXES = [
  {
    id: 'mix-primary',
    label: 'משכנתא ראשית',
    termYears: 20,
    tracks: [
      {
        type: 'fixed',
        amountText: '600,000',
        yearsText: '20',
        rateText: '4.5',
        method: 'spitzer',
      },
      {
        type: 'prime',
        amountText: '400,000',
        yearsText: '20',
        rateText: '4.75',
        method: 'spitzer',
      },
    ],
    scenario: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
  },
  {
    id: 'mix-topup',
    label: 'הלוואה משלימה',
    termYears: 10,
    tracks: [
      {
        type: 'variableIndexed5y',
        amountText: '150,000',
        yearsText: '10',
        rateText: '3',
        resetMonths: 60,
        method: 'spitzer',
      },
    ],
    scenario: null,
    createdAt: '2026-12-05T10:00:00.000Z',
    updatedAt: '2026-12-12T10:00:00.000Z',
  },
]

async function mockMixes(page: Parameters<typeof mockGetSessionUser>[0]): Promise<void> {
  await page.route('**/api/mixes', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ mixes: MIXES, max: 4 }),
    }),
  )
}

test.describe('combined loan view', () => {
  test('signed-out visitors get the sign-in prompt', async ({ mockedPage }) => {
    await mockGetSessionNull(mockedPage)
    const combined = new CombinedPage(mockedPage)
    await combined.goto()
    await expect(combined.signIn).toBeVisible()
    await expect(combined.signIn).toHaveAttribute('href', /\/login\?next=(%2F|\/)combined$/)
  })

  test('selects two saved mixes and reconciles the combined totals', async ({ mockedPage }) => {
    await mockGetSessionUser(mockedPage)
    await mockMixes(mockedPage)
    const combined = new CombinedPage(mockedPage)
    await combined.goto()
    await combined.source('mix-primary').waitFor()

    await combined.selectSources('mix-primary')
    await expect(combined.needTwo).toBeVisible()
    await expect(combined.summary).toHaveCount(0)

    await combined.selectSources('mix-topup')
    await expect(combined.summary).toBeVisible()
    await expect(combined.firstPayment).toContainText('7,829')
    await expect(combined.totalPrincipal).toContainText('1,150,000')
    await expect(combined.totalPaid).toContainText('1,723,444')
    await expect(combined.maxTerm).toHaveText('20')
    await expect(combined.yearRow(1)).toContainText('94,109')
    await expect(combined.yearRow(20)).toContainText('76,569')
    await expect(combined.loan('mix-primary')).toContainText('משכנתא ראשית')
    await expect(combined.loan('mix-topup')).toContainText('הלוואה משלימה')
    await expect(combined.openSource('mix-primary')).toHaveAttribute(
      'href',
      '/calculators?mix=mix-primary',
    )
  })

  test('keeps RTL/LTR layout and the table inside the page on a phone', async ({ mockedPage }) => {
    await mockedPage.setViewportSize({ width: 390, height: 844 })
    await mockGetSessionUser(mockedPage)
    await mockMixes(mockedPage)
    const combined = new CombinedPage(mockedPage)

    for (const language of ['hebrew', 'english'] as const) {
      await combined.goto(language)
      await combined.source('mix-primary').waitFor()
      await combined.selectSources('mix-primary', 'mix-topup')
      await expect(combined.summary).toBeVisible()
      expect(await combined.documentDir()).toBe(language === 'hebrew' ? 'rtl' : 'ltr')
      expect(await combined.documentLang()).toBe(language === 'hebrew' ? 'he' : 'en')
      expect(await combined.pageOverflow()).toBeLessThanOrEqual(1)
      const wrapperOverflow = await combined.tableWrap.evaluate(
        (node) => node.scrollWidth - node.clientWidth,
      )
      expect(wrapperOverflow).toBeGreaterThan(0)
    }
  })
})

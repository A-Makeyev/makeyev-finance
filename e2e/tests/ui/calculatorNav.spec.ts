import { test, expect } from '../../fixtures'
import { WebAppPage } from '../../pages/WebAppPage'

for (const locale of ['he', 'en']) {
  test(`calculator menu opens from the whole label, not a redirect (${locale})`, async ({ mockedPage }) => {
    await mockedPage.setViewportSize({ width: 1440, height: 900 })
    const app = new WebAppPage(mockedPage)
    await app.goto(locale === 'he' ? '/' : '/en')
    const before = await app.calculatorsToggle.boundingBox()

    // Hover is the desktop shortcut.
    await app.calculatorsToggle.hover()
    await expect(app.calculatorsMenu).toBeVisible()
    await expect(app.toolLink('compare')).toHaveAttribute('href', locale === 'he' ? '/compare' : '/en/compare')
    await expect(app.toolLink('refinance')).toHaveAttribute('href', locale === 'he' ? '/refinance' : '/en/refinance')

    await mockedPage.keyboard.press('Escape')
    await expect(app.calculatorsMenu).toBeHidden()
    await expect(app.calculatorsToggle).toBeFocused()

    // Clicking the label is a disclosure, not a navigation to /calculators.
    await app.calculatorsToggle.click()
    await expect(app.calculatorsMenu).toBeVisible()
    await expect(mockedPage).toHaveURL(locale === 'he' ? /\/$/ : /\/en$/)

    await mockedPage.keyboard.press('Escape')
    await app.calculatorsToggle.press('ArrowDown')
    await expect(app.toolLink('calculator')).toBeFocused()
    await mockedPage.keyboard.press('Tab')
    await expect(app.toolLink('compare')).toBeFocused()

    const after = await app.calculatorsToggle.boundingBox()
    expect(after?.width).toBeCloseTo(before!.width, 0)
    expect(after?.x).toBeCloseTo(before!.x, 0)
    await app.toolLink('refinance').click()
    await expect(mockedPage).toHaveURL(/\/refinance$/)
    await expect(app.calculatorsMenu).toBeHidden()
  })
}

test('small-screen accordion shows every tool row, including eligibility', async ({ mockedPage }) => {
  await mockedPage.setViewportSize({ width: 1024, height: 900 })
  const app = new WebAppPage(mockedPage)
  await app.goto('/')
  await app.openMobileNavigation()
  await app.calculatorsToggle.hover()
  await expect(app.calculatorsMenu).toBeVisible()
  // The card animates open over 320ms; wait for the last row to land inside
  // its clipped box rather than sitting below the fold.
  await expect.poll(async () => {
    const menu = await app.calculatorsMenu.boundingBox()
    const eligibility = await app.toolLink('eligibility').boundingBox()
    if (!menu || !eligibility) return false
    return eligibility.y + eligibility.height <= menu.y + menu.height + 1
  }).toBe(true)
  await expect(app.toolLink('eligibility')).toBeVisible()
})

test('selected page is highlighted in the nav, and active tool routes light the calculators trigger', async ({ mockedPage }) => {
  const app = new WebAppPage(mockedPage)
  await app.goto('/articles')
  const active = mockedPage.getByTestId('nav-link-articles')
  await expect(active).toHaveAttribute('aria-current', 'page')
  const inactive = mockedPage.getByTestId('nav-link-services')
  await expect(inactive).not.toHaveAttribute('aria-current', 'page')
  // Selected looks the same as hovered: same accent text and full underline.
  const read = (testId: string) =>
    mockedPage.getByTestId(testId).evaluate((el) => {
      const after = getComputedStyle(el, '::after')
      const box = getComputedStyle(el)
      const contentWidth =
        el.getBoundingClientRect().width -
        parseFloat(box.paddingLeft) -
        parseFloat(box.paddingRight)
      return {
        color: box.color,
        background: after.backgroundColor,
        underlineRatio: parseFloat(after.width) / contentWidth,
      }
    })
  const activeStyle = await read('nav-link-articles')
  expect(activeStyle.underlineRatio).toBeCloseTo(1, 1)
  await inactive.hover()
  await expect.poll(async () => {
    const hovered = await read('nav-link-services')
    return (
      hovered.color === activeStyle.color &&
      hovered.background === activeStyle.background &&
      Math.abs(hovered.underlineRatio - activeStyle.underlineRatio) < 0.02
    )
  }).toBe(true)

  await app.goto('/eligibility')
  await expect(app.calculatorsToggle).toHaveAttribute('data-active', 'true')
  await app.calculatorsToggle.click()
  await expect(app.toolLink('eligibility')).toHaveAttribute('aria-current', 'page')
  await expect(app.toolLink('eligibility')).toHaveCSS('color', 'rgb(35, 170, 222)')
})

test.describe('touch calculator navigation', () => {
  test.use({ hasTouch: true })
  for (const width of [360, 768]) {
    test(`opens on tapping the label at ${width}px`, async ({ mockedPage }) => {
      await mockedPage.setViewportSize({ width, height: 900 })
      const app = new WebAppPage(mockedPage)
      await app.goto('/')
      await app.openMobileNavigation()
      await app.calculatorsToggle.tap()
      await expect(app.calculatorsMenu).toBeVisible()
      await app.expectNoHorizontalOverflow()
      // The landing page is the first row, so it stays reachable in one tap.
      await app.toolLink('calculator').tap()
      await expect(mockedPage).toHaveURL(/\/calculators$/)
      await expect(app.calculatorsMenu).toBeHidden()
    })
  }
})

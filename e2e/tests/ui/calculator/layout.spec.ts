import { test } from '../../../fixtures'
import { CalculatorLayoutPage } from '../../../pages/CalculatorLayoutPage'
import { seedLanguage, seedTheme } from '../../../fixtures/seed'

test('accepts a negative market-margin discount', async ({ calc }) => {
  await calc.goto()
  await new CalculatorLayoutPage(calc.page).expectNegativeMarginAccepted()
})

for (const language of ['hebrew', 'english'] as const) {
  test(`loads a published reference mix: ${language}`, async ({ calc }) => {
    await seedLanguage(calc.page, language)
    await calc.goto()
    const layout = new CalculatorLayoutPage(calc.page)
    await layout.loadReferenceMix('mix-2700k')
    await layout.expectReferenceMixLoaded([
      { amount: '1,100,000', years: '30' },
      { amount: '500,000', years: '30' },
      { amount: '1,100,000', years: '30' },
    ])
  })
}

for (const language of ['hebrew', 'english'] as const) {
  test(`sample quote confirm actions align and cancel is a button: ${language}`, async ({
    calc,
  }) => {
    await seedLanguage(calc.page, language)
    await calc.goto()
    await calc.page.setViewportSize({ width: 400, height: 900 })
    const layout = new CalculatorLayoutPage(calc.page)
    await layout.openFirstSampleConfirm()
    await layout.expectSampleConfirmActionsAligned()
  })
}

for (const language of ['hebrew', 'english'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`sample cards and track layout: ${language}, ${theme}`, async ({ calc }, testInfo) => {
      await seedLanguage(calc.page, language)
      await seedTheme(calc.page, theme)
      await calc.goto()
      const layout = new CalculatorLayoutPage(calc.page)
      await layout.expectMarginDirection()
      await layout.openSamples()
      await layout.openReferenceMixes()
      for (const width of [1440, 800, 360]) {
        await calc.page.setViewportSize({ width, height: 1000 })
        await layout.expectAlignedSamples()
        await layout.expectAlignedReferenceMixes()
        await layout.expectNoPageOverflow()
        if (width === 1440) await layout.expectMethodLastInFirstRow()
        const path = testInfo.outputPath(`layout-${width}.png`)
        await layout.screenshot(path)
        await testInfo.attach(`layout-${width}`, { path, contentType: 'image/png' })
      }
    })
  }
}

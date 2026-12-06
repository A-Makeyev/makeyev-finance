# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/theme.spec.ts >> theme toggle >> the password-reset panel uses the theme roles, not raw colours
- Location: e2e/tests/ui/theme.spec.ts:457:7

# Error details

```
Error: expect(received).toBeLessThan(expected)

Expected: < 80
Received:   9.019610125490137e+21
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]:
    - generic "מדדי מחירים" [ref=e3]:
      - generic [ref=e5]:
        - generic [ref=e6]: מדד המחירים לצרכן
        - generic [ref=e9]: מדד תשומה בבנייה למגורים
        - generic [ref=e12]: מדד תשומה בבנייה למבני מסחר ומשרדים
    - generic "מחירי שוק" [ref=e15]:
      - generic [ref=e17]:
        - generic [ref=e18]:
          - generic [ref=e19]: TA-35
          - generic [ref=e20]:
            - generic [ref=e21]: 4,190.95
            - generic [ref=e22]: "-0.05% ⭣"
          - generic [ref=e23]: "TA-35: 4,190.95 (-0.05%) · רמת המדד בנקודות"
        - generic [ref=e24]:
          - generic [ref=e25]: GOLD
          - generic [ref=e26]:
            - generic [ref=e27]: $3,783.30
            - generic [ref=e28]: +0.33% ⭡
          - generic [ref=e29]: "GOLD: $3,783.30 (+0.33%) · חוזה עתידי (COMEX)"
        - generic [ref=e30]:
          - generic [ref=e31]: USD/ILS
          - generic [ref=e32]:
            - generic [ref=e33]: ₪3.2856
            - generic [ref=e34]: +0.58% ⭡
          - generic [ref=e35]: "USD/ILS: ₪3.2856 (+0.58%)"
    - navigation [ref=e36]:
      - checkbox
      - link "ראשי" [ref=e38] [cursor=pointer]:
        - /url: /
      - generic [ref=e39]:
        - list [ref=e40]:
          - listitem [ref=e41]:
            - link "ראשי" [ref=e42] [cursor=pointer]:
              - /url: /
          - listitem [ref=e43]:
            - link "השירות שלנו" [ref=e44] [cursor=pointer]:
              - /url: /services
          - listitem [ref=e45]:
            - button "כלי משכנתא" [ref=e46] [cursor=pointer]
          - listitem [ref=e50]:
            - link "מאמרים" [ref=e51] [cursor=pointer]:
              - /url: /articles
          - listitem [ref=e52]:
            - link "חנות" [ref=e53] [cursor=pointer]:
              - /url: /shop
          - listitem [ref=e54]:
            - link "צרו קשר" [ref=e55] [cursor=pointer]:
              - /url: /contact
          - generic [ref=e56]:
            - listitem [ref=e57]:
              - link [ref=e58] [cursor=pointer]:
                - /url: tel:0527729974
            - listitem [ref=e61]:
              - link [ref=e62] [cursor=pointer]:
                - /url: https://wa.me/972527729974?text=What's%20up%3F
            - listitem [ref=e65]:
              - link [ref=e66] [cursor=pointer]:
                - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
            - listitem [ref=e69]:
              - link [ref=e70] [cursor=pointer]:
                - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - list [ref=e73]:
          - listitem [ref=e74]:
            - link "מועדפים" [ref=e75] [cursor=pointer]:
              - /url: /shop/wishlist
            - link "עגלה" [ref=e78] [cursor=pointer]:
              - /url: /shop/bag
          - listitem [ref=e83]:
            - button "החשבון" [ref=e85] [cursor=pointer]
    - main [ref=e89]:
      - main [ref=e90]:
        - generic [ref=e91]:
          - heading "איפוס סיסמה" [level=1] [ref=e92]
          - generic [ref=e93]:
            - paragraph [ref=e94]: נשלח לכם קוד בן 4 ספרות לכתובת הדוא״ל לאיפוס הסיסמה
            - generic [ref=e95]:
              - generic [ref=e96]:
                - generic [ref=e97]: כתובת דוא״ל
                - textbox "כתובת דוא״ל" [ref=e98]
              - button "שליחת הקוד" [ref=e99] [cursor=pointer]
              - button "חזרה להתחברות" [ref=e101] [cursor=pointer]
  - alert [ref=e102]
```

# Test source

```ts
  379 |     expect(alphaOf(darkTopBg)).toBe(topAlpha)
  380 |     // Same light items on the shared dark top, in dark mode too, with the
  381 |     // transparent logo - and they STAY light scrolled, because the dark
  382 |     // theme's scrolled slab is ink as well.
  383 |     expect(darkLink).toBe(lightLink)
  384 |     expect(darkLogo).toBe('/images/Logo-T.png')
  385 |     expect(darkScrolledLogo).toBe(darkLogo)
  386 |     // Both scrolled slabs are denser than the shared top, in either theme: that
  387 |     // is the scroll change itself.
  388 |     expect(darkScrolledAlpha).toBeLessThan(1)
  389 |     expect(darkScrolledAlpha).toBeGreaterThan(topAlpha)
  390 |     expect(darkScrolledBg).not.toBe(darkTopBg)
  391 |     expect(lightScrolledBg).not.toBe(lightTopBg)
  392 |     // Dark needs more of its own tint than light: dark glass over a dark page
  393 |     // is legible mainly by its own tint.
  394 |     expect(darkScrolledAlpha).toBeGreaterThan(lightScrolledAlpha)
  395 |     for (const channel of channelsOf(darkScrolledBg)) expect(channel).toBeLessThan(80)
  396 |     // The tint is the ONLY scroll-dependent chrome value: the blur, the sheen
  397 |     // and the edge are identical at the top and scrolled, in either mode.
  398 |     const [lightScrolledBackdrop, , , , lightScrolledSheen, lightScrolledEdge] =
  399 |       light.scrolled['/'].split('|')
  400 |     const [darkScrolledBackdrop, , , , darkScrolledSheen, darkScrolledEdge] =
  401 |       dark.scrolled['/'].split('|')
  402 |     for (const [where, backdrop, sheen, edge] of [
  403 |       ['light scrolled', lightScrolledBackdrop, lightScrolledSheen, lightScrolledEdge],
  404 |       ['dark scrolled', darkScrolledBackdrop, darkScrolledSheen, darkScrolledEdge],
  405 |     ] as const) {
  406 |       expect(backdrop, `${where} blur`).toBe(lightBackdrop)
  407 |       expect(sheen, `${where} sheen`).toBe(lightSheen)
  408 |       expect(edge, `${where} edge`).toBe(lightEdge)
  409 |     }
  410 |     expect(darkSheen).toContain('linear-gradient')
  411 |     expect(darkEdge).toContain('inset')
  412 |   })
  413 | 
  414 |   test('dark text stays legible on the dark surfaces (contrast)', async ({ page }) => {
  415 |     await page.goto('/calculators')
  416 |     await toggleTheme(page)
  417 | 
  418 |     // WCAG-style contrast against the nearest painted ancestor background.
  419 |     // These are the roles most likely to be picked wrong in a future edit:
  420 |     // body copy, the muted disclaimer and the regulatory note.
  421 |     const ratios = (await page.evaluate(`(() => {
  422 |       function lum(colour) {
  423 |         const channels = colour.match(/[\\d.]+/g).slice(0, 3).map(Number).map((value) => {
  424 |           const v = value / 255
  425 |           return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  426 |         })
  427 |         return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
  428 |       }
  429 |       function ratio(fg, bg) {
  430 |         const a = lum(fg)
  431 |         const b = lum(bg)
  432 |         return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  433 |       }
  434 |       function backgroundOf(el) {
  435 |         let node = el
  436 |         while (node) {
  437 |           const colour = getComputedStyle(node).backgroundColor
  438 |           if (colour && colour !== 'rgba(0, 0, 0, 0)' && colour !== 'transparent') return colour
  439 |           node = node.parentElement
  440 |         }
  441 |         return 'rgb(255, 255, 255)'
  442 |       }
  443 |       const out = {}
  444 |       for (const selector of ['p', '.disclaimer', '.regulatory-note', '.input-wrap span']) {
  445 |         const el = document.querySelector(selector)
  446 |         if (el) out[selector] = ratio(getComputedStyle(el).color, backgroundOf(el))
  447 |       }
  448 |       return out
  449 |     })()`)) as Record<string, number>
  450 | 
  451 |     expect(Object.keys(ratios).length).toBeGreaterThan(2)
  452 |     for (const [selector, value] of Object.entries(ratios)) {
  453 |       expect(value, `${selector} contrast in dark mode`).toBeGreaterThanOrEqual(4.5)
  454 |     }
  455 |   })
  456 | 
  457 |   test('the password-reset panel uses the theme roles, not raw colours', async ({ page }) => {
  458 |     await page.goto('/login')
  459 |     await toggleTheme(page)
  460 |     expect(await themeAttr(page)).toBe('dark')
  461 | 
  462 |     await page.getByTestId('auth-forgot').click()
  463 |     await expect(page.getByTestId('auth-forgot-panel')).toBeVisible()
  464 | 
  465 |     const panel = (await page.evaluate(`(() => {
  466 |       const field = document.querySelector('[data-testid="auth-email"]')
  467 |       const card = document.querySelector('[data-testid="auth-forgot-panel"]')
  468 |       const hint = card.querySelector('p')
  469 |       return {
  470 |         bg: getComputedStyle(field).backgroundColor,
  471 |         ink: getComputedStyle(field).color,
  472 |         cardBg: getComputedStyle(card.parentElement).backgroundColor,
  473 |         hintInk: getComputedStyle(hint).color,
  474 |       }
  475 |     })()`)) as { bg: string; ink: string; cardBg: string; hintInk: string }
  476 | 
  477 |     // Dark surface, light text: the same roles as the rest of the app.
  478 |     for (const channel of channelsOf(panel.bg)) expect(channel).toBeLessThan(80)
> 479 |     for (const channel of channelsOf(panel.cardBg)) expect(channel).toBeLessThan(80)
      |                                                                     ^ Error: expect(received).toBeLessThan(expected)
  480 |     for (const channel of channelsOf(panel.ink)) expect(channel).toBeGreaterThan(150)
  481 |     for (const channel of channelsOf(panel.hintInk)) expect(channel).toBeGreaterThan(100)
  482 |   })
  483 | 
  484 |   test('the auth card edge is a light line in both themes', async ({ page }) => {
  485 |     const border = () =>
  486 |       page.evaluate(`(() => {
  487 |         const cs = getComputedStyle(document.querySelector('.auth-card'))
  488 |         return cs.borderTopColor
  489 |       })()`) as Promise<string>
  490 | 
  491 |     const rgba = (value: string): number[] =>
  492 |       value.replace(/[^0-9.,]/g, '').split(',').map(Number)
  493 | 
  494 |     await page.goto('/login')
  495 |     const light = rgba(await border())
  496 |     // Light mode: a soft ink hairline, not the heavy --line-soft outline.
  497 |     expect(light[3]).toBeLessThan(0.25)
  498 | 
  499 |     await toggleTheme(page)
  500 |     expect(await themeAttr(page)).toBe('dark')
  501 |     const dark = rgba(await border())
  502 |     // Dark mode: a visibly light edge on the dark card.
  503 |     for (const channel of dark.slice(0, 3)) expect(channel).toBeGreaterThan(150)
  504 |     expect(dark[3]).toBeGreaterThan(0.3)
  505 |   })
  506 | 
  507 |   test('toggling from the account menu works with the mobile panel open', async ({ page }) => {
  508 |     await page.setViewportSize({ width: 390, height: 844 })
  509 |     await page.goto('/')
  510 | 
  511 |     const nav = page.getByTestId('navbar')
  512 |     await page.getByTestId('hamburger').click()
  513 |     await expect(nav).toHaveAttribute('data-menu-open', 'true')
  514 | 
  515 |     await toggleTheme(page)
  516 |     expect(await themeAttr(page)).toBe('dark')
  517 |   })
  518 | 
  519 |   test('the control row still fits 360px', async ({ page }) => {
  520 |     await page.setViewportSize({ width: 360, height: 800 })
  521 |     await page.goto('/')
  522 |     await page.getByTestId('hamburger').click()
  523 | 
  524 |     // The row holds the account trigger alone now (the language switch moved
  525 |     // into the account menu), and it must stay inside the narrowest supported
  526 |     // width.
  527 |     const box = await page.getByTestId('nav-avatar').boundingBox()
  528 |     expect(box).not.toBeNull()
  529 |     if (box) {
  530 |       expect(box.x).toBeGreaterThanOrEqual(0)
  531 |       expect(box.x + box.width).toBeLessThanOrEqual(360)
  532 |     }
  533 |     const row = (await page.getByTestId('nav-bar-controls').boundingBox())!
  534 |     expect(row.x).toBeGreaterThanOrEqual(0)
  535 |     expect(row.x + row.width).toBeLessThanOrEqual(360)
  536 |   })
  537 | 
  538 |   test('a dark-preferring visitor lands dark without touching the toggle', async ({ browser }) => {
  539 |     const context = await browser.newContext({ colorScheme: 'dark' })
  540 |     const page = await context.newPage()
  541 |     await page.goto('/')
  542 | 
  543 |     expect(await themeAttr(page)).toBe('dark')
  544 |     // Still no stored choice: the OS preference is a fallback, not a decision.
  545 |     expect(await page.evaluate(`localStorage.getItem('${STORAGE_KEY}')`)).toBeNull()
  546 | 
  547 |     await context.close()
  548 |   })
  549 | })
  550 | 
```
# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/shop.spec.ts >> saves a design to the wishlist and shows it on the wishlist page
- Location: e2e/tests/ui/shop.spec.ts:212:5

# Error details

```
TimeoutError: locator.click: Timeout 15000ms exceeded.
Call log:
  - waiting for getByTestId('shop-card').first().getByTestId('shop-wishlist-toggle')
    - locator resolved to <button type="button" data-saved="true" aria-pressed="true" aria-label="הסרה מהמועדפים" data-testid="shop-wishlist-toggle" class="pointer-events-auto ms-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-soft/90 text-ink shadow-sm backdrop-blur transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-product">…</button>
  - attempting click action
    2 × waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <div class="fixed inset-0 z-[2000] bg-[rgba(15,15,15,0.5)] backdrop-blur-[5px]"></div> intercepts pointer events
    - retrying click action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <div class="fixed inset-0 z-[2000] bg-[rgba(15,15,15,0.5)] backdrop-blur-[5px]"></div> intercepts pointer events
    - retrying click action
      - waiting 100ms
    - waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - <div dir="rtl" role="dialog" tabindex="-1" id="radix-_r_1d_" data-state="open" data-testid="shop-wishlist-price-alert-modal" class="fixed left-1/2 top-1/2 z-[2001] max-h-[85vh] w-[92vw] max-w-[500px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overflow-x-hidden rounded-[5px] border-2 bg-surface-card shadow-[0_5px_5px_0_rgba(15,15,15,0.5)] data-[state=open]:animate-[app-modal-pop-in_300ms_cubic-bezier(0.34,1.3,0.64,1)_forwards] data-[state=closed]:animate-[app-modal-pop-out_150ms_ease-in_forwa…>…</div> intercepts pointer events
  7 × retrying click action
      - waiting 500ms
      - waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <div class="fixed inset-0 z-[2000] bg-[rgba(15,15,15,0.5)] backdrop-blur-[5px]"></div> intercepts pointer events
    - retrying click action
      - waiting 500ms
      - waiting for element to be visible, enabled and stable
      - element is not stable
  - retrying click action
    - waiting 500ms
    - waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - <div class="fixed inset-0 z-[2000] bg-[rgba(15,15,15,0.5)] backdrop-blur-[5px]"></div> intercepts pointer events
  - retrying click action
    - waiting 500ms

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - alert [ref=e2]: מועדפים
  - generic [ref=e3]:
    - generic "מדדי מחירים" [ref=e4]:
      - generic [ref=e6]:
        - link "מדד המחירים לצרכן 106 hiddentext שינוי חודשי ⭡ 0.4%+ שינוי שנתי ⭡ 3.5%+ מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי" [ref=e7] [cursor=pointer]:
          - /url: https://google.com/search?q=מדד+המחירים+לצרכן
          - text: מדד המחירים לצרכן 106
          - generic: hiddentext
          - generic [ref=e8]: שינוי חודשי
          - text: ⭡ 0.4%+
          - generic [ref=e9]: שינוי שנתי
          - text: ⭡ 3.5%+
          - generic [ref=e10]: מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי
        - link "מדד תשומה בבנייה למגורים 106 hiddentext שינוי חודשי ⭡ 0.4%+ שינוי שנתי ⭡ 3.5%+ מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא" [ref=e11] [cursor=pointer]:
          - /url: https://google.com/search?q=תשומה+בבניין+מגורים
          - text: מדד תשומה בבנייה למגורים 106
          - generic: hiddentext
          - generic [ref=e12]: שינוי חודשי
          - text: ⭡ 0.4%+
          - generic [ref=e13]: שינוי שנתי
          - text: ⭡ 3.5%+
          - generic [ref=e14]: מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא
        - link "מדד תשומה בבנייה למבני מסחר ומשרדים 106 hiddentext שינוי חודשי ⭡ 0.4%+ שינוי שנתי ⭡ 3.5%+ מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא" [ref=e15] [cursor=pointer]:
          - /url: https://google.com/search?q=תשומה+בבניין+מסחר+ומשרדים
          - text: מדד תשומה בבנייה למבני מסחר ומשרדים 106
          - generic: hiddentext
          - generic [ref=e16]: שינוי חודשי
          - text: ⭡ 0.4%+
          - generic [ref=e17]: שינוי שנתי
          - text: ⭡ 3.5%+
          - generic [ref=e18]: מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא
    - generic "מחירי שוק" [ref=e19]:
      - generic [ref=e21]:
        - generic [ref=e22]:
          - generic [ref=e23]: TA-35
          - generic [ref=e24]:
            - generic [ref=e25]: 4,219.41
            - generic [ref=e26]: "-0.23% ⭣"
          - generic [ref=e27]: "TA-35: 4,219.41 (-0.23%) · רמת המדד בנקודות"
        - generic [ref=e28]:
          - generic [ref=e29]: GOLD
          - generic [ref=e30]:
            - generic [ref=e31]: $3,642.10
            - generic [ref=e32]: "-2.57% ⭣"
          - generic [ref=e33]: "GOLD: $3,642.10 (-2.57%) · חוזה עתידי (COMEX)"
        - generic [ref=e34]:
          - generic [ref=e35]: USD/ILS
          - generic [ref=e36]:
            - generic [ref=e37]: ₪3.3787
            - generic [ref=e38]: +0.66% ⭡
          - generic [ref=e39]: "USD/ILS: ₪3.3787 (+0.66%)"
    - navigation [ref=e40]:
      - checkbox
      - link "ראשי" [ref=e42] [cursor=pointer]:
        - /url: /
      - generic [ref=e43]:
        - list [ref=e44]:
          - listitem [ref=e45]:
            - link "ראשי" [ref=e46] [cursor=pointer]:
              - /url: /
          - listitem [ref=e47]:
            - link "השירות שלנו" [ref=e48] [cursor=pointer]:
              - /url: /services
          - listitem [ref=e49]:
            - button "כלי משכנתא" [ref=e50] [cursor=pointer]
          - listitem [ref=e54]:
            - link "מאמרים" [ref=e55] [cursor=pointer]:
              - /url: /articles
          - listitem [ref=e56]:
            - link "חנות" [ref=e57] [cursor=pointer]:
              - /url: /shop
          - listitem [ref=e58]:
            - link "צרו קשר" [ref=e59] [cursor=pointer]:
              - /url: /contact
          - generic [ref=e60]:
            - listitem [ref=e61]:
              - link [ref=e62] [cursor=pointer]:
                - /url: tel:0527729974
            - listitem [ref=e65]:
              - link [ref=e66] [cursor=pointer]:
                - /url: https://wa.me/972527729974?text=What's%20up%3F
            - listitem [ref=e69]:
              - link [ref=e70] [cursor=pointer]:
                - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
            - listitem [ref=e73]:
              - link [ref=e74] [cursor=pointer]:
                - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - list [ref=e77]:
          - listitem [ref=e78]:
            - link "מועדפים" [ref=e79] [cursor=pointer]:
              - /url: /shop/wishlist
              - generic [ref=e82]: "1"
            - button "עגלה" [ref=e83] [cursor=pointer]
          - listitem [ref=e88]:
            - button "החשבון" [ref=e90] [cursor=pointer]
    - main [ref=e94]:
      - main [ref=e95]:
        - generic [ref=e96]:
          - link "חזרה לחנות" [ref=e98] [cursor=pointer]:
            - /url: /shop
          - heading "מועדפים" [level=1] [ref=e102]
          - list [ref=e103]:
            - listitem [ref=e104]:
              - article [ref=e105]:
                - generic [ref=e106]:
                  - img "Bought the Dip" [ref=e107]
                  - button "הסרה מהמועדפים" [pressed] [ref=e108] [cursor=pointer]
                - generic [ref=e111]:
                  - heading "Bought the Dip" [level=3] [ref=e112]
                  - paragraph [ref=e113]:
                    - generic [ref=e114]: אפור פחם
                    - generic [aria-hidden] [ref=e116]: ·
                    - generic [ref=e117]: בגהולדרים
                  - paragraph [ref=e118]:
                    - generic [ref=e130]: אין דירוגים עדיין
                  - paragraph [ref=e131]: ‏129 ‏₪
                  - generic [ref=e132]: לצפייה במוצר
                - link "מעבר לעיצוב Bought the Dip" [ref=e135] [cursor=pointer]:
                  - /url: /shop/products/bought-the-dip
    - contentinfo [ref=e136]:
      - generic [ref=e137]:
        - generic [ref=e138]: makeyev finance © 2026
        - generic [ref=e139]:
          - paragraph [ref=e140]:
            - link "ראשי" [ref=e141] [cursor=pointer]:
              - /url: /
          - text: ·
          - paragraph [ref=e142]:
            - link "השירות שלנו" [ref=e143] [cursor=pointer]:
              - /url: /services
          - text: ·
          - paragraph [ref=e144]:
            - link "מחשבון משכנתא" [ref=e145] [cursor=pointer]:
              - /url: /calculators
          - text: ·
          - paragraph [ref=e146]:
            - link "מאמרים" [ref=e147] [cursor=pointer]:
              - /url: /articles
          - text: ·
          - paragraph [ref=e148]:
            - link "צרו קשר" [ref=e149] [cursor=pointer]:
              - /url: /contact
      - generic [ref=e150]:
        - link [ref=e151] [cursor=pointer]:
          - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - link [ref=e154] [cursor=pointer]:
          - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
        - link [ref=e157] [cursor=pointer]:
          - /url: https://wa.me/972527729974?text=What's%20up%3F
        - link [ref=e160] [cursor=pointer]:
          - /url: tel:0527729974
  - dialog [ref=e164]:
    - button "close" [active] [ref=e165] [cursor=pointer]: ×
    - paragraph [ref=e166]: "התראות מחיר: התראות מחיר לא זמינות כרגע."
```

# Test source

```ts
  129 |   await expect(green).toHaveAttribute('aria-pressed', 'true')
  130 |   await expect(shop.card).toHaveCount(5)
  131 |   await expect(shop.cardByDesign('bear-annihilator')).toBeVisible()
  132 |   await expect(shop.filterTheme('bulls-bears')).toHaveText('Bulls & Bears')
  133 |   await expect(shop.filters).toContainText('Filter designs')
  134 | })
  135 | 
  136 | test('keeps the site navigation readable on the light shop pages', async ({ mockedPage }) => {
  137 |   await mockedPage.setViewportSize({ width: 1440, height: 900 })
  138 |   await mockedPage.addInitScript(() => localStorage.setItem('site_theme', 'light'))
  139 |   const shop = new ShopPage(mockedPage)
  140 |   await shop.goto('/shop')
  141 | 
  142 |   // The shop opens on the plain page surface, not a dark hero, so the bar has
  143 |   // to start in its solid state; the transparent top would paint white links
  144 |   // on near-white. Both the class and the rendered ink are checked.
  145 |   await expect(mockedPage.getByTestId('navbar')).toHaveClass(/navbar-scrolling/)
  146 |   const color = await mockedPage
  147 |     .getByTestId('nav-link-shop')
  148 |     .evaluate((node) => getComputedStyle(node).color)
  149 |   expect(color).toBe('rgb(15, 15, 15)')
  150 | })
  151 | 
  152 | test('keeps the catalogue and product detail contained in both directions', async ({
  153 |   mockedPage,
  154 | }) => {
  155 |   for (const width of [360, 768, 1440]) {
  156 |     for (const locale of ['he', 'en']) {
  157 |       for (const theme of ['light', 'dark']) {
  158 |         await mockedPage.setViewportSize({ width, height: 900 })
  159 |         await mockedPage.addInitScript(value => localStorage.setItem('site_theme', value), theme)
  160 |         const shop = new ShopPage(mockedPage)
  161 | 
  162 |         await shop.goto(`${locale === 'en' ? '/en' : ''}/shop`)
  163 |         await expect(shop.hero).toBeVisible()
  164 |         await expect(shop.heading).toHaveText(
  165 |           locale === 'en' ? 'Wear the market' : 'תלבשו את השוק',
  166 |         )
  167 |         await shop.expectLayout(locale === 'en' ? 'ltr' : 'rtl')
  168 | 
  169 |         await shop.goto(`${locale === 'en' ? '/en' : ''}/shop/products/bought-the-dip`)
  170 |         await expect(shop.product).toBeVisible()
  171 |         await expect(shop.heading).toHaveText('Bought the Dip')
  172 |         await expect(shop.price).toBeVisible()
  173 |         // The chart and the policy are the widest new content on the page.
  174 |         await shop.toggleDetail(shop.sizeGuide)
  175 |         await expect(shop.sizeGuideRow('XXL')).toBeVisible()
  176 |         await shop.toggleDetail(shop.detail('returns'))
  177 |         await expect(shop.detail('returns')).toBeVisible()
  178 |         await shop.expectLayout(locale === 'en' ? 'ltr' : 'rtl')
  179 |       }
  180 |     }
  181 |   }
  182 | })
  183 | 
  184 | test('opens a real size chart, shipping estimate and returns policy', async ({ mockedPage }) => {
  185 |   const shop = new ShopPage(mockedPage)
  186 |   await shop.goto('/shop/products/bought-the-dip')
  187 | 
  188 |   // Closed until asked, then opened with the keyboard like any native details.
  189 |   await expect(shop.sizeGuideRow('M')).not.toBeVisible()
  190 |   await shop.toggleDetail(shop.sizeGuide)
  191 |   await expect(shop.sizeGuideRow('M')).toBeVisible()
  192 |   await expect(shop.sizeGuideRow('M')).toContainText('51')
  193 |   await expect(shop.sizeGuideRow('M')).toContainText('ס״מ')
  194 |   await expect(shop.sizeGuideRow('XXL')).toContainText('66')
  195 |   await expect(shop.sizeGuide).toContainText('גזרה רגילה')
  196 | 
  197 |   await shop.toggleDetail(shop.detail('shipping'))
  198 |   await expect(shop.detail('shipping')).toContainText('3-7')
  199 | 
  200 |   await shop.toggleDetail(shop.detail('returns'))
  201 |   await expect(shop.detail('returns')).toContainText('14 ימים')
  202 |   await expect(shop.detail('returns')).toContainText('דמי ביטול')
  203 | 
  204 |   // The English page carries its own copy and the same chart.
  205 |   await shop.goto('/en/shop/products/bought-the-dip')
  206 |   await shop.toggleDetail(shop.sizeGuide)
  207 |   await expect(shop.sizeGuideRow('M')).toContainText('51')
  208 |   await expect(shop.sizeGuideRow('M')).toContainText('cm')
  209 |   await expect(shop.sizeGuide).toContainText('Chest width')
  210 | })
  211 | 
  212 | test('saves a design to the wishlist and shows it on the wishlist page', async ({
  213 |   mockedPage,
  214 | }) => {
  215 |   const shop = new ShopPage(mockedPage)
  216 |   await shop.goto('/shop/products/bought-the-dip')
  217 | 
  218 |   await expect(shop.wishlistToggle).toHaveAttribute('data-saved', 'false')
  219 |   await shop.wishlistToggle.click()
  220 |   await expect(shop.wishlistToggle).toHaveAttribute('data-saved', 'true')
  221 | 
  222 |   await shop.wishlistLink.click()
  223 |   await expect(mockedPage).toHaveURL(/\/shop\/wishlist$/)
  224 |   await expect(shop.wishlistTitle).toBeVisible()
  225 |   await expect(shop.card).toHaveCount(1)
  226 |   await expect(shop.cardByDesign('bought-the-dip')).toContainText('Bought the Dip')
  227 | 
  228 |   // Removing the last saved design falls back to the empty state.
> 229 |   await shop.cardWishlistToggle.click()
      |                                 ^ TimeoutError: locator.click: Timeout 15000ms exceeded.
  230 |   await expect(shop.wishlistEmpty).toBeVisible()
  231 | })
  232 | 
  233 | test('opens an empty bag drawer and an empty bag page', async ({ mockedPage }) => {
  234 |   const shop = new ShopPage(mockedPage)
  235 |   await shop.goto()
  236 | 
  237 |   await shop.openBag()
  238 |   await expect(shop.bagDrawer).toBeVisible()
  239 |   await expect(shop.bagDrawer).toContainText('העגלה ריקה')
  240 |   await shop.bagClose.click()
  241 |   await expect(shop.bagDrawer).toHaveCount(0)
  242 | 
  243 |   await shop.goto('/shop/bag')
  244 |   await expect(shop.bagTitle).toHaveText('העגלה שלכם')
  245 |   await expect(shop.bagEmpty).toBeVisible()
  246 | })
  247 | 
  248 | test('requires a delivery address before starting PayPal', async ({ mockedPage }) => {
  249 |   const shop = new ShopPage(mockedPage)
  250 |   await shop.seedBag([{ productId: 'bought-the-dip', size: 'M', quantity: 1 }])
  251 |   const captured: {
  252 |     body: { checkout?: { email?: string; address?: { postalCode?: string } } } | null
  253 |   } = { body: null }
  254 |   await mockedPage.route('**/api/shop/orders', async (route) => {
  255 |     captured.body = route.request().postDataJSON()
  256 |     await route.fulfill({
  257 |       contentType: 'application/json',
  258 |       status: 409,
  259 |       body: JSON.stringify({ ok: false, error: 'sold_out', sizes: ['M'] }),
  260 |     })
  261 |   })
  262 | 
  263 |   await shop.goto('/shop/bag')
  264 |   await expect(shop.checkoutForm).toBeVisible()
  265 |   // The email follows the page direction; a hard-coded dir="ltr" put Hebrew
  266 |   // typing at the wrong edge.
  267 |   await expect(shop.checkoutEmail).not.toHaveAttribute('dir')
  268 | 
  269 |   // The browser checks before any network call, so an empty address never
  270 |   // reaches PayPal and the buyer sees what is missing.
  271 |   await shop.bagCheckout.click()
  272 |   await expect(shop.checkoutError).toBeVisible()
  273 |   expect(captured.body).toBeNull()
  274 | 
  275 |   await shop.checkoutEmail.fill('buyer@example.com')
  276 |   await shop.checkoutFullName.fill('Dana Levi')
  277 |   await shop.checkoutPhone.fill('050-123-4567')
  278 |   await shop.checkoutStreet.fill('Herzl 1')
  279 |   await shop.checkoutApartment.fill('Apt 2')
  280 |   await shop.checkoutCity.fill('Tel Aviv')
  281 |   await shop.checkoutPostalCode.fill('6100000')
  282 |   await shop.bagCheckout.click()
  283 | 
  284 |   await expect(shop.bagError).toContainText('M')
  285 |   expect(captured.body?.checkout?.email).toBe('buyer@example.com')
  286 |   expect(captured.body?.checkout?.address?.postalCode).toBe('6100000')
  287 | })
  288 | 
  289 | test('applies a discount code in the bag and shows the reduced total', async ({ mockedPage }) => {
  290 |   const shop = new ShopPage(mockedPage)
  291 |   await shop.seedBag([{ productId: 'bought-the-dip', size: 'M', quantity: 1 }])
  292 |   await mockedPage.route('**/api/shop/discount/preview', (route) =>
  293 |     route.fulfill({
  294 |       contentType: 'application/json',
  295 |       body: JSON.stringify({
  296 |         ok: true,
  297 |         code: 'STONKS10',
  298 |         kind: 'percent',
  299 |         subtotal: 129,
  300 |         discount: 13,
  301 |         shipping: 25,
  302 |         total: 141,
  303 |       }),
  304 |     }),
  305 |   )
  306 | 
  307 |   await shop.goto('/shop/bag')
  308 |   await expect(shop.discountForm).toBeVisible()
  309 |   await shop.discountInput.fill('stonks10')
  310 |   await shop.discountApply.click()
  311 | 
  312 |   await expect(shop.discountApplied).toContainText('STONKS10')
  313 |   await expect(shop.bagDiscount).toContainText('13')
  314 |   await expect(shop.bagTotal).toContainText('141')
  315 | 
  316 |   await shop.discountRemove.click()
  317 |   await expect(shop.discountForm).toBeVisible()
  318 |   await expect(shop.bagDiscount).toHaveCount(0)
  319 | })
  320 | 
  321 | test('shows the cancel notice on the bag only when PayPal sends the buyer back', async ({
  322 |   mockedPage,
  323 | }) => {
  324 |   const shop = new ShopPage(mockedPage)
  325 |   await shop.goto('/shop/bag?canceled=1')
  326 |   await expect(shop.canceled).toBeVisible()
  327 |   await expect(shop.canceled).toContainText('התשלום בוטל')
  328 | 
  329 |   await shop.goto('/shop/bag')
```
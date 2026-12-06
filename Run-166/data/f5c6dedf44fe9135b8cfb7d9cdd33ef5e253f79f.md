# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/shop.spec.ts >> requires a delivery address before starting PayPal
- Location: e2e/tests/ui/shop.spec.ts:246:5

# Error details

```
TimeoutError: locator.click: Timeout 15000ms exceeded.
Call log:
  - waiting for getByTestId('shop-bag-checkout')
    - locator resolved to <button disabled type="button" data-testid="shop-bag-checkout" class="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#ffc439] px-5 py-3 text-base font-semibold text-[#111] hover:bg-[#f2ba36] disabled:cursor-not-allowed disabled:opacity-60">…</button>
  - attempting click action
    2 × waiting for element to be visible, enabled and stable
      - element is not enabled
    - retrying click action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is not enabled
    - retrying click action
      - waiting 100ms
    26 × waiting for element to be visible, enabled and stable
       - element is not enabled
     - retrying click action
       - waiting 500ms

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]:
    - generic "מדדי מחירים" [ref=e3]:
      - generic [ref=e5]:
        - link "מדד המחירים לצרכן 106 hiddentext שינוי חודשי ⭡ 0.4%+ שינוי שנתי ⭡ 3.5%+ מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי" [ref=e6] [cursor=pointer]:
          - /url: https://google.com/search?q=מדד+המחירים+לצרכן
          - text: מדד המחירים לצרכן 106
          - generic: hiddentext
          - generic [ref=e7]: שינוי חודשי
          - text: ⭡ 0.4%+
          - generic [ref=e8]: שינוי שנתי
          - text: ⭡ 3.5%+
          - generic [ref=e9]: מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי
        - link "מדד תשומה בבנייה למגורים 106 hiddentext שינוי חודשי ⭡ 0.4%+ שינוי שנתי ⭡ 3.5%+ מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא" [ref=e10] [cursor=pointer]:
          - /url: https://google.com/search?q=תשומה+בבניין+מגורים
          - text: מדד תשומה בבנייה למגורים 106
          - generic: hiddentext
          - generic [ref=e11]: שינוי חודשי
          - text: ⭡ 0.4%+
          - generic [ref=e12]: שינוי שנתי
          - text: ⭡ 3.5%+
          - generic [ref=e13]: מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא
        - link "מדד תשומה בבנייה למבני מסחר ומשרדים 106 hiddentext שינוי חודשי ⭡ 0.4%+ שינוי שנתי ⭡ 3.5%+ מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא" [ref=e14] [cursor=pointer]:
          - /url: https://google.com/search?q=תשומה+בבניין+מסחר+ומשרדים
          - text: מדד תשומה בבנייה למבני מסחר ומשרדים 106
          - generic: hiddentext
          - generic [ref=e15]: שינוי חודשי
          - text: ⭡ 0.4%+
          - generic [ref=e16]: שינוי שנתי
          - text: ⭡ 3.5%+
          - generic [ref=e17]: מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא
    - generic "מחירי שוק" [ref=e18]:
      - generic [ref=e20]:
        - generic [ref=e21]:
          - generic [ref=e22]: TA-35
          - generic [ref=e23]:
            - generic [ref=e24]: 4,190.95
            - generic [ref=e25]: "-0.05% ⭣"
          - generic [ref=e26]: "TA-35: 4,190.95 (-0.05%) · רמת המדד בנקודות"
        - generic [ref=e27]:
          - generic [ref=e28]: GOLD
          - generic [ref=e29]:
            - generic [ref=e30]: $3,783.30
            - generic [ref=e31]: +0.33% ⭡
          - generic [ref=e32]: "GOLD: $3,783.30 (+0.33%) · חוזה עתידי (COMEX)"
        - generic [ref=e33]:
          - generic [ref=e34]: USD/ILS
          - generic [ref=e35]:
            - generic [ref=e36]: ₪3.2856
            - generic [ref=e37]: +0.58% ⭡
          - generic [ref=e38]: "USD/ILS: ₪3.2856 (+0.58%)"
    - navigation [ref=e39]:
      - checkbox
      - link "ראשי" [ref=e41] [cursor=pointer]:
        - /url: /
      - generic [ref=e42]:
        - list [ref=e43]:
          - listitem [ref=e44]:
            - link "ראשי" [ref=e45] [cursor=pointer]:
              - /url: /
          - listitem [ref=e46]:
            - link "השירות שלנו" [ref=e47] [cursor=pointer]:
              - /url: /services
          - listitem [ref=e48]:
            - button "כלי משכנתא" [ref=e49] [cursor=pointer]
          - listitem [ref=e53]:
            - link "מאמרים" [ref=e54] [cursor=pointer]:
              - /url: /articles
          - listitem [ref=e55]:
            - link "חנות" [ref=e56] [cursor=pointer]:
              - /url: /shop
          - listitem [ref=e57]:
            - link "צרו קשר" [ref=e58] [cursor=pointer]:
              - /url: /contact
          - generic [ref=e59]:
            - listitem [ref=e60]:
              - link [ref=e61] [cursor=pointer]:
                - /url: tel:0527729974
            - listitem [ref=e64]:
              - link [ref=e65] [cursor=pointer]:
                - /url: https://wa.me/972527729974?text=What's%20up%3F
            - listitem [ref=e68]:
              - link [ref=e69] [cursor=pointer]:
                - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
            - listitem [ref=e72]:
              - link [ref=e73] [cursor=pointer]:
                - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - list [ref=e76]:
          - listitem [ref=e77]:
            - link "מועדפים" [ref=e78] [cursor=pointer]:
              - /url: /shop/wishlist
            - button "עגלה" [ref=e81] [cursor=pointer]:
              - generic [ref=e86]: "1"
          - listitem [ref=e87]:
            - button "החשבון" [ref=e89] [cursor=pointer]
    - main [ref=e93]:
      - main [ref=e94]:
        - generic [ref=e95]:
          - link "כל העיצובים" [ref=e96] [cursor=pointer]:
            - /url: /shop
          - heading "העגלה שלכם" [level=1] [ref=e97]
          - generic [ref=e98]:
            - list [ref=e99]:
              - listitem [ref=e100]:
                - link "מעבר לעיצוב Bought the Dip" [ref=e101] [cursor=pointer]:
                  - /url: /shop/products/bought-the-dip
                  - img "Bought the Dip" [ref=e102]
                - generic [ref=e103]:
                  - generic [ref=e104]:
                    - generic [ref=e105]:
                      - link "Bought the Dip" [ref=e106] [cursor=pointer]:
                        - /url: /shop/products/bought-the-dip
                      - paragraph [ref=e107]: "מידה: M"
                      - paragraph [ref=e108]:
                        - generic [ref=e109]: ‏129 ‏₪ ליחידה
                    - button "הסרה Bought the Dip" [ref=e110] [cursor=pointer]
                  - generic [ref=e113]:
                    - generic [ref=e114]:
                      - button "הפחתת כמות" [ref=e115] [cursor=pointer]
                      - generic [ref=e118]: "1"
                      - button "הוספת כמות" [ref=e119] [cursor=pointer]
                    - paragraph [ref=e122]: ‏129 ‏₪
            - complementary [ref=e123]:
              - group "פרטי משלוח" [ref=e125]:
                - paragraph [ref=e127]: ההזמנה תישלח לכתובת הזו, והקבלה תישלח לכתובת המייל.
                - generic [ref=e128]:
                  - generic [ref=e130]:
                    - generic [ref=e131]: כתובת מייל
                    - textbox "כתובת מייל" [ref=e132]
                  - generic [ref=e134]:
                    - generic [ref=e135]: שם מלא
                    - textbox "שם מלא" [ref=e136]
                  - generic [ref=e137]:
                    - generic [ref=e138]: טלפון
                    - textbox "טלפון" [ref=e139]
                  - generic [ref=e140]:
                    - generic [ref=e141]: מיקוד
                    - textbox "מיקוד" [ref=e142]
                  - generic [ref=e144]:
                    - generic [ref=e145]: רחוב ומספר בית
                    - textbox "רחוב ומספר בית" [ref=e146]
                  - generic [ref=e147]:
                    - generic [ref=e148]: דירה או קומה (לא חובה)
                    - textbox "דירה או קומה (לא חובה)" [ref=e149]
                  - generic [ref=e150]:
                    - generic [ref=e151]: עיר
                    - textbox "עיר" [ref=e152]
                - paragraph [ref=e153]: המשלוח לישראל בלבד.
              - generic [ref=e155]:
                - generic [ref=e156]: קוד הנחה
                - generic [ref=e157]:
                  - textbox "קוד הנחה" [ref=e158]:
                    - /placeholder: הקלידו קוד
                  - button "אישור" [ref=e159] [cursor=pointer]
              - generic [ref=e160]:
                - generic [ref=e161]:
                  - term [ref=e162]: פריטים
                  - definition [ref=e163]: "1"
                - generic [ref=e164]:
                  - term [ref=e165]: סכום ביניים
                  - definition [ref=e166]: ‏129 ‏₪
                - generic [ref=e167]:
                  - term [ref=e168]: משלוח
                  - definition [ref=e169]: ‏19 ‏₪
                - generic [ref=e170]:
                  - term [ref=e171]: סך לתשלום
                  - definition [ref=e172]: ‏148 ‏₪
              - button "תשלום עם" [disabled] [ref=e173]:
                - generic [aria-hidden] [ref=e175]: PayPal
              - status [ref=e176]: התשלום לא זמין כרגע.
              - link "המשך קנייה" [ref=e177] [cursor=pointer]:
                - /url: /shop
    - contentinfo [ref=e178]:
      - generic [ref=e179]:
        - generic [ref=e180]: makeyev finance © 2026
        - generic [ref=e181]:
          - paragraph [ref=e182]:
            - link "ראשי" [ref=e183] [cursor=pointer]:
              - /url: /
          - text: ·
          - paragraph [ref=e184]:
            - link "השירות שלנו" [ref=e185] [cursor=pointer]:
              - /url: /services
          - text: ·
          - paragraph [ref=e186]:
            - link "מחשבון משכנתא" [ref=e187] [cursor=pointer]:
              - /url: /calculators
          - text: ·
          - paragraph [ref=e188]:
            - link "מאמרים" [ref=e189] [cursor=pointer]:
              - /url: /articles
          - text: ·
          - paragraph [ref=e190]:
            - link "צרו קשר" [ref=e191] [cursor=pointer]:
              - /url: /contact
      - generic [ref=e192]:
        - link [ref=e193] [cursor=pointer]:
          - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - link [ref=e196] [cursor=pointer]:
          - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
        - link [ref=e199] [cursor=pointer]:
          - /url: https://wa.me/972527729974?text=What's%20up%3F
        - link [ref=e202] [cursor=pointer]:
          - /url: tel:0527729974
  - alert [ref=e205]
```

# Test source

```ts
  169 |         await expect(shop.heading).toHaveText('Bought the Dip')
  170 |         await expect(shop.price).toBeVisible()
  171 |         // The chart and the policy are the widest new content on the page.
  172 |         await shop.toggleDetail(shop.sizeGuide)
  173 |         await expect(shop.sizeGuideRow('XXL')).toBeVisible()
  174 |         await shop.toggleDetail(shop.detail('returns'))
  175 |         await expect(shop.detail('returns')).toBeVisible()
  176 |         await shop.expectLayout(locale === 'en' ? 'ltr' : 'rtl')
  177 |       }
  178 |     }
  179 |   }
  180 | })
  181 | 
  182 | test('opens a real size chart, shipping estimate and returns policy', async ({ mockedPage }) => {
  183 |   const shop = new ShopPage(mockedPage)
  184 |   await shop.goto('/shop/products/bought-the-dip')
  185 | 
  186 |   // Closed until asked, then opened with the keyboard like any native details.
  187 |   await expect(shop.sizeGuideRow('M')).not.toBeVisible()
  188 |   await shop.toggleDetail(shop.sizeGuide)
  189 |   await expect(shop.sizeGuideRow('M')).toBeVisible()
  190 |   await expect(shop.sizeGuideRow('M')).toContainText('51')
  191 |   await expect(shop.sizeGuideRow('M')).toContainText('ס״מ')
  192 |   await expect(shop.sizeGuideRow('XXL')).toContainText('66')
  193 |   await expect(shop.sizeGuide).toContainText('גזרה רגילה')
  194 | 
  195 |   await shop.toggleDetail(shop.detail('shipping'))
  196 |   await expect(shop.detail('shipping')).toContainText('3-7')
  197 | 
  198 |   await shop.toggleDetail(shop.detail('returns'))
  199 |   await expect(shop.detail('returns')).toContainText('14 ימים')
  200 |   await expect(shop.detail('returns')).toContainText('דמי ביטול')
  201 | 
  202 |   // The English page carries its own copy and the same chart.
  203 |   await shop.goto('/en/shop/products/bought-the-dip')
  204 |   await shop.toggleDetail(shop.sizeGuide)
  205 |   await expect(shop.sizeGuideRow('M')).toContainText('51')
  206 |   await expect(shop.sizeGuideRow('M')).toContainText('cm')
  207 |   await expect(shop.sizeGuide).toContainText('Chest width')
  208 | })
  209 | 
  210 | test('saves a design to the wishlist and shows it on the wishlist page', async ({
  211 |   mockedPage,
  212 | }) => {
  213 |   const shop = new ShopPage(mockedPage)
  214 |   await shop.goto('/shop/products/bought-the-dip')
  215 | 
  216 |   await expect(shop.wishlistToggle).toHaveAttribute('data-saved', 'false')
  217 |   await shop.wishlistToggle.click()
  218 |   await expect(shop.wishlistToggle).toHaveAttribute('data-saved', 'true')
  219 | 
  220 |   await shop.wishlistLink.click()
  221 |   await expect(mockedPage).toHaveURL(/\/shop\/wishlist$/)
  222 |   await expect(shop.wishlistTitle).toBeVisible()
  223 |   await expect(shop.card).toHaveCount(1)
  224 |   await expect(shop.cardByDesign('bought-the-dip')).toContainText('Bought the Dip')
  225 | 
  226 |   // Removing the last saved design falls back to the empty state.
  227 |   await shop.cardWishlistToggle.click()
  228 |   await expect(shop.wishlistEmpty).toBeVisible()
  229 | })
  230 | 
  231 | test('opens an empty bag drawer and an empty bag page', async ({ mockedPage }) => {
  232 |   const shop = new ShopPage(mockedPage)
  233 |   await shop.goto()
  234 | 
  235 |   await shop.openBag()
  236 |   await expect(shop.bagDrawer).toBeVisible()
  237 |   await expect(shop.bagDrawer).toContainText('העגלה ריקה')
  238 |   await shop.bagClose.click()
  239 |   await expect(shop.bagDrawer).toHaveCount(0)
  240 | 
  241 |   await shop.goto('/shop/bag')
  242 |   await expect(shop.bagTitle).toHaveText('העגלה שלכם')
  243 |   await expect(shop.bagEmpty).toBeVisible()
  244 | })
  245 | 
  246 | test('requires a delivery address before starting PayPal', async ({ mockedPage }) => {
  247 |   const shop = new ShopPage(mockedPage)
  248 |   await shop.seedBag([{ productId: 'bought-the-dip', size: 'M', quantity: 1 }])
  249 |   const captured: {
  250 |     body: { checkout?: { email?: string; address?: { postalCode?: string } } } | null
  251 |   } = { body: null }
  252 |   await mockedPage.route('**/api/shop/orders', async (route) => {
  253 |     captured.body = route.request().postDataJSON()
  254 |     await route.fulfill({
  255 |       contentType: 'application/json',
  256 |       status: 409,
  257 |       body: JSON.stringify({ ok: false, error: 'sold_out', sizes: ['M'] }),
  258 |     })
  259 |   })
  260 | 
  261 |   await shop.goto('/shop/bag')
  262 |   await expect(shop.checkoutForm).toBeVisible()
  263 |   // The email follows the page direction; a hard-coded dir="ltr" put Hebrew
  264 |   // typing at the wrong edge.
  265 |   await expect(shop.checkoutEmail).not.toHaveAttribute('dir')
  266 | 
  267 |   // The browser checks before any network call, so an empty address never
  268 |   // reaches PayPal and the buyer sees what is missing.
> 269 |   await shop.bagCheckout.click()
      |                          ^ TimeoutError: locator.click: Timeout 15000ms exceeded.
  270 |   await expect(shop.checkoutError).toBeVisible()
  271 |   expect(captured.body).toBeNull()
  272 | 
  273 |   await shop.checkoutEmail.fill('buyer@example.com')
  274 |   await shop.checkoutFullName.fill('Dana Levi')
  275 |   await shop.checkoutPhone.fill('050-123-4567')
  276 |   await shop.checkoutStreet.fill('Herzl 1')
  277 |   await shop.checkoutApartment.fill('Apt 2')
  278 |   await shop.checkoutCity.fill('Tel Aviv')
  279 |   await shop.checkoutPostalCode.fill('6100000')
  280 |   await shop.bagCheckout.click()
  281 | 
  282 |   await expect(shop.bagError).toContainText('M')
  283 |   expect(captured.body?.checkout?.email).toBe('buyer@example.com')
  284 |   expect(captured.body?.checkout?.address?.postalCode).toBe('6100000')
  285 | })
  286 | 
  287 | test('applies a discount code in the bag and shows the reduced total', async ({ mockedPage }) => {
  288 |   const shop = new ShopPage(mockedPage)
  289 |   await shop.seedBag([{ productId: 'bought-the-dip', size: 'M', quantity: 1 }])
  290 |   await mockedPage.route('**/api/shop/discount/preview', (route) =>
  291 |     route.fulfill({
  292 |       contentType: 'application/json',
  293 |       body: JSON.stringify({
  294 |         ok: true,
  295 |         code: 'STONKS10',
  296 |         kind: 'percent',
  297 |         subtotal: 129,
  298 |         discount: 13,
  299 |         shipping: 25,
  300 |         total: 141,
  301 |       }),
  302 |     }),
  303 |   )
  304 | 
  305 |   await shop.goto('/shop/bag')
  306 |   await expect(shop.discountForm).toBeVisible()
  307 |   await shop.discountInput.fill('stonks10')
  308 |   await shop.discountApply.click()
  309 | 
  310 |   await expect(shop.discountApplied).toContainText('STONKS10')
  311 |   await expect(shop.bagDiscount).toContainText('13')
  312 |   await expect(shop.bagTotal).toContainText('141')
  313 | 
  314 |   await shop.discountRemove.click()
  315 |   await expect(shop.discountForm).toBeVisible()
  316 |   await expect(shop.bagDiscount).toHaveCount(0)
  317 | })
  318 | 
  319 | test('shows the cancel notice on the bag only when PayPal sends the buyer back', async ({
  320 |   mockedPage,
  321 | }) => {
  322 |   const shop = new ShopPage(mockedPage)
  323 |   await shop.goto('/shop/bag?canceled=1')
  324 |   await expect(shop.canceled).toBeVisible()
  325 |   await expect(shop.canceled).toContainText('התשלום בוטל')
  326 | 
  327 |   await shop.goto('/shop/bag')
  328 |   await expect(shop.canceled).toHaveCount(0)
  329 | })
  330 | 
  331 | test('renders the paid and failed thank-you states in both languages', async ({ mockedPage }) => {
  332 |   const shop = new ShopPage(mockedPage)
  333 | 
  334 |   await shop.goto('/shop/thank-you?status=paid')
  335 |   await expect(shop.thankYou).toHaveAttribute('data-status', 'paid')
  336 |   await expect(shop.thankYou).toContainText('תודה על ההזמנה')
  337 | 
  338 |   await shop.goto('/shop/thank-you?status=failed')
  339 |   await expect(shop.thankYou).toHaveAttribute('data-status', 'failed')
  340 |   await expect(shop.thankYou).toContainText('התשלום לא הושלם')
  341 | 
  342 |   await shop.goto('/en/shop/thank-you?status=paid')
  343 |   await expect(shop.thankYou).toContainText('Thank you for your order')
  344 | })
  345 | 
  346 | test('switches product slides and opens the viewer from the photo', async ({ mockedPage }) => {
  347 |   const shop = new ShopPage(mockedPage)
  348 |   await shop.goto('/shop/products/we-are-bagholders')
  349 | 
  350 |   await expect(shop.galleryImage).toHaveAttribute('alt', 'We Are Bagholders, גב')
  351 |   await shop.galleryThumb('front').click()
  352 |   await expect(shop.galleryImage).toHaveAttribute('alt', 'We Are Bagholders, חזית')
  353 |   await expect(shop.galleryImage).toHaveAttribute('src', /we-are-bagholders-front\.png/)
  354 | 
  355 |   // Clicking the photo opens the larger viewer; the photo itself no longer
  356 |   // zooms in place.
  357 |   await shop.galleryMain.click()
  358 |   await expect(shop.galleryViewer).toBeVisible()
  359 |   await expect(shop.galleryViewerImage).toHaveAttribute('src', /we-are-bagholders-front\.png/)
  360 | 
  361 |   await shop.galleryNext.click()
  362 |   await expect(shop.galleryViewerImage).toHaveAttribute('src', /we-are-bagholders-back\.png/)
  363 |   await expect(shop.galleryViewer).toContainText('גב')
  364 | 
  365 |   await shop.galleryClose.click()
  366 |   await expect(shop.galleryViewer).toHaveCount(0)
  367 | })
  368 | 
  369 | test('moves between product slides with a horizontal touch swipe', async ({ mockedPage }) => {
```
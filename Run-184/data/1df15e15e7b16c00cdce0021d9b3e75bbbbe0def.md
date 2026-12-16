# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/shop.spec.ts >> requires a delivery address before starting PayPal
- Location: e2e/tests/ui/shop.spec.ts:248:5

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
    24 × waiting for element to be visible, enabled and stable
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
            - generic [ref=e24]: 4,219.41
            - generic [ref=e25]: "-0.23% ⭣"
          - generic [ref=e26]: "TA-35: 4,219.41 (-0.23%) · רמת המדד בנקודות"
        - generic [ref=e27]:
          - generic [ref=e28]: GOLD
          - generic [ref=e29]:
            - generic [ref=e30]: $3,642.60
            - generic [ref=e31]: "-2.55% ⭣"
          - generic [ref=e32]: "GOLD: $3,642.60 (-2.55%) · חוזה עתידי (COMEX)"
        - generic [ref=e33]:
          - generic [ref=e34]: USD/ILS
          - generic [ref=e35]:
            - generic [ref=e36]: ₪3.3787
            - generic [ref=e37]: +0.66% ⭡
          - generic [ref=e38]: "USD/ILS: ₪3.3787 (+0.66%)"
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
          - link "חזרה לחנות" [ref=e97] [cursor=pointer]:
            - /url: /shop
          - generic [ref=e100]:
            - heading "העגלה שלכם(1)" [level=1] [ref=e101]:
              - text: העגלה שלכם
              - generic [ref=e102]: (1)
            - button "ריקון העגלה" [ref=e103] [cursor=pointer]
          - generic [ref=e106]:
            - list [ref=e108]:
              - listitem [ref=e109]:
                - link "מעבר לעיצוב Bought the Dip" [ref=e110] [cursor=pointer]:
                  - /url: /shop/products/bought-the-dip
                  - img "Bought the Dip" [ref=e111]
                - generic [ref=e113]:
                  - link "Bought the Dip" [ref=e114] [cursor=pointer]:
                    - /url: /shop/products/bought-the-dip
                  - paragraph [ref=e115]: "מידה: M"
                  - paragraph [ref=e116]:
                    - generic [ref=e117]: ‏129 ‏₪
                    - generic [ref=e118]: ליחידה
                - generic [ref=e119]:
                  - button "הסרה Bought the Dip" [ref=e120] [cursor=pointer]
                  - paragraph [ref=e123]: ‏129 ‏₪
                  - generic [ref=e124]:
                    - button "הפחתת כמות" [ref=e125] [cursor=pointer]
                    - generic [ref=e128]: "1"
                    - button "הוספת כמות" [ref=e129] [cursor=pointer]
            - complementary [ref=e132]:
              - region [ref=e133]:
                - heading "סיכום" [level=2] [ref=e134]
                - generic [ref=e136]:
                  - generic [ref=e137]: קוד הנחה
                  - generic [ref=e138]:
                    - textbox "קוד הנחה" [ref=e139]:
                      - /placeholder: הקלידו קוד
                    - button "אישור" [ref=e140] [cursor=pointer]
                - generic [ref=e141]:
                  - generic [ref=e142]:
                    - term [ref=e143]: פריטים
                    - definition [ref=e144]: "1"
                  - generic [ref=e145]:
                    - term [ref=e146]: סכום ביניים
                    - definition [ref=e147]: ‏129 ‏₪
                  - generic [ref=e148]:
                    - term [ref=e149]: משלוח
                    - definition [ref=e150]: ‏19 ‏₪
                  - generic [ref=e151]:
                    - term [ref=e152]: סך לתשלום
                    - definition [ref=e153]: ‏148 ‏₪
              - generic [ref=e154]:
                - group "פרטי משלוח" [ref=e155]:
                  - generic [ref=e158]:
                    - generic [ref=e159]: כתובת מייל
                    - textbox "כתובת מייל" [ref=e160]
                  - generic [ref=e161]:
                    - generic [ref=e163]:
                      - generic [ref=e164]: שם מלא
                      - textbox "שם מלא" [ref=e165]
                    - generic [ref=e166]:
                      - generic [ref=e167]: טלפון
                      - textbox "טלפון" [ref=e168]
                    - generic [ref=e169]:
                      - generic [ref=e170]: מיקוד
                      - textbox "מיקוד" [ref=e171]
                    - generic [ref=e173]:
                      - generic [ref=e174]: רחוב ומספר בית
                      - textbox "רחוב ומספר בית" [ref=e175]
                    - generic [ref=e176]:
                      - generic [ref=e177]: דירה או קומה (לא חובה)
                      - textbox "דירה או קומה (לא חובה)" [ref=e178]
                    - generic [ref=e179]:
                      - generic [ref=e180]: עיר
                      - textbox "עיר" [ref=e181]
                - button "תשלום עם" [disabled] [ref=e182]:
                  - generic [aria-hidden] [ref=e184]: PayPal
                - status [ref=e185]: התשלום לא זמין כרגע.
              - paragraph [ref=e187]: "התראות מחיר: התראות מחיר לא זמינות כרגע."
            - generic [ref=e188]:
              - heading "עיצובים פופולריים" [level=2] [ref=e189]
              - list [ref=e190]:
                - listitem [ref=e191]:
                  - article [ref=e192]:
                    - generic [ref=e193]:
                      - img "Are You Gonna Short That" [ref=e194]
                      - generic:
                        - generic: חדש
                        - button "הוספה למועדפים" [ref=e195] [cursor=pointer]
                    - generic [ref=e198]:
                      - heading "Are You Gonna Short That" [level=3] [ref=e199]
                      - paragraph [ref=e200]:
                        - generic [ref=e201]: אפור פחם
                        - generic [aria-hidden] [ref=e203]: ·
                        - generic [ref=e204]: שוורים ודובים
                      - paragraph [ref=e205]:
                        - generic [ref=e217]: אין דירוגים עדיין
                      - paragraph [ref=e218]: ‏129 ‏₪
                      - generic [ref=e219]: לצפייה במוצר
                    - link "מעבר לעיצוב Are You Gonna Short That" [ref=e222] [cursor=pointer]:
                      - /url: /shop/products/are-you-gonna-short-that
                - listitem [ref=e223]:
                  - article [ref=e224]:
                    - generic [ref=e225]:
                      - img "Bear Annihilator" [ref=e226]
                      - generic:
                        - generic: חדש
                        - button "הוספה למועדפים" [ref=e227] [cursor=pointer]
                    - generic [ref=e230]:
                      - heading "Bear Annihilator" [level=3] [ref=e231]
                      - paragraph [ref=e232]:
                        - generic [ref=e233]: ירוק
                        - generic [aria-hidden] [ref=e235]: ·
                        - generic [ref=e236]: שוורים ודובים
                      - paragraph [ref=e237]:
                        - generic [ref=e249]: אין דירוגים עדיין
                      - paragraph [ref=e250]: ‏129 ‏₪
                      - generic [ref=e251]: לצפייה במוצר
                    - link "מעבר לעיצוב Bear Annihilator" [ref=e254] [cursor=pointer]:
                      - /url: /shop/products/bear-annihilator
                - listitem [ref=e255]:
                  - article [ref=e256]:
                    - generic [ref=e257]:
                      - img "Bear Extinction" [ref=e258]
                      - generic:
                        - generic: חדש
                        - button "הוספה למועדפים" [ref=e259] [cursor=pointer]
                    - generic [ref=e262]:
                      - heading "Bear Extinction" [level=3] [ref=e263]
                      - paragraph [ref=e264]:
                        - generic [ref=e265]: שחור
                        - generic [aria-hidden] [ref=e267]: ·
                        - generic [ref=e268]: שוורים ודובים
                      - paragraph [ref=e269]:
                        - generic [ref=e281]: אין דירוגים עדיין
                      - paragraph [ref=e282]: ‏129 ‏₪
                      - generic [ref=e283]: לצפייה במוצר
                    - link "מעבר לעיצוב Bear Extinction" [ref=e286] [cursor=pointer]:
                      - /url: /shop/products/bear-extinction
                - listitem [ref=e287]:
                  - article [ref=e288]:
                    - generic [ref=e289]:
                      - img "Bear Inside" [ref=e290]
                      - button "הוספה למועדפים" [ref=e291] [cursor=pointer]
                    - generic [ref=e294]:
                      - heading "Bear Inside" [level=3] [ref=e295]
                      - paragraph [ref=e296]:
                        - generic [ref=e297]: קרם
                        - generic [aria-hidden] [ref=e299]: ·
                        - generic [ref=e300]: בגהולדרים
                      - paragraph [ref=e301]:
                        - generic [ref=e313]: אין דירוגים עדיין
                      - paragraph [ref=e314]: ‏129 ‏₪
                      - generic [ref=e315]: לצפייה במוצר
                    - link "מעבר לעיצוב Bear Inside" [ref=e318] [cursor=pointer]:
                      - /url: /shop/products/bear-inside
    - contentinfo [ref=e319]:
      - generic [ref=e320]:
        - generic [ref=e321]: makeyev finance © 2026
        - generic [ref=e322]:
          - paragraph [ref=e323]:
            - link "ראשי" [ref=e324] [cursor=pointer]:
              - /url: /
          - text: ·
          - paragraph [ref=e325]:
            - link "השירות שלנו" [ref=e326] [cursor=pointer]:
              - /url: /services
          - text: ·
          - paragraph [ref=e327]:
            - link "מחשבון משכנתא" [ref=e328] [cursor=pointer]:
              - /url: /calculators
          - text: ·
          - paragraph [ref=e329]:
            - link "מאמרים" [ref=e330] [cursor=pointer]:
              - /url: /articles
          - text: ·
          - paragraph [ref=e331]:
            - link "צרו קשר" [ref=e332] [cursor=pointer]:
              - /url: /contact
      - generic [ref=e333]:
        - link [ref=e334] [cursor=pointer]:
          - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - link [ref=e337] [cursor=pointer]:
          - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
        - link [ref=e340] [cursor=pointer]:
          - /url: https://wa.me/972527729974?text=What's%20up%3F
        - link [ref=e343] [cursor=pointer]:
          - /url: tel:0527729974
  - alert [ref=e346]
```

# Test source

```ts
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
  229 |   await shop.cardWishlistToggle.click()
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
> 271 |   await shop.bagCheckout.click()
      |                          ^ TimeoutError: locator.click: Timeout 15000ms exceeded.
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
  330 |   await expect(shop.canceled).toHaveCount(0)
  331 | })
  332 | 
  333 | test('renders the paid and failed thank-you states in both languages', async ({ mockedPage }) => {
  334 |   const shop = new ShopPage(mockedPage)
  335 | 
  336 |   await shop.goto('/shop/thank-you?status=paid')
  337 |   await expect(shop.thankYou).toHaveAttribute('data-status', 'paid')
  338 |   await expect(shop.thankYou).toContainText('תודה על ההזמנה')
  339 | 
  340 |   await shop.goto('/shop/thank-you?status=failed')
  341 |   await expect(shop.thankYou).toHaveAttribute('data-status', 'failed')
  342 |   await expect(shop.thankYou).toContainText('התשלום לא הושלם')
  343 | 
  344 |   await shop.goto('/en/shop/thank-you?status=paid')
  345 |   await expect(shop.thankYou).toContainText('Thank you for your order')
  346 | })
  347 | 
  348 | test('switches product slides and opens the viewer from the photo', async ({ mockedPage }) => {
  349 |   const shop = new ShopPage(mockedPage)
  350 |   await shop.goto('/shop/products/we-are-bagholders')
  351 | 
  352 |   await expect(shop.galleryImage).toHaveAttribute('alt', 'We Are Bagholders, גב')
  353 |   await shop.galleryThumb(1).click()
  354 |   await expect(shop.galleryImage).toHaveAttribute('alt', 'We Are Bagholders, חזית')
  355 |   await expect(shop.galleryImage).toHaveAttribute('src', /we-are-bagholders-front\.png/)
  356 | 
  357 |   // Clicking the photo opens the larger viewer; the photo itself no longer
  358 |   // zooms in place.
  359 |   await shop.galleryMain.click()
  360 |   await expect(shop.galleryViewer).toBeVisible()
  361 |   await expect(shop.galleryViewerImage).toHaveAttribute('src', /we-are-bagholders-front\.png/)
  362 | 
  363 |   await shop.galleryNext.click()
  364 |   await expect(shop.galleryViewerImage).toHaveAttribute('src', /we-are-bagholders-back\.png/)
  365 |   await expect(shop.galleryViewer).toContainText('גב')
  366 | 
  367 |   await shop.galleryClose.click()
  368 |   await expect(shop.galleryViewer).toHaveCount(0)
  369 | })
  370 | 
  371 | test('moves between product slides with a horizontal touch swipe', async ({ mockedPage }) => {
```
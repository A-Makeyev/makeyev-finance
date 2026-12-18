# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/refinanceProposal.spec.ts >> proposal layout 1440 he light
- Location: e2e/tests/ui/refinanceProposal.spec.ts:657:11

# Error details

```
Error: expect(received).toBeLessThanOrEqual(expected)

Expected: <= 1
Received:    113
```

# Page snapshot

```yaml
- generic [ref=e1]:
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
            - generic [ref=e24]: 4,259.45
            - generic [ref=e25]: +0.95% ⭡
          - generic [ref=e26]: "TA-35: 4,259.45 (+0.95%) · רמת המדד בנקודות"
        - generic [ref=e27]:
          - generic [ref=e28]: GOLD
          - generic [ref=e29]:
            - generic [ref=e30]: $3,650.40
            - generic [ref=e31]: "-2.25% ⭣"
          - generic [ref=e32]: "GOLD: $3,650.40 (-2.25%) · חוזה עתידי (COMEX)"
        - generic [ref=e33]:
          - generic [ref=e34]: USD/ILS
          - generic [ref=e35]:
            - generic [ref=e36]: ₪3.3641
            - generic [ref=e37]: "-0.43% ⭣"
          - generic [ref=e38]: "USD/ILS: ₪3.3641 (-0.43%)"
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
            - link "עגלה" [ref=e81] [cursor=pointer]:
              - /url: /shop/bag
          - listitem [ref=e86]:
            - button "החשבון" [ref=e88] [cursor=pointer]
    - main [ref=e92]:
      - main [ref=e93]:
        - generic [ref=e94]:
          - generic [ref=e95]:
            - link "חזרה להשוואת תמהילים" [ref=e96] [cursor=pointer]:
              - /url: /compare
              - generic [aria-hidden] [ref=e97]: ←
              - text: חזרה להשוואת תמהילים
            - heading "מחזור משכנתא" [level=1] [ref=e98]
            - paragraph [ref=e99]: השוואת המשכנתא הקיימת להצעה חדשה. החישוב מבוסס על היתרה, יתרת התשלומים והריבית שהזנתם; שינויי ריבית עתידיים מחושבים לפי מועד העדכון הרשום והשינוי שתזינו, ובמסלולים צמודים ההצמדה מחושבת לפי הנחת המדד של המערכת.
          - generic [ref=e101]:
            - tablist "הצעות המיחזור" [ref=e102]:
              - tab "הצעה 1 18 בדצמ׳ 2026" [selected] [ref=e103] [cursor=pointer]:
                - generic [ref=e104]: הצעה 1
                - generic [ref=e105]: 18 בדצמ׳ 2026
              - button "הוספת הצעה" [ref=e106] [cursor=pointer]
            - button "התחבר כדי לשמור" [ref=e110] [cursor=pointer]
          - generic [ref=e113]:
            - generic [ref=e114]:
              - generic [ref=e116]:
                - heading "המשכנתא הקיימת" [level=2] [ref=e118]
                - link "העלאת מסמך" [ref=e119] [cursor=pointer]:
                  - /url: /login?next=/refinance
              - generic [ref=e121]:
                - generic [ref=e122]:
                  - generic [ref=e123]: הנחת שינוי ריבית
                  - button "מידע נוסף על הנחת שינוי הריבית" [ref=e125] [cursor=pointer]:
                    - generic [aria-hidden] [ref=e126]: "?"
                - generic [ref=e127]:
                  - textbox "הנחת שינוי ריבית מידע נוסף על הנחת שינוי הריבית נק׳" [ref=e128]: "0"
                  - generic [ref=e129]: נק׳
              - generic [ref=e130]:
                - group "מסלול 1" [ref=e131]:
                  - generic [ref=e133]:
                    - generic [ref=e134]:
                      - text: סוג מסלול
                      - combobox "סוג מסלול" [ref=e136] [cursor=pointer]:
                        - option "לא ידוע"
                        - option "פריים"
                        - option "קבועה לא צמודה" [selected]
                        - option "משתנה כל 5 שנים לא צמודה"
                        - option "משתנה כל שנה לא צמודה"
                        - option "קבועה צמודה למדד"
                        - option "משתנה צמודה כל 5 שנים"
                        - option "משתנה צמודה כל שנה"
                    - generic [ref=e137]:
                      - text: יתרת קרן נוכחית
                      - generic [ref=e138]:
                        - textbox "יתרת קרן נוכחית ₪" [ref=e139]: 100,000
                        - generic [ref=e140]: ₪
                    - generic [ref=e141]:
                      - generic [ref=e142]:
                        - generic [ref=e143]: בלון בסיום התקופה
                        - button "מידע נוסף על הבלון" [ref=e145] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e146]: "?"
                      - generic [ref=e147]:
                        - textbox "בלון בסיום התקופה מידע נוסף על הבלון %" [ref=e148]
                        - generic [ref=e149]: "%"
                    - generic [ref=e150]:
                      - text: ריבית שנתית נוכחית
                      - generic [ref=e151]:
                        - textbox "ריבית שנתית נוכחית %" [ref=e152]: "6"
                        - generic [ref=e153]: "%"
                    - generic [ref=e154]:
                      - text: תשלומים שנותרו
                      - generic [ref=e155]:
                        - textbox "תשלומים שנותרו חודשים" [ref=e156]: "120"
                        - generic [ref=e157]: חודשים
                    - generic [ref=e158]:
                      - text: לוח סילוקין
                      - combobox "לוח סילוקין" [ref=e160] [cursor=pointer]:
                        - option "לא ידוע"
                        - option "שפיצר" [selected]
                        - option "קרן שווה"
                  - button "הסר מסלול" [ref=e161] [cursor=pointer]
                - group "מסלול 2" [ref=e164]:
                  - generic [ref=e166]:
                    - generic [ref=e167]:
                      - text: סוג מסלול
                      - combobox "סוג מסלול" [ref=e169] [cursor=pointer]:
                        - option "לא ידוע"
                        - option "פריים"
                        - option "קבועה לא צמודה" [selected]
                        - option "משתנה כל 5 שנים לא צמודה"
                        - option "משתנה כל שנה לא צמודה"
                        - option "קבועה צמודה למדד"
                        - option "משתנה צמודה כל 5 שנים"
                        - option "משתנה צמודה כל שנה"
                    - generic [ref=e170]:
                      - text: יתרת קרן נוכחית
                      - generic [ref=e171]:
                        - textbox "יתרת קרן נוכחית ₪" [ref=e172]
                        - generic [ref=e173]: ₪
                    - generic [ref=e174]:
                      - generic [ref=e175]:
                        - generic [ref=e176]: בלון בסיום התקופה
                        - button "מידע נוסף על הבלון" [ref=e178] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e179]: "?"
                      - generic [ref=e180]:
                        - textbox "בלון בסיום התקופה מידע נוסף על הבלון %" [ref=e181]
                        - generic [ref=e182]: "%"
                    - generic [ref=e183]:
                      - text: ריבית שנתית נוכחית
                      - generic [ref=e184]:
                        - textbox "ריבית שנתית נוכחית %" [ref=e185]
                        - generic [ref=e186]: "%"
                    - generic [ref=e187]:
                      - text: תשלומים שנותרו
                      - generic [ref=e188]:
                        - textbox "תשלומים שנותרו חודשים" [ref=e189]
                        - generic [ref=e190]: חודשים
                    - generic [ref=e191]:
                      - text: לוח סילוקין
                      - combobox "לוח סילוקין" [ref=e193] [cursor=pointer]:
                        - option "לא ידוע"
                        - option "שפיצר" [selected]
                        - option "קרן שווה"
                  - status [ref=e194]: "חסר מידע: יתרת קרן"
                  - button "הסר מסלול" [ref=e195] [cursor=pointer]
              - button "הוסף מסלול" [active] [ref=e199] [cursor=pointer]
            - tabpanel "הצעה 1 18 בדצמ׳ 2026" [ref=e202]:
              - generic [ref=e206]:
                - heading "ההצעה החדשה" [level=2] [ref=e207]
                - button "מידע נוסף על הקרן בהצעה" [ref=e209] [cursor=pointer]:
                  - generic [aria-hidden] [ref=e210]: "?"
              - generic [ref=e211]:
                - generic [ref=e212]:
                  - generic [ref=e213]:
                    - generic [ref=e214]:
                      - generic [ref=e215]: עמלת פירעון מאומתת
                      - button "מידע נוסף על עמלת הפירעון" [ref=e217] [cursor=pointer]:
                        - generic [aria-hidden] [ref=e218]: "?"
                    - generic [ref=e219]:
                      - textbox "עמלת פירעון מאומתת מידע נוסף על עמלת הפירעון" [ref=e220]
                      - generic [aria-hidden] [ref=e221]: ₪
                  - group "איך משולמת העמלה?" [ref=e222]:
                    - generic [ref=e224]:
                      - generic [ref=e225]:
                        - radio "במזומן" [checked] [ref=e226]
                        - text: במזומן
                      - generic [ref=e227]:
                        - radio "מגולגלת לקרן" [ref=e228]
                        - text: מגולגלת לקרן
                - generic [ref=e230]:
                  - heading "פריסת משיכות מידע נוסף על פריסת המשיכות" [level=3] [ref=e232]:
                    - generic [ref=e233]:
                      - generic [ref=e234]: פריסת משיכות
                      - button "מידע נוסף על פריסת המשיכות" [ref=e236] [cursor=pointer]:
                        - generic [aria-hidden] [ref=e237]: "?"
                  - button "הוספת משיכה" [ref=e238] [cursor=pointer]
              - generic [ref=e241]:
                - group "מסלול 1" [ref=e242]:
                  - generic [ref=e244]:
                    - generic [ref=e245]:
                      - text: סוג מסלול
                      - combobox "סוג מסלול" [ref=e247] [cursor=pointer]:
                        - option "פריים"
                        - option "קבועה לא צמודה" [selected]
                        - option "משתנה כל 5 שנים לא צמודה"
                        - option "משתנה כל שנה לא צמודה"
                        - option "קבועה צמודה למדד"
                        - option "משתנה צמודה כל 5 שנים"
                        - option "משתנה צמודה כל שנה"
                    - generic [ref=e248]:
                      - text: נתח מהקרן
                      - generic [ref=e249]:
                        - textbox "נתח מהקרן %" [ref=e250]: "50"
                        - generic [ref=e251]: "%"
                    - generic [ref=e252]:
                      - text: ריבית שנתית
                      - generic [ref=e253]:
                        - textbox "ריבית שנתית %" [ref=e254]: "5"
                        - generic [ref=e255]: "%"
                    - generic [ref=e256]:
                      - generic [ref=e257]:
                        - generic [ref=e258]: בלון בסיום התקופה
                        - button "מידע נוסף על הבלון" [ref=e260] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e261]: "?"
                      - generic [ref=e262]:
                        - textbox "בלון בסיום התקופה מידע נוסף על הבלון %" [ref=e263]
                        - generic [ref=e264]: "%"
                    - generic [ref=e265]:
                      - text: תקופה חדשה
                      - generic [ref=e266]:
                        - textbox "תקופה חדשה שנים" [ref=e267]: "20"
                        - generic [ref=e268]: שנים
                    - generic [ref=e269]:
                      - text: לוח סילוקין
                      - combobox "לוח סילוקין" [ref=e271] [cursor=pointer]:
                        - option "שפיצר" [selected]
                        - option "קרן שווה"
                  - paragraph [ref=e272]: "קרן במסלול: ‏50,000 ‏₪"
                  - button "הסר מסלול" [ref=e273] [cursor=pointer]
                - group "מסלול 2" [ref=e276]:
                  - generic [ref=e278]:
                    - generic [ref=e279]:
                      - text: סוג מסלול
                      - combobox "סוג מסלול" [ref=e281] [cursor=pointer]:
                        - option "פריים"
                        - option "קבועה לא צמודה" [selected]
                        - option "משתנה כל 5 שנים לא צמודה"
                        - option "משתנה כל שנה לא צמודה"
                        - option "קבועה צמודה למדד"
                        - option "משתנה צמודה כל 5 שנים"
                        - option "משתנה צמודה כל שנה"
                    - generic [ref=e282]:
                      - text: נתח מהקרן
                      - generic [ref=e283]:
                        - textbox "נתח מהקרן %" [ref=e284]: "50"
                        - generic [ref=e285]: "%"
                    - generic [ref=e286]:
                      - text: ריבית שנתית
                      - generic [ref=e287]:
                        - textbox "ריבית שנתית %" [ref=e288]: "5"
                        - generic [ref=e289]: "%"
                    - generic [ref=e290]:
                      - generic [ref=e291]:
                        - generic [ref=e292]: בלון בסיום התקופה
                        - button "מידע נוסף על הבלון" [ref=e294] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e295]: "?"
                      - generic [ref=e296]:
                        - textbox "בלון בסיום התקופה מידע נוסף על הבלון %" [ref=e297]
                        - generic [ref=e298]: "%"
                    - generic [ref=e299]:
                      - text: תקופה חדשה
                      - generic [ref=e300]:
                        - textbox "תקופה חדשה שנים" [ref=e301]: "20"
                        - generic [ref=e302]: שנים
                    - generic [ref=e303]:
                      - text: לוח סילוקין
                      - combobox "לוח סילוקין" [ref=e305] [cursor=pointer]:
                        - option "שפיצר" [selected]
                        - option "קרן שווה"
                  - paragraph [ref=e306]: "קרן במסלול: ‏50,000 ‏₪"
                  - button "הסר מסלול" [ref=e307] [cursor=pointer]
              - button "הוסף מסלול" [ref=e311] [cursor=pointer]
          - paragraph [ref=e314]: החישוב הוא הערכה לפי הנתונים שהוזנו ואינו הצעה, אישור או התחייבות של בנק. עמלת הפירעון חייבת להילקח מדוח רשמי; המערכת אינה ממציאה עמלה חסרה.
    - contentinfo [ref=e315]:
      - generic [ref=e316]:
        - generic [ref=e317]: makeyev finance © 2026
        - generic [ref=e318]:
          - paragraph [ref=e319]:
            - link "ראשי" [ref=e320] [cursor=pointer]:
              - /url: /
          - text: ·
          - paragraph [ref=e321]:
            - link "השירות שלנו" [ref=e322] [cursor=pointer]:
              - /url: /services
          - text: ·
          - paragraph [ref=e323]:
            - link "מחשבון משכנתא" [ref=e324] [cursor=pointer]:
              - /url: /calculators
          - text: ·
          - paragraph [ref=e325]:
            - link "מאמרים" [ref=e326] [cursor=pointer]:
              - /url: /articles
          - text: ·
          - paragraph [ref=e327]:
            - link "צרו קשר" [ref=e328] [cursor=pointer]:
              - /url: /contact
      - generic [ref=e329]:
        - link [ref=e330] [cursor=pointer]:
          - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - link [ref=e333] [cursor=pointer]:
          - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
        - link [ref=e336] [cursor=pointer]:
          - /url: https://wa.me/972527729974?text=What's%20up%3F
        - link [ref=e339] [cursor=pointer]:
          - /url: tel:0527729974
  - alert [ref=e342]
```

# Test source

```ts
  107 |   get saved() { return this.page.getByTestId('save-refinance-saved') }
  108 |   /** Saved mixes render as one button each, labelled with the mix name. */
  109 |   loadMixButton(id: string) { return this.page.getByTestId(`refinance-load-mix-${id}`) }
  110 |   get addExistingTrack() { return this.page.getByTestId('refinance-add-track') }
  111 |   get addProposed() { return this.page.getByTestId('refinance-add-proposed-track') }
  112 |   get addProposalPlan() { return this.page.getByTestId('refinance-add-proposal') }
  113 |   /** The proposed-side editor panel, shared by every offer. */
  114 |   get proposedPanel() { return this.page.locator('#refinance-proposal-panel') }
  115 |   /** The comparison grid's cards, one per ready offer. */
  116 |   get proposalResults() { return this.page.locator('[data-testid^="refinance-proposal-result-"]') }
  117 |   /** Cards currently carrying the best-value marker (the attribute is on the card). */
  118 |   get proposalBestBadges() {
  119 |     return this.page.locator('[data-testid^="refinance-proposal-result-"][data-best-proposal="true"]')
  120 |   }
  121 |   get existingTotalBalance() { return this.page.getByTestId('refinance-existing-total-balance') }
  122 |   get activeProposalResult() { return this.page.getByTestId('refinance-active-proposal-result') }
  123 |   get activeProposedPayment() { return this.page.getByTestId('refinance-active-proposed-payment') }
  124 |   get activeProposedInterest() { return this.page.getByTestId('refinance-active-proposed-interest') }
  125 |   /** Wait for the staggered card entrance, so geometry is measured settled. */
  126 |   async waitForResultMotion() {
  127 |     await this.page.getByTestId('refinance-proposal-comparison').evaluate(async (section) => {
  128 |       await Promise.all(
  129 |         section
  130 |           .getAnimations({ subtree: true })
  131 |           .map((animation) => animation.finished.catch(() => undefined)),
  132 |       )
  133 |     })
  134 |   }
  135 | 
  136 |   async proposalResultBoxes() {
  137 |     return this.proposalResults.evaluateAll((elements) =>
  138 |       elements.map((element) => {
  139 |         const box = element.getBoundingClientRect()
  140 |         return { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width) }
  141 |       }),
  142 |     )
  143 |   }
  144 |   proposalTabName(index: number) { return this.page.getByTestId(`refinance-proposal-name-${index}`) }
  145 |   proposalTabDate(index: number) { return this.page.getByTestId(`refinance-proposal-date-${index}`) }
  146 |   get proposalTabs() { return this.page.getByTestId('refinance-proposal-tabs') }
  147 |   get feeLabel() { return this.page.getByTestId('refinance-fee-label') }
  148 |   get feeModeLabel() { return this.page.getByTestId('refinance-fee-mode-label') }
  149 |   /**
  150 |    * The proposal row's boxes in one synchronous read. Reading them with
  151 |    * separate boundingBox calls let a page scroll land between measurements and
  152 |    * made controls on one line look misaligned.
  153 |    */
  154 |   async proposalRowBoxes(index: number) {
  155 |     return this.page.evaluate((tabIndex) => {
  156 |       const rect = (testId: string) => {
  157 |         const box = document.querySelector(`[data-testid="${testId}"]`)!.getBoundingClientRect()
  158 |         return { x: box.x, y: box.y, width: box.width, height: box.height }
  159 |       }
  160 |       return {
  161 |         remove: rect(`refinance-remove-proposal-${tabIndex}`),
  162 |         tab: rect(`refinance-proposal-tab-${tabIndex}`),
  163 |         name: rect(`refinance-proposal-name-${tabIndex}`),
  164 |         date: rect(`refinance-proposal-date-${tabIndex}`),
  165 |       }
  166 |     }, index)
  167 |   }
  168 |   proposalTab(index: number) { return this.page.getByTestId(`refinance-proposal-tab-${index}`) }
  169 |   proposalResult(index: number) { return this.page.getByTestId(`refinance-proposal-result-${index}`) }
  170 |   removeProposal(index: number) { return this.page.getByTestId(`refinance-remove-proposal-${index}`) }
  171 |   get existingPayment() { return this.page.getByTestId('refinance-existing-payment') }
  172 |   get existingInterest() { return this.page.getByTestId('refinance-existing-interest') }
  173 |   get resetStep() { return this.page.getByTestId('refinance-reset-step') }
  174 |   get resetLabel() { return this.page.locator('label[for="refinance-reset-step"] .label-help-row') }
  175 |   get feeLabelRow() { return this.feeLabel.locator('xpath=..') }
  176 |   get feeModeOptions() { return this.page.getByTestId('refinance-fee-mode-options') }
  177 |   get existingType() { return this.page.getByTestId('refinance-type-1') }
  178 |   get nextReset() { return this.page.getByTestId('refinance-next-reset-1') }
  179 |   get existingBalloon() { return this.page.getByTestId('refinance-balloon-1') }
  180 |   get proposedBalloon() { return this.page.getByTestId('refinance-proposed-balloon-1') }
  181 |   get existingBalloonDue() { return this.page.getByTestId('refinance-existing-balloon') }
  182 |   get proposedBalloonDue() { return this.page.getByTestId('refinance-proposed-balloon-due') }
  183 |   get balloonNote() { return this.page.getByTestId('refinance-balloon-note') }
  184 |   /** Document-relative box of the existing add-track control, so a click that
  185 |    *  scrolls the page does not read as movement in a before/after comparison. */
  186 |   async addExistingTrackDocumentBox() {
  187 |     return this.addExistingTrack.evaluate((element) => {
  188 |       const rect = element.getBoundingClientRect()
  189 |       return { y: rect.y + window.scrollY }
  190 |     })
  191 |   }
  192 |   async addExisting() {
  193 |     await this.page.getByTestId('refinance-track-1').locator('xpath=ancestor::section').getByRole('button', { name: /^(הוסף מסלול|Add track)$/ }).click()
  194 |   }
  195 |   async removeExisting(index: number) {
  196 |     await this.page.getByTestId(`refinance-track-${index}`).getByRole('button').click()
  197 |   }
  198 |   existingBalance(index: number) { return this.page.getByTestId(`refinance-balance-${index}`) }
  199 |   async expectAlignedTracks() {
  200 |     // The existing column reserves a row for the saved-mixes chips while they
  201 |     // load; measuring before it settles compared a loading column against a
  202 |     // loaded one and read as track misalignment.
  203 |     await expect(this.page.getByTestId('refinance-mix-skeleton')).toHaveCount(0)
  204 |     for (const index of [1, 2]) {
  205 |       const existing = await this.page.getByTestId(`refinance-track-${index}`).boundingBox()
  206 |       const proposed = await this.page.getByTestId(`refinance-proposed-track-${index}`).boundingBox()
> 207 |       expect(Math.abs(existing!.y - proposed!.y)).toBeLessThanOrEqual(1)
      |                                                   ^ Error: expect(received).toBeLessThanOrEqual(expected)
  208 |     }
  209 |     await expect(this.page.getByTestId('refinance-load-mix-empty')).toHaveCount(0)
  210 |   }
  211 |   /** Both sides' track cards keep the column's full width even when one list is
  212 |    *  longer. A shorter list used to spawn an implicit second grid column, which
  213 |    *  narrowed its tracks and pushed its add control to the far edge. */
  214 |   async expectTrackCardWidthsMatch() {
  215 |     const existing = await this.page.getByTestId('refinance-track-1').boundingBox()
  216 |     const proposed = await this.page.getByTestId('refinance-proposed-track-1').boundingBox()
  217 |     expect(Math.abs(existing!.width - proposed!.width)).toBeLessThanOrEqual(1)
  218 |   }
  219 |   /** Each add-track control follows its own column's last track, not the
  220 |    *  other column's count. */
  221 |   async expectAddControlsUnderLists(existingCount: number, proposedCount: number) {
  222 |     const lastExisting = await this.page.getByTestId(`refinance-track-${existingCount}`).boundingBox()
  223 |     const lastProposed = await this.page
  224 |       .getByTestId(`refinance-proposed-track-${proposedCount}`)
  225 |       .boundingBox()
  226 |     const existing = await this.addExistingTrack.boundingBox()
  227 |     const proposed = await this.addProposed.boundingBox()
  228 | 
  229 |     expect(existing!.y).toBeGreaterThan(lastExisting!.y + lastExisting!.height - 1)
  230 |     // "Just below": one row gap, not a stack of empty shared rows.
  231 |     expect(existing!.y - (lastExisting!.y + lastExisting!.height)).toBeLessThanOrEqual(40)
  232 |     expect(proposed!.y).toBeGreaterThan(lastProposed!.y + lastProposed!.height - 1)
  233 |     // The longer column's button is the lower one; the shorter one does not move.
  234 |     expect(existing!.y).toBeLessThan(proposed!.y - 1)
  235 |   }
  236 |   /** The reset assumption and the payoff fee start on the same desktop line. */
  237 |   async expectFooterFieldsAligned() {
  238 |     const reset = await this.resetStep.boundingBox()
  239 |     const fee = await this.fee.boundingBox()
  240 |     expect(Math.abs(reset!.y - fee!.y)).toBeLessThanOrEqual(1)
  241 |   }
  242 |   /** Each offer card is a two-line block: name above, creation date below. */
  243 |   async expectOfferCard(index = 1) {
  244 |     const name = await this.proposalTabName(index).boundingBox()
  245 |     const date = await this.proposalTabDate(index).boundingBox()
  246 |     expect(date!.y).toBeGreaterThan(name!.y + name!.height - 1)
  247 |     await expect(this.proposalTabName(index)).not.toHaveText('')
  248 |     await expect(this.proposalTabDate(index)).not.toHaveText('')
  249 |     const card = await this.proposalTab(index).boundingBox()
  250 |     expect(card!.height).toBeGreaterThanOrEqual(60)
  251 |   }
  252 |   /** The reset and fee labels sit on the same desktop line at the same height. */
  253 |   async expectFooterLabelsAligned() {
  254 |     const reset = await this.resetLabel.boundingBox()
  255 |     const fee = await this.feeLabelRow.boundingBox()
  256 |     expect(Math.abs(reset!.y - fee!.y)).toBeLessThanOrEqual(1)
  257 |     expect(Math.abs(reset!.height - fee!.height)).toBeLessThanOrEqual(1)
  258 |   }
  259 |   /** The fee-mode question shares the fee label's line and type size, while
  260 |    *  the radio row is vertically centred on the fee amount field. */
  261 |   async expectFeeModeOptionsCenteredOnFeeInput() {
  262 |     const feeLabel = await this.feeLabel.boundingBox()
  263 |     const modeLabel = await this.feeModeLabel.boundingBox()
  264 |     expect(Math.abs(feeLabel!.y - modeLabel!.y)).toBeLessThanOrEqual(1)
  265 |     const centers = await this.page.evaluate(() => {
  266 |       const box = (selector: string) =>
  267 |         document.querySelector(selector)!.getBoundingClientRect()
  268 |       const input = box('[data-testid="refinance-fee"]')
  269 |       const options = box('[data-testid="refinance-fee-mode-options"]')
  270 |       return {
  271 |         input: input.y + input.height / 2,
  272 |         options: options.y + options.height / 2,
  273 |       }
  274 |     })
  275 |     expect(Math.abs(centers.input - centers.options)).toBeLessThanOrEqual(1)
  276 |     const sizes = await this.page.evaluate(() => {
  277 |       const fee = document.querySelector('[data-testid="refinance-fee-label"]')!
  278 |       const mode = document.querySelector('[data-testid="refinance-fee-mode-label"]')!
  279 |       return [getComputedStyle(fee).fontSize, getComputedStyle(mode).fontSize]
  280 |     })
  281 |     expect(sizes[0]).toBe(sizes[1])
  282 |   }
  283 |   get metrics() { return this.page.getByTestId('refinance-cost-metrics') }
  284 |   get metricExistingCost() { return this.page.getByTestId('refinance-metric-existing-cost') }
  285 |   get metricProposedCost() { return this.page.getByTestId('refinance-metric-proposed-cost') }
  286 |   get metricExistingDuration() { return this.page.getByTestId('refinance-metric-existing-duration') }
  287 |   get metricProposedDuration() { return this.page.getByTestId('refinance-metric-proposed-duration') }
  288 |   proposalCost(index: number) { return this.page.getByTestId(`refinance-proposal-cost-${index}`) }
  289 |   proposalDuration(index: number) { return this.page.getByTestId(`refinance-proposal-duration-${index}`) }
  290 |   get drawsPanel() { return this.page.getByTestId('refinance-draws') }
  291 |   get addDraw() { return this.page.getByTestId('refinance-add-draw') }
  292 |   get drawTotals() { return this.page.getByTestId('refinance-draw-totals') }
  293 |   get drawRows() { return this.page.locator('[data-testid^="refinance-draw-row-"]') }
  294 |   drawTrack(index: number) { return this.page.getByTestId(`refinance-draw-track-${index}`) }
  295 |   drawMonth(index: number) { return this.page.getByTestId(`refinance-draw-month-${index}`) }
  296 |   drawAmount(index: number) { return this.page.getByTestId(`refinance-draw-amount-${index}`) }
  297 |   drawRemove(index: number) { return this.page.getByTestId(`refinance-draw-row-${index}`).getByRole('button') }
  298 |   drawError(index: number) { return this.page.getByTestId(`refinance-draw-error-${index}`) }
  299 |   async addStagedDraw(month: string, amount: string) {
  300 |     await this.addDraw.click()
  301 |     const index = await this.drawRows.count()
  302 |     await this.drawMonth(index).fill(month)
  303 |     await this.drawAmount(index).fill(amount)
  304 |     await this.drawAmount(index).blur()
  305 |   }
  306 |   proposedShare(index: number) { return this.page.getByTestId(`refinance-proposed-share-${index}`) }
  307 |   proposedAmount(index: number) { return this.page.getByTestId(`refinance-proposed-amount-${index}`) }
```
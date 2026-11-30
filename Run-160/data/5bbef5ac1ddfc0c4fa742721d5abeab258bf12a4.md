# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/compare.spec.ts >> mortgage comparison - /compare >> keeps every mix and a short term, with a no-change path when nothing resets
- Location: e2e/tests/ui/compare.spec.ts:736:7

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  getByTestId('compare-rate-chart').locator('.compare-rate-key').locator('span')
Expected: 1
Received: 5
Timeout:  12000ms

Call log:
  - Expect "toHaveCount" getByTestId('compare-rate-chart').locator('.compare-rate-key').locator('span') with timeout 12000ms
  - waiting for getByTestId('compare-rate-chart').locator('.compare-rate-key').locator('span')
    28 × locator resolved to 5 elements
       - unexpected value "5"

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e2]:
    - generic "מדדי מחירים" [ref=e3]:
      - generic [ref=e5]:
        - link "מדד המחירים לצרכן 105.2 hiddentext שינוי חודשי ⭣ 0.1%- שינוי שנתי ⭣ 1.1% מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי" [ref=e6] [cursor=pointer]:
          - /url: https://google.com/search?q=מדד+המחירים+לצרכן
          - text: מדד המחירים לצרכן 105.2
          - generic: hiddentext
          - generic [ref=e7]: שינוי חודשי
          - text: ⭣ 0.1%-
          - generic [ref=e8]: שינוי שנתי
          - text: ⭣ 1.1%
          - generic [ref=e9]: מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי
        - link "מדד תשומה בבנייה למגורים 104.4 hiddentext שינוי חודשי ⭡ 0.4%+ שינוי שנתי ⭡ 3.9%+ מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא" [ref=e10] [cursor=pointer]:
          - /url: https://google.com/search?q=מדד+תשומה+בבנייה+למגורים
          - text: מדד תשומה בבנייה למגורים 104.4
          - generic: hiddentext
          - generic [ref=e11]: שינוי חודשי
          - text: ⭡ 0.4%+
          - generic [ref=e12]: שינוי שנתי
          - text: ⭡ 3.9%+
          - generic [ref=e13]: מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא
        - link "מדד תשומה בבנייה למבני מסחר ומשרדים 136.4 hiddentext שינוי חודשי ⭡ 0.1%+ שינוי שנתי ⭡ 3.2%+ מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא" [ref=e14] [cursor=pointer]:
          - /url: https://google.com/search?q=מדד+תשומה+בבנייה+למבני+מסחר+ומשרדים
          - text: מדד תשומה בבנייה למבני מסחר ומשרדים 136.4
          - generic: hiddentext
          - generic [ref=e15]: שינוי חודשי
          - text: ⭡ 0.1%+
          - generic [ref=e16]: שינוי שנתי
          - text: ⭡ 3.2%+
          - generic [ref=e17]: מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא
    - generic "מחירי שוק" [ref=e18]:
      - generic [ref=e20]:
        - generic [ref=e21]:
          - generic [ref=e22]: TA-35
          - generic [ref=e23]:
            - generic [ref=e24]: 3,993.91
            - generic [ref=e25]: +1.34% ⭡
          - generic [ref=e26]: "TA-35: 3,993.91 (+1.34%) · רמת המדד בנקודות"
        - generic [ref=e27]:
          - generic [ref=e28]: GOLD
          - generic [ref=e29]:
            - generic [ref=e30]: $3,681.90
            - generic [ref=e31]: +0.37% ⭡
          - generic [ref=e32]: "GOLD: $3,681.90 (+0.37%) · חוזה עתידי (COMEX)"
        - generic [ref=e33]:
          - generic [ref=e34]: USD/ILS
          - generic [ref=e35]:
            - generic [ref=e36]: ₪3.3094
            - generic [ref=e37]: "-0.54% ⭣"
          - generic [ref=e38]: "USD/ILS: ₪3.3094 (-0.54%)"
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
            - button "החשבון" [ref=e79] [cursor=pointer]
    - main [ref=e83]:
      - generic [ref=e84]:
        - heading "השוואת תמהילי משכנתא" [level=1] [ref=e86]
        - button "גלישה אל התוכן שמתחת לבאנר" [ref=e87] [cursor=pointer]
      - main [ref=e90]:
        - region "תמהילים" [ref=e91]:
          - generic [ref=e92]:
            - heading "תמהילים" [level=2] [ref=e93]
            - generic [ref=e94]:
              - button "התחבר כדי לשמור" [ref=e95] [cursor=pointer]
              - link "חזרה למחשבון משכנתא" [ref=e96] [cursor=pointer]:
                - /url: /calculators
                - text: חזרה למחשבון משכנתא
                - generic [aria-hidden] [ref=e97]: →
          - generic [ref=e98]:
            - generic [ref=e99]:
              - text: תכלית הרכישה
              - combobox "תכלית הרכישה" [ref=e101] [cursor=pointer]:
                - option "דירה ראשונה (75% מימון)" [selected]
                - option "שדרוג דירה (70% מימון)"
                - option "דירה להשקעה (50% מימון)"
            - generic [ref=e102]:
              - text: סכום המשכנתא
              - generic [ref=e103]:
                - textbox "סכום המשכנתא" [ref=e104]: 1,000,000
                - generic [aria-hidden] [ref=e105]: ₪
            - generic [ref=e106]:
              - text: שווי הנכס
              - generic [ref=e107]:
                - textbox "שווי הנכס" [ref=e108]:
                  - /placeholder: 1,333,500
                - generic [aria-hidden] [ref=e109]: ₪
            - generic [ref=e110]:
              - text: הון עצמי
              - generic [ref=e111]:
                - textbox "הון עצמי" [ref=e112]:
                  - /placeholder: 250,000
                - generic [aria-hidden] [ref=e113]: ₪
            - generic [ref=e114]:
              - text: הכנסה נטו חודשית
              - generic [ref=e115]:
                - textbox "הכנסה נטו חודשית" [ref=e116]:
                  - /placeholder: 69,500
                - generic [aria-hidden] [ref=e117]: ₪
            - generic [ref=e118]:
              - text: תשלום חודשי
              - generic [ref=e119]:
                - textbox "תשלום חודשי" [ref=e120]
                - generic [aria-hidden] [ref=e121]: ₪
            - generic [ref=e122]:
              - text: תשלום חד פעמי
              - generic [ref=e123]:
                - textbox "תשלום חד פעמי" [ref=e124]
                - generic [aria-hidden] [ref=e125]: ₪
          - generic [ref=e126]:
            - generic [ref=e127]:
              - text: דמי תיווך
              - generic [ref=e128]:
                - generic [ref=e129]:
                  - spinbutton "דמי תיווך" [ref=e130]
                  - generic [aria-hidden] [ref=e131]: "%"
                - generic [ref=e132]:
                  - textbox "דמי תיווך - סכום כולל מע\"מ" [ref=e133]:
                    - /placeholder: 23,600
                  - generic [aria-hidden] [ref=e134]: ₪
            - generic [ref=e135]:
              - text: שכר עו"ד
              - generic [ref=e136]:
                - generic [ref=e137]:
                  - spinbutton "שכר עו\"ד" [ref=e138]
                  - generic [aria-hidden] [ref=e139]: "%"
                - generic [ref=e140]:
                  - textbox "שכר עו\"ד - סכום כולל מע\"מ" [ref=e141]:
                    - /placeholder: 7,080
                  - generic [aria-hidden] [ref=e142]: ₪
            - generic [ref=e143]:
              - text: שמאי
              - generic [ref=e144]:
                - textbox "שמאי" [ref=e145]
                - generic [aria-hidden] [ref=e146]: ₪
            - generic [ref=e147]:
              - text: שיפוצים
              - generic [ref=e148]:
                - textbox "שיפוצים" [ref=e149]
                - generic [aria-hidden] [ref=e150]: ₪
            - generic [ref=e151]: הסכומים כוללים מע"מ
        - generic [ref=e152]:
          - generic [ref=e153]:
            - generic [ref=e155]:
              - generic [ref=e156]:
                - generic [ref=e157]:
                  - textbox "שם התמהיל" [ref=e158]:
                    - /placeholder: תמהיל 1
                  - button "שכפול תמהיל" [ref=e160] [cursor=pointer]: ⧉
                - generic [ref=e161]:
                  - generic [ref=e162]: תקופה
                  - generic [ref=e163]:
                    - generic [ref=e164]: "1"
                    - generic [ref=e165]:
                      - slider "תקופה" [ref=e166] [cursor=pointer]: "4"
                      - status [aria-hidden]: "4"
                    - generic [ref=e167]: "30"
                  - generic [ref=e168]: שנים
              - generic [ref=e169]:
                - generic [ref=e172]:
                  - generic [ref=e173]:
                    - generic [ref=e174]: תאריך אישור עקרוני
                    - button "מידע נוסף על תוקף הריבית באישור העקרוני" [ref=e176] [cursor=pointer]:
                      - generic [aria-hidden] [ref=e177]: "?"
                  - textbox "תאריך אישור עקרוני מידע נוסף על תוקף הריבית באישור העקרוני הזינו תאריך בפורמט יום/חודש/שנה, למשל 03/03/2020." [ref=e180]:
                    - /placeholder: dd/mm/yyyy
                  - generic [ref=e181]: הזינו תאריך בפורמט יום/חודש/שנה, למשל 03/03/2020.
                - group "בחירת תמהיל" [ref=e182]:
                  - button "תמהיל 1" [ref=e183] [cursor=pointer]
                  - button "תמהיל 2" [ref=e184] [cursor=pointer]
                  - button "תמהיל 3" [ref=e185] [cursor=pointer]
                  - button "תמהיל מומלץ" [pressed] [ref=e186] [cursor=pointer]
              - group "מסלול 1" [ref=e187]:
                - button "הסר מסלול" [ref=e189] [cursor=pointer]: ×
                - generic [ref=e190]:
                  - text: סוג מסלול
                  - combobox "סוג מסלול" [ref=e192] [cursor=pointer]:
                    - option "פריים" [selected]
                    - option "קבועה לא צמודה"
                    - option "משתנה כל 5 שנים לא צמודה"
                    - option "משתנה כל שנה לא צמודה"
                    - option "קבועה צמודה למדד"
                    - option "משתנה צמודה כל 5 שנים"
                    - option "משתנה צמודה כל שנה"
                - generic [ref=e193]:
                  - text: סכום
                  - generic [ref=e194]:
                    - textbox "סכום" [ref=e195]: 400,000
                    - generic [aria-hidden] [ref=e196]: ₪
                - generic [ref=e197]:
                  - text: תקופה
                  - generic [ref=e198]:
                    - spinbutton "תקופה" [ref=e199]: "4"
                    - generic [ref=e200]: שנים
                - generic [ref=e201]:
                  - text: ריבית
                  - generic [ref=e202]:
                    - spinbutton "ריבית" [ref=e203]: "5.75"
                    - generic [ref=e204]: "%"
                - generic [ref=e205]:
                  - generic [ref=e206]:
                    - text: לוח סילוקין
                    - combobox "לוח סילוקין" [ref=e208] [cursor=pointer]:
                      - option "שפיצר" [selected]
                      - option "קרן שווה"
                  - generic [ref=e210]:
                    - generic [ref=e211]:
                      - generic [ref=e212]:
                        - generic [ref=e213]: גרייס
                        - button "מידע נוסף על גרייס" [ref=e215] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e216]: "?"
                      - generic [ref=e217]:
                        - spinbutton "גרייס" [ref=e218]: "0"
                        - generic [ref=e219]: חודשים
                    - generic [ref=e220]:
                      - generic [ref=e221]: סוג גרייס
                      - combobox "סוג גרייס" [ref=e224] [cursor=pointer]:
                        - option "ריבית בלבד" [selected]
                        - option "גרייס מלא (קרן וריבית)"
              - group "מסלול 2" [ref=e225]:
                - button "הסר מסלול" [ref=e227] [cursor=pointer]: ×
                - generic [ref=e228]:
                  - text: סוג מסלול
                  - combobox "סוג מסלול" [ref=e230] [cursor=pointer]:
                    - option "פריים"
                    - option "קבועה לא צמודה" [selected]
                    - option "משתנה כל 5 שנים לא צמודה"
                    - option "משתנה כל שנה לא צמודה"
                    - option "קבועה צמודה למדד"
                    - option "משתנה צמודה כל 5 שנים"
                    - option "משתנה צמודה כל שנה"
                - generic [ref=e231]:
                  - text: סכום
                  - generic [ref=e232]:
                    - textbox "סכום" [ref=e233]: 340,000
                    - generic [aria-hidden] [ref=e234]: ₪
                - generic [ref=e235]:
                  - text: תקופה
                  - generic [ref=e236]:
                    - spinbutton "תקופה" [ref=e237]: "4"
                    - generic [ref=e238]: שנים
                - generic [ref=e239]:
                  - text: ריבית
                  - generic [ref=e240]:
                    - spinbutton "ריבית" [ref=e241]: "4.5"
                    - generic [ref=e242]: "%"
                - generic [ref=e243]:
                  - generic [ref=e244]:
                    - text: לוח סילוקין
                    - combobox "לוח סילוקין" [ref=e246] [cursor=pointer]:
                      - option "שפיצר" [selected]
                      - option "קרן שווה"
                  - generic [ref=e248]:
                    - generic [ref=e249]:
                      - generic [ref=e250]:
                        - generic [ref=e251]: גרייס
                        - button "מידע נוסף על גרייס" [ref=e253] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e254]: "?"
                      - generic [ref=e255]:
                        - spinbutton "גרייס" [ref=e256]: "0"
                        - generic [ref=e257]: חודשים
                    - generic [ref=e258]:
                      - generic [ref=e259]: סוג גרייס
                      - combobox "סוג גרייס" [ref=e262] [cursor=pointer]:
                        - option "ריבית בלבד" [selected]
                        - option "גרייס מלא (קרן וריבית)"
              - group "מסלול 3" [ref=e263]:
                - button "הסר מסלול" [ref=e265] [cursor=pointer]: ×
                - generic [ref=e266]:
                  - text: סוג מסלול
                  - combobox "סוג מסלול" [ref=e268] [cursor=pointer]:
                    - option "פריים"
                    - option "קבועה לא צמודה"
                    - option "משתנה כל 5 שנים לא צמודה"
                    - option "משתנה כל שנה לא צמודה"
                    - option "קבועה צמודה למדד"
                    - option "משתנה צמודה כל 5 שנים" [selected]
                    - option "משתנה צמודה כל שנה"
                - generic [ref=e269]:
                  - text: סכום
                  - generic [ref=e270]:
                    - textbox "סכום" [ref=e271]: 260,000
                    - generic [aria-hidden] [ref=e272]: ₪
                - generic [ref=e273]:
                  - text: תקופה
                  - generic [ref=e274]:
                    - spinbutton "תקופה" [ref=e275]: "4"
                    - generic [ref=e276]: שנים
                - generic [ref=e277]:
                  - text: ריבית
                  - generic [ref=e278]:
                    - spinbutton "ריבית" [ref=e279]: "3"
                    - generic [ref=e280]: "%"
                - generic [ref=e281]:
                  - generic [ref=e282]:
                    - text: לוח סילוקין
                    - combobox "לוח סילוקין" [ref=e284] [cursor=pointer]:
                      - option "שפיצר" [selected]
                      - option "קרן שווה"
                  - generic [ref=e286]:
                    - generic [ref=e287]:
                      - generic [ref=e288]:
                        - generic [ref=e289]: גרייס
                        - button "מידע נוסף על גרייס" [ref=e291] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e292]: "?"
                      - generic [ref=e293]:
                        - spinbutton "גרייס" [ref=e294]: "0"
                        - generic [ref=e295]: חודשים
                    - generic [ref=e296]:
                      - generic [ref=e297]: סוג גרייס
                      - combobox "סוג גרייס" [ref=e300] [cursor=pointer]:
                        - option "ריבית בלבד" [selected]
                        - option "גרייס מלא (קרן וריבית)"
                  - generic [ref=e301]:
                    - text: מועד עדכון ריבית
                    - combobox "מועד עדכון ריבית" [ref=e303] [cursor=pointer]:
                      - option "כל 12 חודשים"
                      - option "כל 18 חודשים"
                      - option "כל 24 חודשים (2+2)"
                      - option "כל 30 חודשים (שנתיים וחצי)"
                      - option "כל 36 חודשים (3 שנים)"
                      - option "כל 48 חודשים (4 שנים)"
                      - option "כל 60 חודשים (5 שנים)" [selected]
                      - option "כל 84 חודשים (7 שנים)"
                      - option "כל 120 חודשים (10 שנים)"
              - button "הוסף מסלול +" [ref=e304] [cursor=pointer]
            - generic [ref=e306]:
              - generic [ref=e307]:
                - generic [ref=e308]:
                  - textbox "שם התמהיל" [ref=e309]:
                    - /placeholder: תמהיל 2
                  - button "שכפול תמהיל" [ref=e311] [cursor=pointer]: ⧉
                - generic [ref=e312]:
                  - generic [ref=e313]: תקופה
                  - generic [ref=e314]:
                    - generic [ref=e315]: "1"
                    - generic [ref=e316]:
                      - slider "תקופה" [active] [ref=e317] [cursor=pointer]: "4"
                      - status [aria-hidden]: "4"
                    - generic [ref=e318]: "30"
                  - generic [ref=e319]: שנים
              - generic [ref=e320]:
                - generic [ref=e323]:
                  - generic [ref=e324]:
                    - generic [ref=e325]: תאריך אישור עקרוני
                    - button "מידע נוסף על תוקף הריבית באישור העקרוני" [ref=e327] [cursor=pointer]:
                      - generic [aria-hidden] [ref=e328]: "?"
                  - textbox "תאריך אישור עקרוני מידע נוסף על תוקף הריבית באישור העקרוני הזינו תאריך בפורמט יום/חודש/שנה, למשל 03/03/2020." [ref=e331]:
                    - /placeholder: dd/mm/yyyy
                  - generic [ref=e332]: הזינו תאריך בפורמט יום/חודש/שנה, למשל 03/03/2020.
                - group "בחירת תמהיל" [ref=e333]:
                  - button "תמהיל 1" [pressed] [ref=e334] [cursor=pointer]
                  - button "תמהיל 2" [ref=e335] [cursor=pointer]
                  - button "תמהיל 3" [ref=e336] [cursor=pointer]
                  - button "תמהיל מומלץ" [ref=e337] [cursor=pointer]
              - group "מסלול 1" [ref=e338]:
                - generic [ref=e340]:
                  - text: סוג מסלול
                  - combobox "סוג מסלול" [ref=e342] [cursor=pointer]:
                    - option "פריים"
                    - option "קבועה לא צמודה" [selected]
                    - option "משתנה כל 5 שנים לא צמודה"
                    - option "משתנה כל שנה לא צמודה"
                    - option "קבועה צמודה למדד"
                    - option "משתנה צמודה כל 5 שנים"
                    - option "משתנה צמודה כל שנה"
                - generic [ref=e343]:
                  - text: סכום
                  - generic [ref=e344]:
                    - textbox "סכום" [ref=e345]: 1,000,000
                    - generic [aria-hidden] [ref=e346]: ₪
                - generic [ref=e347]:
                  - text: תקופה
                  - generic [ref=e348]:
                    - spinbutton "תקופה" [ref=e349]: "4"
                    - generic [ref=e350]: שנים
                - generic [ref=e351]:
                  - text: ריבית
                  - generic [ref=e352]:
                    - spinbutton "ריבית" [ref=e353]: "4.5"
                    - generic [ref=e354]: "%"
                - generic [ref=e355]:
                  - generic [ref=e356]:
                    - text: לוח סילוקין
                    - combobox "לוח סילוקין" [ref=e358] [cursor=pointer]:
                      - option "שפיצר" [selected]
                      - option "קרן שווה"
                  - generic [ref=e360]:
                    - generic [ref=e361]:
                      - generic [ref=e362]:
                        - generic [ref=e363]: גרייס
                        - button "מידע נוסף על גרייס" [ref=e365] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e366]: "?"
                      - generic [ref=e367]:
                        - spinbutton "גרייס" [ref=e368]: "0"
                        - generic [ref=e369]: חודשים
                    - generic [ref=e370]:
                      - generic [ref=e371]: סוג גרייס
                      - combobox "סוג גרייס" [ref=e374] [cursor=pointer]:
                        - option "ריבית בלבד" [selected]
                        - option "גרייס מלא (קרן וריבית)"
              - button "הוסף מסלול +" [ref=e375] [cursor=pointer]
          - button "הוסף תמהיל +" [ref=e376] [cursor=pointer]
        - generic [ref=e378]:
          - article [ref=e379]:
            - heading "תמהיל 1" [level=2] [ref=e380]
            - generic [ref=e381]:
              - generic [ref=e382]:
                - term [ref=e383]: החזר חודשי ממוצע
                - definition [ref=e384]: ‏23,085 ‏₪
              - generic [ref=e385]:
                - term [ref=e386]: סך התשלומים ל-4 שנים
                - definition [ref=e387]: ‏1,108,102 ‏₪
              - generic [ref=e388]:
                - term [ref=e389]: סך הריבית
                - definition [ref=e390]: ‏97,537 ‏₪
              - generic [ref=e391]:
                - term [ref=e392]: ריבית ממוצעת משוקללת
                - definition [ref=e393]: 4.61%
              - generic [ref=e394]:
                - term [ref=e395]: עלות אשראי כוללת
                - definition [ref=e396]: 9.75%
              - generic [ref=e397]:
                - term [ref=e398]: יחס החזר ממוצע
                - definition [ref=e399]: "1.107"
              - generic [ref=e400]:
                - term [ref=e401]: תקופה
                - definition [ref=e402]: 4 שנים
              - generic [ref=e403]:
                - term [ref=e404]: תמהיל
                - definition [ref=e405]: פריים · קבועה לא צמודה · משתנה צמודה כל 5 שנים
              - generic [ref=e406]:
                - term [ref=e407]: סך המשכנתא
                - definition [ref=e408]: ‏1,000,000 ‏₪
              - generic [ref=e409]:
                - term [ref=e410]: הכנסה נטו מומלצת
                - definition [ref=e411]: ‏70,000 ‏₪
              - generic [ref=e412]:
                - term [ref=e413]: הון עצמי מומלץ לביצוע העסקה
                - definition [ref=e414]: ‏280,680 ‏₪
            - generic [ref=e415]:
              - generic [ref=e416]: ✔️ מימון תקין
              - generic [ref=e417]: ✔️ הכנסה מספיקה (DTI)
              - generic [ref=e418]: ✔️ החזר בתקרה המומלצת
            - generic [ref=e420]:
              - img "תרשים התפלגות התמהיל לפי מסלולים" [ref=e422]:
                - generic [ref=e423] [cursor=pointer]: 40%
                - generic [ref=e425] [cursor=pointer]: 34%
                - generic [ref=e427] [cursor=pointer]: 26%
                - generic [ref=e429]: סך המשכנתא
                - generic [ref=e430]: ₪1M
              - list [ref=e431]:
                - listitem [ref=e432]:
                  - generic [ref=e434]:
                    - generic [ref=e435]: פריים
                    - generic [ref=e436]: ‏400,000 ‏₪ · 40%
                - listitem [ref=e437]:
                  - generic [ref=e439]:
                    - generic [ref=e440]: קבועה לא צמודה
                    - generic [ref=e441]: ‏340,000 ‏₪ · 34%
                - listitem [ref=e442]:
                  - generic [ref=e444]:
                    - generic [ref=e445]: משתנה צמודה כל 5 שנים
                    - generic [ref=e446]: ‏260,000 ‏₪ · 26%
            - generic [ref=e447]:
              - heading "טבלת תשלומים" [level=3] [ref=e448]
              - region "תמהיל 1 · טבלת תשלומים" [ref=e449]:
                - table [ref=e450]:
                  - caption [ref=e451]: טבלת תשלומים
                  - rowgroup [ref=e452]:
                    - row [ref=e453]:
                      - columnheader "שנה" [ref=e454]
                      - columnheader "החזר" [ref=e455]
                      - columnheader "קרן" [ref=e456]
                      - columnheader "ריבית" [ref=e457]
                      - columnheader "יתרה" [ref=e458]
                  - rowgroup [ref=e459]:
                    - row [ref=e460]:
                      - rowheader "1" [ref=e461]
                      - cell "‏22,909 ‏₪" [ref=e462]
                      - cell "‏233,608 ‏₪" [ref=e463]
                      - cell "‏41,299 ‏₪" [ref=e464]
                      - cell "‏770,588 ‏₪" [ref=e465]
                    - row [ref=e466]:
                      - rowheader "2" [ref=e467]
                      - cell "‏23,025 ‏₪" [ref=e468]
                      - cell "‏245,858 ‏₪" [ref=e469]
                      - cell "‏30,443 ‏₪" [ref=e470]
                      - cell "‏528,164 ‏₪" [ref=e471]
                    - row [ref=e472]:
                      - rowheader "3" [ref=e473]
                      - cell "‏23,144 ‏₪" [ref=e474]
                      - cell "‏258,758 ‏₪" [ref=e475]
                      - cell "‏18,965 ‏₪" [ref=e476]
                      - cell "‏271,561 ‏₪" [ref=e477]
                    - row [ref=e478]:
                      - rowheader "4" [ref=e479]
                      - cell "‏23,264 ‏₪" [ref=e480]
                      - cell "‏272,342 ‏₪" [ref=e481]
                      - cell "‏6,830 ‏₪" [ref=e482]
                      - cell "‏0 ‏₪" [ref=e483]
          - article [ref=e484]:
            - 'heading "תמהיל 2 התמהיל המשתלם ביותר: עלות אשראי נמוכה" [level=2] [ref=e485]':
              - text: תמהיל 2
              - generic [ref=e486]: "התמהיל המשתלם ביותר: עלות אשראי נמוכה"
            - generic [ref=e487]:
              - generic [ref=e488]:
                - term [ref=e489]: החזר חודשי ממוצע
                - definition [ref=e490]:
                  - text: ‏22,803 ‏₪
                  - generic [ref=e491]: הטוב ביותר
              - generic [ref=e492]:
                - term [ref=e493]: סך התשלומים ל-4 שנים
                - definition [ref=e494]:
                  - text: ‏1,094,567 ‏₪
                  - generic [ref=e495]: הטוב ביותר
              - generic [ref=e496]:
                - term [ref=e497]: סך הריבית
                - definition [ref=e498]:
                  - text: ‏94,567 ‏₪
                  - generic [ref=e499]: הטוב ביותר
              - generic [ref=e500]:
                - term [ref=e501]: ריבית ממוצעת משוקללת
                - definition [ref=e502]:
                  - text: 4.5%
                  - generic [ref=e503]: הטוב ביותר
              - generic [ref=e504]:
                - term [ref=e505]: עלות אשראי כוללת
                - definition [ref=e506]:
                  - text: 9.46%
                  - generic [ref=e507]: הטוב ביותר
              - generic [ref=e508]:
                - term [ref=e509]: יחס החזר ממוצע
                - definition [ref=e510]:
                  - text: "1.0946"
                  - generic [ref=e511]: הטוב ביותר
              - generic [ref=e512]:
                - term [ref=e513]: תקופה
                - definition [ref=e514]: 4 שנים
              - generic [ref=e515]:
                - term [ref=e516]: תמהיל
                - definition [ref=e517]: קבועה לא צמודה
              - generic [ref=e518]:
                - term [ref=e519]: סך המשכנתא
                - definition [ref=e520]: ‏1,000,000 ‏₪
              - generic [ref=e521]:
                - term [ref=e522]: הכנסה נטו מומלצת
                - definition [ref=e523]:
                  - text: ‏69,500 ‏₪
                  - generic [ref=e524]: הטוב ביותר
              - generic [ref=e525]:
                - term [ref=e526]: הון עצמי מומלץ לביצוע העסקה
                - definition [ref=e527]: ‏280,680 ‏₪
            - generic [ref=e528]:
              - generic [ref=e529]: ✔️ מימון תקין
              - generic [ref=e530]: ✔️ הכנסה מספיקה (DTI)
              - generic [ref=e531]: ✔️ החזר בתקרה המומלצת
            - generic [ref=e533]:
              - img "תרשים התפלגות התמהיל לפי מסלולים" [ref=e535]:
                - generic [ref=e536] [cursor=pointer]: 100%
                - generic [ref=e538]: סך המשכנתא
                - generic [ref=e539]: ₪1M
              - list [ref=e540]:
                - listitem [ref=e541]:
                  - generic [ref=e543]:
                    - generic [ref=e544]: קבועה לא צמודה
                    - generic [ref=e545]: ‏1,000,000 ‏₪ · 100%
            - generic [ref=e546]:
              - heading "טבלת תשלומים" [level=3] [ref=e547]
              - region "תמהיל 2 · טבלת תשלומים" [ref=e548]:
                - table [ref=e549]:
                  - caption [ref=e550]: טבלת תשלומים
                  - rowgroup [ref=e551]:
                    - row [ref=e552]:
                      - columnheader "שנה" [ref=e553]
                      - columnheader "החזר" [ref=e554]
                      - columnheader "קרן" [ref=e555]
                      - columnheader "ריבית" [ref=e556]
                      - columnheader "יתרה" [ref=e557]
                  - rowgroup [ref=e558]:
                    - row [ref=e559]:
                      - rowheader "1" [ref=e560]
                      - cell "‏22,803 ‏₪" [ref=e561]
                      - cell "‏233,417 ‏₪" [ref=e562]
                      - cell "‏40,225 ‏₪" [ref=e563]
                      - cell "‏766,583 ‏₪" [ref=e564]
                    - row [ref=e565]:
                      - rowheader "2" [ref=e566]
                      - cell "‏22,803 ‏₪" [ref=e567]
                      - cell "‏244,140 ‏₪" [ref=e568]
                      - cell "‏29,502 ‏₪" [ref=e569]
                      - cell "‏522,443 ‏₪" [ref=e570]
                    - row [ref=e571]:
                      - rowheader "3" [ref=e572]
                      - cell "‏22,803 ‏₪" [ref=e573]
                      - cell "‏255,356 ‏₪" [ref=e574]
                      - cell "‏18,286 ‏₪" [ref=e575]
                      - cell "‏267,087 ‏₪" [ref=e576]
                    - row [ref=e577]:
                      - rowheader "4" [ref=e578]
                      - cell "‏22,803 ‏₪" [ref=e579]
                      - cell "‏267,087 ‏₪" [ref=e580]
                      - cell "‏6,555 ‏₪" [ref=e581]
                      - cell "‏0 ‏₪" [ref=e582]
        - region "השוואת תזרים מול הבסיס" [ref=e583]:
          - heading "השוואת תזרים מול הבסיס" [level=2] [ref=e584]
          - paragraph [ref=e585]: הבסיס הוא תמהיל 1. ההשוואה על פני 4 שנים (48 חודשים) המשותפות לשני התמהילים. ערך חיובי = התמהיל המושווה עדיף באותו מדד.
          - generic [ref=e586]:
            - article [ref=e587]:
              - 'heading "התמהיל הנוכחי (הבסיס): תמהיל 1" [level=3] [ref=e588]'
              - generic [ref=e589]:
                - generic [ref=e590]:
                  - term [ref=e591]: החזר חודשי ראשון
                  - definition [ref=e592]: ‏22,856 ‏₪
                - generic [ref=e593]:
                  - term [ref=e594]: ריבית עד נקודת ההשוואה
                  - definition [ref=e595]: ‏97,537 ‏₪
                - generic [ref=e596]:
                  - term [ref=e597]: הצמדה עד נקודת ההשוואה
                  - definition [ref=e598]: ‏10,565 ‏₪
                - generic [ref=e599]:
                  - term [ref=e600]: עלויות חד־פעמיות
                  - definition [ref=e601]: ‏45,680 ‏₪
                - generic [ref=e602]:
                  - term [ref=e603]: יתרת קרן בנקודת ההשוואה
                  - definition [ref=e604]: ‏0 ‏₪
                - generic [ref=e605]:
                  - term [ref=e606]: סך תשלומים עד נקודת ההשוואה
                  - definition [ref=e607]: ‏1,153,782 ‏₪
            - article [ref=e608]:
              - heading "תמהיל 2" [level=3] [ref=e609]
              - generic [ref=e610]:
                - generic [ref=e611]:
                  - term [ref=e612]: פער בתשלום החודשי הראשון
                  - definition [ref=e613]: ⁦+53 ₪⁩
                - generic [ref=e614]:
                  - term [ref=e615]: פער בריבית עד נקודת ההשוואה
                  - definition [ref=e616]: ⁦+2,970 ₪⁩
                - generic [ref=e617]:
                  - term [ref=e618]: פער בהצמדה
                  - definition [ref=e619]: ⁦+10,565 ₪⁩
                - generic [ref=e620]:
                  - term [ref=e621]: פער בעלויות חד־פעמיות
                  - definition [ref=e622]: ‏0 ‏₪
                - generic [ref=e623]:
                  - term [ref=e624]: פער ביתרת קרן בנקודת ההשוואה
                  - definition [ref=e625]: ⁦+0 ₪⁩
                - generic [ref=e626]:
                  - term [ref=e627]: תזרים נטו מצטבר
                  - definition [ref=e628]: ⁦+13,535 ₪⁩
              - paragraph [ref=e629]: התמהיל זול יותר כבר מהחודש הראשון
          - paragraph [ref=e630]: ההשוואה כוללת תשלומים חודשיים ועלויות חד־פעמיות בלבד. יתרת הקרן מוצגת בנפרד ואינה נכללת בתזרים, כדי שתקופה ארוכה יותר לא תיראה כחיסכון.
        - region "תשלומים לאורך זמן" [ref=e631]:
          - heading "תשלומים לאורך זמן" [level=2] [ref=e632]
          - generic [ref=e633]:
            - list "מקרא תמהילים" [ref=e634]:
              - listitem [ref=e635]: תמהיל 1
              - listitem [ref=e637]: תמהיל 2
            - generic [ref=e639]:
              - 'heading "הרכב התשלום החודשי: קרן, הצמדה וריבית" [level=3] [ref=e640]'
              - generic [ref=e641]:
                - generic [ref=e642]: קרן נטו
                - generic [ref=e644]: הצמדה
                - generic [ref=e646]: ריבית
              - 'img "גרף הרכב התשלום החודשי: קרן, הצמדה וריבית לפי שנה" [ref=e649]':
                - generic [ref=e678]: ₪0
                - generic [ref=e679]: ₪10K
                - generic [ref=e680]: ₪20K
                - generic [ref=e681]: "1"
                - generic [ref=e682]: "2"
                - generic [ref=e683]: "3"
                - generic [ref=e684]: "4"
                - generic [ref=e685]: תשלום חודשי
              - 'heading "הרכב התשלום החודשי: קרן, הצמדה וריבית" [level=4] [ref=e686]'
              - generic [ref=e687]:
                - table "תמהיל 1" [ref=e688]:
                  - caption [ref=e689]: תמהיל 1
                  - rowgroup [ref=e690]:
                    - row [ref=e691]:
                      - columnheader "שנה" [ref=e692]
                      - columnheader "קרן נטו" [ref=e693]
                      - columnheader "הצמדה" [ref=e694]
                      - columnheader "ריבית" [ref=e695]
                  - rowgroup [ref=e696]:
                    - row [ref=e697]:
                      - rowheader "1" [ref=e698]
                      - cell "‏19,118 ‏₪" [ref=e699]
                      - cell "‏350 ‏₪" [ref=e700]
                      - cell "‏3,442 ‏₪" [ref=e701]
                    - row [ref=e702]:
                      - rowheader "2" [ref=e703]
                      - cell "‏20,202 ‏₪" [ref=e704]
                      - cell "‏286 ‏₪" [ref=e705]
                      - cell "‏2,537 ‏₪" [ref=e706]
                    - row [ref=e707]:
                      - rowheader "3" [ref=e708]
                      - cell "‏21,384 ‏₪" [ref=e709]
                      - cell "‏180 ‏₪" [ref=e710]
                      - cell "‏1,580 ‏₪" [ref=e711]
                    - row [ref=e712]:
                      - rowheader "4" [ref=e713]
                      - cell "‏22,630 ‏₪" [ref=e714]
                      - cell "‏65 ‏₪" [ref=e715]
                      - cell "‏569 ‏₪" [ref=e716]
                - table "תמהיל 2" [ref=e717]:
                  - caption [ref=e718]: תמהיל 2
                  - rowgroup [ref=e719]:
                    - row [ref=e720]:
                      - columnheader "שנה" [ref=e721]
                      - columnheader "קרן נטו" [ref=e722]
                      - columnheader "הצמדה" [ref=e723]
                      - columnheader "ריבית" [ref=e724]
                  - rowgroup [ref=e725]:
                    - row [ref=e726]:
                      - rowheader "1" [ref=e727]
                      - cell "‏19,451 ‏₪" [ref=e728]
                      - cell "‏0 ‏₪" [ref=e729]
                      - cell "‏3,352 ‏₪" [ref=e730]
                    - row [ref=e731]:
                      - rowheader "2" [ref=e732]
                      - cell "‏20,345 ‏₪" [ref=e733]
                      - cell "‏0 ‏₪" [ref=e734]
                      - cell "‏2,458 ‏₪" [ref=e735]
                    - row [ref=e736]:
                      - rowheader "3" [ref=e737]
                      - cell "‏21,280 ‏₪" [ref=e738]
                      - cell "‏0 ‏₪" [ref=e739]
                      - cell "‏1,524 ‏₪" [ref=e740]
                    - row [ref=e741]:
                      - rowheader "4" [ref=e742]
                      - cell "‏22,257 ‏₪" [ref=e743]
                      - cell "‏0 ‏₪" [ref=e744]
                      - cell "‏546 ‏₪" [ref=e745]
            - generic [ref=e746]:
              - heading "יתרת קרן לאורך זמן" [level=3] [ref=e747]
              - img "גרף יתרת קרן לאורך זמן לפי שנה" [ref=e750]:
                - generic [ref=e755]: ₪0
                - generic [ref=e756]: ₪200K
                - generic [ref=e757]: ₪400K
                - generic [ref=e758]: ₪600K
                - generic [ref=e759]: ₪770.6K
                - generic [ref=e760]: "1"
                - generic [ref=e761]: "2"
                - generic [ref=e762]: "3"
                - generic [ref=e763]: "4"
                - generic [ref=e764]: יתרה
              - heading "יתרת קרן לאורך זמן" [level=4] [ref=e765]
              - list [ref=e766]:
                - listitem [ref=e767]: "תמהיל 1: מ-‏770,588 ‏₪ ל-‏0 ‏₪"
                - listitem [ref=e768]: "תמהיל 2: מ-‏766,583 ‏₪ ל-‏0 ‏₪"
            - generic [ref=e769]:
              - heading "סך כל התשלומים" [level=3] [ref=e770]
              - img "גרף סך כל התשלומים לפי שנה" [ref=e773]:
                - generic [ref=e784]: ₪0
                - generic [ref=e785]: ₪500K
                - generic [ref=e786]: ₪1M
                - generic [ref=e787]: "1"
                - generic [ref=e788]: "2"
                - generic [ref=e789]: "3"
                - generic [ref=e790]: "4"
                - generic [ref=e791]: סה"כ שולם
              - heading "סך כל התשלומים" [level=4] [ref=e792]
              - list [ref=e793]:
                - listitem [ref=e794]: "תמהיל 1: מ-‏274,907 ‏₪ ל-‏1,108,102 ‏₪"
                - listitem [ref=e795]: "תמהיל 2: מ-‏273,642 ‏₪ ל-‏1,094,567 ‏₪"
            - generic [ref=e796]:
              - heading "ריבית מצטברת לאורך זמן" [level=3] [ref=e797]
              - generic [ref=e798]:
                - generic [ref=e799]: ריבית שנתית
                - generic [ref=e801]: סה"כ מצטבר
              - img "גרף ריבית מצטברת לאורך זמן לפי שנה" [ref=e804]:
                - generic [ref=e815]: ₪0
                - generic [ref=e816]: ₪10K
                - generic [ref=e817]: ₪20K
                - generic [ref=e818]: ₪30K
                - generic [ref=e819]: ₪40K
                - generic [ref=e820]: ₪50K
                - generic [ref=e821]: ₪0
                - generic [ref=e822]: ₪20K
                - generic [ref=e823]: ₪40K
                - generic [ref=e824]: ₪60K
                - generic [ref=e825]: ₪80K
                - generic [ref=e826]: ₪100K
                - generic [ref=e827]: "1"
                - generic [ref=e828]: "2"
                - generic [ref=e829]: "3"
                - generic [ref=e830]: "4"
                - generic [ref=e831]: ריבית שנתית
                - generic [ref=e832]: ריבית מצטברת
              - heading "ריבית מצטברת לאורך זמן" [level=4] [ref=e833]
              - generic [ref=e834]:
                - table "תמהיל 1" [ref=e835]:
                  - caption [ref=e836]: תמהיל 1
                  - rowgroup [ref=e837]:
                    - row [ref=e838]:
                      - columnheader "שנה" [ref=e839]
                      - columnheader "ריבית שנתית" [ref=e840]
                      - columnheader "סה\"כ מצטבר" [ref=e841]
                  - rowgroup [ref=e842]:
                    - row [ref=e843]:
                      - rowheader "1" [ref=e844]
                      - cell "‏41,299 ‏₪" [ref=e845]
                      - cell "‏41,299 ‏₪" [ref=e846]
                    - row [ref=e847]:
                      - rowheader "2" [ref=e848]
                      - cell "‏30,443 ‏₪" [ref=e849]
                      - cell "‏71,742 ‏₪" [ref=e850]
                    - row [ref=e851]:
                      - rowheader "3" [ref=e852]
                      - cell "‏18,965 ‏₪" [ref=e853]
                      - cell "‏90,707 ‏₪" [ref=e854]
                    - row [ref=e855]:
                      - rowheader "4" [ref=e856]
                      - cell "‏6,830 ‏₪" [ref=e857]
                      - cell "‏97,537 ‏₪" [ref=e858]
                - table "תמהיל 2" [ref=e859]:
                  - caption [ref=e860]: תמהיל 2
                  - rowgroup [ref=e861]:
                    - row [ref=e862]:
                      - columnheader "שנה" [ref=e863]
                      - columnheader "ריבית שנתית" [ref=e864]
                      - columnheader "סה\"כ מצטבר" [ref=e865]
                  - rowgroup [ref=e866]:
                    - row [ref=e867]:
                      - rowheader "1" [ref=e868]
                      - cell "‏40,225 ‏₪" [ref=e869]
                      - cell "‏40,225 ‏₪" [ref=e870]
                    - row [ref=e871]:
                      - rowheader "2" [ref=e872]
                      - cell "‏29,502 ‏₪" [ref=e873]
                      - cell "‏69,726 ‏₪" [ref=e874]
                    - row [ref=e875]:
                      - rowheader "3" [ref=e876]
                      - cell "‏18,286 ‏₪" [ref=e877]
                      - cell "‏88,012 ‏₪" [ref=e878]
                    - row [ref=e879]:
                      - rowheader "4" [ref=e880]
                      - cell "‏6,555 ‏₪" [ref=e881]
                      - cell "‏94,567 ‏₪" [ref=e882]
            - generic [ref=e883]:
              - heading "הצמדה מצטברת לאורך זמן" [level=3] [ref=e884]
              - generic [ref=e885]:
                - generic [ref=e886]: הצמדה שנתית
                - generic [ref=e889]: סה"כ מצטבר
              - img "גרף הצמדה מצטברת לאורך זמן לפי שנה" [ref=e893]:
                - generic [ref=e919]: ₪0
                - generic [ref=e920]: ₪1K
                - generic [ref=e921]: ₪2K
                - generic [ref=e922]: ₪3K
                - generic [ref=e923]: ₪4K
                - generic [ref=e924]: ₪5K
                - generic [ref=e925]: ₪0
                - generic [ref=e926]: ₪2.5K
                - generic [ref=e927]: ₪5K
                - generic [ref=e928]: ₪7.5K
                - generic [ref=e929]: ₪10K
                - generic [ref=e930]: ₪12.5K
                - generic [ref=e931]: "1"
                - generic [ref=e932]: "2"
                - generic [ref=e933]: "3"
                - generic [ref=e934]: "4"
                - generic [ref=e935]: הצמדה שנתית
                - generic [ref=e936]: הצמדה מצטברת
              - heading "הצמדה מצטברת לאורך זמן" [level=4] [ref=e937]
              - generic [ref=e938]:
                - table "תמהיל 1" [ref=e939]:
                  - caption [ref=e940]: תמהיל 1
                  - rowgroup [ref=e941]:
                    - row [ref=e942]:
                      - columnheader "שנה" [ref=e943]
                      - columnheader "הצמדה שנתית" [ref=e944]
                      - columnheader "סה\"כ מצטבר" [ref=e945]
                  - rowgroup [ref=e946]:
                    - row [ref=e947]:
                      - rowheader "1" [ref=e948]
                      - cell "‏4,195 ‏₪" [ref=e949]
                      - cell "‏4,195 ‏₪" [ref=e950]
                    - row [ref=e951]:
                      - rowheader "2" [ref=e952]
                      - cell "‏3,434 ‏₪" [ref=e953]
                      - cell "‏7,629 ‏₪" [ref=e954]
                    - row [ref=e955]:
                      - rowheader "3" [ref=e956]
                      - cell "‏2,155 ‏₪" [ref=e957]
                      - cell "‏9,784 ‏₪" [ref=e958]
                    - row [ref=e959]:
                      - rowheader "4" [ref=e960]
                      - cell "‏781 ‏₪" [ref=e961]
                      - cell "‏10,565 ‏₪" [ref=e962]
                - table "תמהיל 2" [ref=e963]:
                  - caption [ref=e964]: תמהיל 2
                  - rowgroup [ref=e965]:
                    - row [ref=e966]:
                      - columnheader "שנה" [ref=e967]
                      - columnheader "הצמדה שנתית" [ref=e968]
                      - columnheader "סה\"כ מצטבר" [ref=e969]
                  - rowgroup [ref=e970]:
                    - row [ref=e971]:
                      - rowheader "1" [ref=e972]
                      - cell "‏0 ‏₪" [ref=e973]
                      - cell "‏0 ‏₪" [ref=e974]
                    - row [ref=e975]:
                      - rowheader "2" [ref=e976]
                      - cell "‏0 ‏₪" [ref=e977]
                      - cell "‏0 ‏₪" [ref=e978]
                    - row [ref=e979]:
                      - rowheader "3" [ref=e980]
                      - cell "‏0 ‏₪" [ref=e981]
                      - cell "‏0 ‏₪" [ref=e982]
                    - row [ref=e983]:
                      - rowheader "4" [ref=e984]
                      - cell "‏0 ‏₪" [ref=e985]
                      - cell "‏0 ‏₪" [ref=e986]
            - generic [ref=e987]:
              - heading "עמלת פירעון מוקדם לאורך זמן" [level=3] [ref=e988]
              - img "גרף עמלת פירעון מוקדם לאורך זמן לפי שנה" [ref=e991]:
                - generic [ref=e1000]: ₪0
                - generic [ref=e1001]: ₪100
                - generic [ref=e1002]: ₪200
                - generic [ref=e1003]: "1"
                - generic [ref=e1004]: "2"
                - generic [ref=e1005]: "3"
                - generic [ref=e1006]: "4"
                - generic [ref=e1007]: עמלת היוון
              - heading "עמלת פירעון מוקדם לאורך זמן" [level=4] [ref=e1008]
              - list [ref=e1009]:
                - listitem [ref=e1010]: "תמהיל 1: מ-‏0 ‏₪ ל-‏85 ‏₪"
                - listitem [ref=e1011]: "תמהיל 2: מ-‏0 ‏₪ ל-‏249 ‏₪"
            - generic [ref=e1012]:
              - heading "החזר חודשי לפי תרחיש ריבית" [level=3] [ref=e1013]
              - generic [ref=e1014]:
                - generic [ref=e1015]: ללא שינוי
                - list "מועדי עדכון ריבית לכל תמהיל" [ref=e1017]:
                  - listitem "תמהיל 1, ללא עדכון ריבית" [ref=e1018]:
                    - generic [ref=e1020]: תמהיל 1
                    - generic [ref=e1021]: ללא עדכון ריבית
                  - listitem "תמהיל 2, ללא עדכון ריבית" [ref=e1022]:
                    - generic [ref=e1024]: תמהיל 2
                    - generic [ref=e1025]: ללא עדכון ריבית
              - img "גרף החזר חודשי לפי תרחישי ריבית לכל תמהיל, עם טווח תרחישים מוצלל ומועדי עדכון מסומנים" [ref=e1027]:
                - generic [ref=e1029]: ₪22.5K
                - generic [ref=e1030]: ₪23K
                - generic [ref=e1031]: ₪23.5K
                - generic [ref=e1032]: "1"
                - generic [ref=e1033]: "2"
                - generic [ref=e1034]: "3"
                - generic [ref=e1035]: "4"
                - generic [ref=e1036]: תשלום חודשי
              - paragraph [ref=e1037]: אין מועד עדכון ריבית בתוך התקופה, ולכן כל התרחישים זהים והגרף מציג קו אחד לכל תמהיל.
              - heading "החזר חודשי לפי תרחיש ריבית" [level=4] [ref=e1038]
              - generic [ref=e1039]:
                - table "החזר חודשי לפי שנה ותרחיש ריבית עבור תמהיל 1" [ref=e1040]:
                  - caption [ref=e1041]: תמהיל 1
                  - rowgroup [ref=e1042]:
                    - row [ref=e1043]:
                      - columnheader "שנה" [ref=e1044]
                      - columnheader "ללא שינוי" [ref=e1045]
                  - rowgroup [ref=e1046]:
                    - row [ref=e1047]:
                      - rowheader "1" [ref=e1048]
                      - cell "‏22,856 ‏₪" [ref=e1049]
                    - row [ref=e1050]:
                      - rowheader "2" [ref=e1051]
                      - cell "‏22,971 ‏₪" [ref=e1052]
                    - row [ref=e1053]:
                      - rowheader "3" [ref=e1054]
                      - cell "‏23,089 ‏₪" [ref=e1055]
                    - row [ref=e1056]:
                      - rowheader "4" [ref=e1057]
                      - cell "‏23,209 ‏₪" [ref=e1058]
                - table "החזר חודשי לפי שנה ותרחיש ריבית עבור תמהיל 2" [ref=e1059]:
                  - caption [ref=e1060]: תמהיל 2
                  - rowgroup [ref=e1061]:
                    - row [ref=e1062]:
                      - columnheader "שנה" [ref=e1063]
                      - columnheader "ללא שינוי" [ref=e1064]
                  - rowgroup [ref=e1065]:
                    - row [ref=e1066]:
                      - rowheader "1" [ref=e1067]
                      - cell "‏22,803 ‏₪" [ref=e1068]
                    - row [ref=e1069]:
                      - rowheader "2" [ref=e1070]
                      - cell "‏22,803 ‏₪" [ref=e1071]
                    - row [ref=e1072]:
                      - rowheader "3" [ref=e1073]
                      - cell "‏22,803 ‏₪" [ref=e1074]
                    - row [ref=e1075]:
                      - rowheader "4" [ref=e1076]
                      - cell "‏22,803 ‏₪" [ref=e1077]
        - paragraph [ref=e1078]: ההשוואה מבוססת על אותם חישובים כמו המחשבון הראשי והיא הערכה כללית בלבד - אינה הצעה או אישור הלוואה.
    - contentinfo [ref=e1079]:
      - generic [ref=e1080]:
        - generic [ref=e1081]: makeyev finance © 2026
        - generic [ref=e1082]:
          - paragraph [ref=e1083]:
            - link "ראשי" [ref=e1084] [cursor=pointer]:
              - /url: /
          - text: ·
          - paragraph [ref=e1085]:
            - link "השירות שלנו" [ref=e1086] [cursor=pointer]:
              - /url: /services
          - text: ·
          - paragraph [ref=e1087]:
            - link "מחשבון משכנתא" [ref=e1088] [cursor=pointer]:
              - /url: /calculators
          - text: ·
          - paragraph [ref=e1089]:
            - link "מאמרים" [ref=e1090] [cursor=pointer]:
              - /url: /articles
          - text: ·
          - paragraph [ref=e1091]:
            - link "צרו קשר" [ref=e1092] [cursor=pointer]:
              - /url: /contact
      - generic [ref=e1093]:
        - link [ref=e1094] [cursor=pointer]:
          - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - link [ref=e1097] [cursor=pointer]:
          - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
        - link [ref=e1100] [cursor=pointer]:
          - /url: https://wa.me/972527729974?text=What's%20up%3F
        - link [ref=e1103] [cursor=pointer]:
          - /url: tel:0527729974
  - alert [ref=e1106]
```

# Test source

```ts
  676 |     await expect(chart).toContainText('החזר חודשי לפי תרחיש ריבית')
  677 | 
  678 |     // A card in the trend gallery, not a section of its own: one heading level
  679 |     // per panel and the shared mix legend above.
  680 |     await expect(page.getByTestId('compare-trends').getByTestId('compare-rate-chart')).toHaveCount(1)
  681 |     await expect(page.getByTestId('compare-rate-scenarios')).toHaveCount(0)
  682 | 
  683 |     // One no-change line and one shaded +1pp/-1pp band per mix, plus a vertical
  684 |     // marker at every contractual reset. The band replaces the two step strokes
  685 |     // so several mixes stay readable.
  686 |     await expect(chart.locator('.compare-trend-line')).toHaveCount(1)
  687 |     await expect(chart.locator('.compare-rate-band')).toHaveCount(1)
  688 |     await expect(chart.locator('.compare-rate-key span')).toHaveCount(2)
  689 |     await expect(chart.locator('.compare-rate-key')).toContainText("טווח: ±1 נק'")
  690 |     // Every priced mix resets, so there is no missing-range caption.
  691 |     await expect(page.getByTestId('compare-rate-chart-note')).toHaveCount(0)
  692 |     // The panel names each mix's own reset years next to it.
  693 |     const resetList = chart.locator('.compare-rate-mix-list')
  694 |     await expect(resetList.locator('li')).toHaveCount(1)
  695 |     await expect(resetList).toContainText('עדכוני ריבית')
  696 |     await expect(resetList).toContainText('6')
  697 |     await expect(resetList).toContainText('11')
  698 |     const markers = await chart.locator('.forecast-reset-line').count()
  699 |     expect(markers).toBeGreaterThan(0)
  700 | 
  701 |     // Graph only: the old table cards are gone from the page. The same figures
  702 |     // stay available to screen readers as a table per mix.
  703 |     await expect(chart.locator('.table-wrap')).toHaveCount(0)
  704 |     const table = page.getByTestId('compare-rate-table-0')
  705 |     await expect(table).toHaveCount(1)
  706 |     expect(await table.locator('tbody tr').count()).toBeGreaterThan(0)
  707 |     await expect(table.locator('tbody tr.is-reset')).toHaveCount(markers)
  708 |     await expect(table.locator('tbody tr').first().locator('td')).toHaveCount(3)
  709 | 
  710 |     const amounts = async (rowIndex: number) =>
  711 |       (await table.locator('tbody tr').nth(rowIndex).locator('td').allTextContents()).map((text) =>
  712 |         Number(text.replace(/[^\d.]/g, '')),
  713 |       )
  714 | 
  715 |     const firstReset = table.locator('tbody tr.is-reset').first()
  716 |     const resetYear = Number(await firstReset.locator('th').textContent())
  717 |     // Before the reset all three paths pay the same; at the reset year the
  718 |     // +1pp path pays more and the -1pp path pays less.
  719 |     const before = await amounts(resetYear - 2)
  720 |     expect(before[1]).toBe(before[0])
  721 |     expect(before[2]).toBe(before[0])
  722 |     const after = await amounts(resetYear - 1)
  723 |     expect(after[1]).toBeGreaterThan(after[0])
  724 |     expect(after[2]).toBeLessThan(after[0])
  725 | 
  726 |     // Pricing the second mix adds its own no-change line and range band, and
  727 |     // its own data table, so the mixes are read against each other on one
  728 |     // chart and share the one gallery legend.
  729 |     await page.getByTestId('compare-preset-2-basket4').click()
  730 |     await expect(chart.locator('.compare-trend-line')).toHaveCount(2)
  731 |     await expect(chart.locator('.compare-rate-band')).toHaveCount(2)
  732 |     await expect(page.getByTestId('compare-trend-legend').locator('li')).toHaveCount(2)
  733 |     await expect(page.getByTestId('compare-rate-table-1')).toHaveCount(1)
  734 |   })
  735 | 
  736 |   test('keeps every mix and a short term, with a no-change path when nothing resets', async ({
  737 |     page,
  738 |   }) => {
  739 |     await page.goto('/compare')
  740 |     const chart = page.getByTestId('compare-rate-chart')
  741 | 
  742 |     // A fixed-only second mix has no contractual reset. It still draws its base
  743 |     // payment path, so both mixes are on the chart instead of only the first;
  744 |     // only the first mix contributes a shaded scenario band.
  745 |     await page.getByTestId('compare-preset-2-basket1').click()
  746 |     await expect(chart.locator('.compare-trend-line')).toHaveCount(2)
  747 |     await expect(chart.locator('.compare-rate-band')).toHaveCount(1)
  748 |     await expect(page.getByTestId('compare-trend-legend').locator('li')).toHaveCount(2)
  749 |     // The caption explains why the fixed mix has one line while the variable
  750 |     // mix has a shaded range, and the reset list says which is which.
  751 |     const note = page.getByTestId('compare-rate-chart-note')
  752 |     await expect(note).toContainText('מועד עדכון ריבית חוזי')
  753 |     const resetList = chart.locator('.compare-rate-mix-list')
  754 |     await expect(resetList.locator('li')).toHaveCount(2)
  755 |     await expect(resetList).toContainText('עדכוני ריבית')
  756 |     await expect(resetList).toContainText('ללא עדכון ריבית')
  757 |     const secondTable = page.getByTestId('compare-rate-table-1')
  758 |     await expect(secondTable).toHaveCount(1)
  759 |     // Its table has only the no-change column: there is no step to price.
  760 |     await expect(secondTable.locator('tbody tr').first().locator('td')).toHaveCount(1)
  761 | 
  762 |     // A term shorter than the five-year reset cycle empties the reset set. The
  763 |     // panel used to disappear; now each mix keeps its no-change path.
  764 |     await page.getByTestId('compare-term-1').fill('4')
  765 |     await page.getByTestId('compare-term-2').fill('4')
  766 |     await expect(chart).toBeVisible()
  767 |     await expect(chart.locator('.compare-trend-line')).toHaveCount(2)
  768 |     await expect(chart.locator('.compare-rate-band')).toHaveCount(0)
  769 |     await expect(chart.locator('.forecast-reset-line')).toHaveCount(0)
  770 |     await expect(note).toContainText('אין מועד עדכון ריבית')
  771 |     await expect(resetList.locator('li')).toHaveCount(2)
  772 |     await expect(resetList).toContainText('ללא עדכון ריבית')
  773 |     await expect(resetList).not.toContainText('עדכוני ריבית')
  774 |     // Only the no-change line is keyed, since no step path is drawn.
  775 |     const key = chart.locator('.compare-rate-key')
> 776 |     await expect(key.locator('span')).toHaveCount(1)
      |                                       ^ Error: expect(locator).toHaveCount(expected) failed
  777 |     await expect(key).toContainText('ללא שינוי')
  778 |     await expect(chart).not.toContainText('עלייה של')
  779 |     // Both mixes still expose a one-column data table.
  780 |     await expect(
  781 |       page.getByTestId('compare-rate-table-0').locator('tbody tr').first().locator('td'),
  782 |     ).toHaveCount(1)
  783 |     await expect(secondTable.locator('tbody tr').first().locator('td')).toHaveCount(1)
  784 |   })
  785 | 
  786 |   test('a mix that ends early drops to the axis on the interest chart only', async ({ page }) => {
  787 |     await page.goto('/compare')
  788 |     // Two priced mixes, terms 10 and 20.
  789 |     await page.getByTestId('compare-preset-2-basket4').click()
  790 |     await page.getByTestId('compare-term-1').fill('10')
  791 |     await page.getByTestId('compare-term-2').fill('20')
  792 | 
  793 |     const readLines = async (metric: string) =>
  794 |       (await page.getByTestId(`compare-trend-${metric}`).evaluate((node) => {
  795 |         return Array.from(node.querySelectorAll('.compare-trend-line')).map((path) => {
  796 |           const tokens = (path.getAttribute('d') ?? '').trim().split(/\s+/)
  797 |           const points: { x: number; y: number }[] = []
  798 |           for (let index = 0; index + 2 < tokens.length; index += 3) {
  799 |             points.push({ x: Number(tokens[index + 1]), y: Number(tokens[index + 2]) })
  800 |           }
  801 |           return points
  802 |         })
  803 |       })) as { x: number; y: number }[][]
  804 | 
  805 |     // The 10-year mix is drawn to year 10 and no further on balance and total:
  806 |     // 10 points against the 20-year mix's 20, and no vertical closing segment.
  807 |     for (const metric of ['balance', 'total']) {
  808 |       const lines = await readLines(metric)
  809 |       expect(lines, metric).toHaveLength(2)
  810 |       expect(lines.map((line) => line.length).sort((a, b) => a - b), metric).toEqual([10, 20])
  811 |       for (const line of lines) {
  812 |         expect(
  813 |           line[line.length - 1].x,
  814 |           `${metric} ends on a year step, not a vertical drop`,
  815 |         ).not.toBe(line[line.length - 2].x)
  816 |       }
  817 |     }
  818 | 
  819 |     // Cumulative interest closes the finished mix with a vertical drop to the
  820 |     // chart's baseline at year 10: 10 real years plus the terminator.
  821 |     const interest = await readLines('interest')
  822 |     expect(interest).toHaveLength(2)
  823 |     expect(interest.map((line) => line.length).sort((a, b) => a - b)).toEqual([11, 20])
  824 |     const short = interest.find((line) => line.length === 11)!
  825 |     const long = interest.find((line) => line.length === 20)!
  826 |     const previous = short[short.length - 2]
  827 |     const last = short[short.length - 1]
  828 |     expect(last.x).toBe(previous.x)
  829 |     expect(last.y).toBeGreaterThan(previous.y)
  830 |     // The drop is at year 10 (the long mix's tenth yearly point) and lands on
  831 |     // the lowest y of the plot, i.e. the zero axis.
  832 |     expect(last.x).toBe(long[9].x)
  833 |     expect(last.y).toBe(Math.max(...interest.flat().map((point) => point.y)))
  834 |     // The running mix still ends on a year step, with no drop of its own.
  835 |     expect(long[long.length - 1].x).not.toBe(long[long.length - 2].x)
  836 |   })
  837 | 
  838 |   test('each priced card shows its mix donut above the yearly payments table', async ({ page }) => {
  839 |     await page.addInitScript(() => localStorage.setItem('site_language', 'hebrew'))
  840 |     await page.goto('/compare')
  841 |     const table = page.getByTestId('compare-schedule-1')
  842 |     await expect(table).toBeVisible()
  843 |     await expect(page.getByTestId('compare-schedule-1-scroll')).toBeVisible()
  844 | 
  845 |     // The composition donut sits directly above the table and carries the same
  846 |     // data as text in its legend (never chart-only): the seeded basket4 mix is
  847 |     // three slices, each with a type name, amount and share.
  848 |     const donut = page.getByTestId('compare-mix-donut-1')
  849 |     await expect(donut).toBeVisible()
  850 |     await expect(donut.locator('svg')).toBeVisible()
  851 |     await expect(donut.locator('.mix-legend li')).toHaveCount(3)
  852 |     await expect(donut.locator('.mix-legend li').first()).toContainText('%')
  853 |     const donutBox = (await donut.boundingBox())!
  854 |     const tableBox = (await table.boundingBox())!
  855 |     expect(donutBox.y + donutBox.height).toBeLessThanOrEqual(tableBox.y + 1)
  856 | 
  857 |     // The scroll container hides its scrollbar but stays scrollable.
  858 |     const hidden = (await page.getByTestId('compare-schedule-1-scroll').evaluate(
  859 |       (node) => getComputedStyle(node).scrollbarWidth,
  860 |     )) as string
  861 |     expect(hidden).toBe('none')
  862 | 
  863 |     // With no bar to drag, the scroller takes keyboard focus itself, and its
  864 |     // region name says which mix's table it is.
  865 |     const scroller = page.getByTestId('compare-schedule-1-scroll')
  866 |     await expect(scroller).toHaveAttribute('role', 'region')
  867 |     await expect(scroller).toHaveAttribute('tabindex', '0')
  868 |     await scroller.scrollIntoViewIfNeeded()
  869 |     await scroller.focus()
  870 |     await expect(scroller).toBeFocused()
  871 |     await page.keyboard.press('PageDown')
  872 |     await expect
  873 |       .poll(() => scroller.evaluate((node) => node.scrollTop))
  874 |       .toBeGreaterThan(0)
  875 |     // The blank card has neither a table nor a donut.
  876 |     await expect(page.getByTestId('compare-schedule-2')).toHaveCount(0)
```
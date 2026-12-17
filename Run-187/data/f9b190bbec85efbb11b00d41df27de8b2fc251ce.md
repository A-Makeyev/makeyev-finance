# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/refinanceProposal.spec.ts >> proposal layout 1024 he light
- Location: e2e/tests/ui/refinanceProposal.spec.ts:657:11

# Error details

```
Error: expect(received).toBeLessThanOrEqual(expected)

Expected: <= 1
Received:    148
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e2]:
    - generic "מדדי מחירים" [ref=e3]:
      - generic [ref=e4]:
        - generic [ref=e5]:
          - link "מדד המחירים לצרכן 106 שינוי חודשי ⭡ 0.4%+ מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי" [ref=e6] [cursor=pointer]:
            - /url: https://google.com/search?q=מדד+המחירים+לצרכן
            - text: מדד המחירים לצרכן 106
            - generic [ref=e7]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e8]: מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי
          - link "מדד תשומה בבנייה למגורים 106 שינוי חודשי ⭡ 0.4%+ מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא" [ref=e9] [cursor=pointer]:
            - /url: https://google.com/search?q=תשומה+בבניין+מגורים
            - text: מדד תשומה בבנייה למגורים 106
            - generic [ref=e10]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e11]: מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא
          - link "מדד תשומה בבנייה למבני מסחר ומשרדים 106 שינוי חודשי ⭡ 0.4%+ מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא" [ref=e12] [cursor=pointer]:
            - /url: https://google.com/search?q=תשומה+בבניין+מסחר+ומשרדים
            - text: מדד תשומה בבנייה למבני מסחר ומשרדים 106
            - generic [ref=e13]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e14]: מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא
        - generic [aria-hidden] [ref=e15]:
          - link [ref=e16] [cursor=pointer]:
            - /url: https://google.com/search?q=מדד+המחירים+לצרכן
            - text: מדד המחירים לצרכן 106
            - generic [ref=e17]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e18]: מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי
          - link [ref=e19] [cursor=pointer]:
            - /url: https://google.com/search?q=תשומה+בבניין+מגורים
            - text: מדד תשומה בבנייה למגורים 106
            - generic [ref=e20]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e21]: מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא
          - link [ref=e22] [cursor=pointer]:
            - /url: https://google.com/search?q=תשומה+בבניין+מסחר+ומשרדים
            - text: מדד תשומה בבנייה למבני מסחר ומשרדים 106
            - generic [ref=e23]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e24]: מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא
        - generic [aria-hidden] [ref=e25]:
          - link [ref=e26] [cursor=pointer]:
            - /url: https://google.com/search?q=מדד+המחירים+לצרכן
            - text: מדד המחירים לצרכן 106
            - generic [ref=e27]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e28]: מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי
          - link [ref=e29] [cursor=pointer]:
            - /url: https://google.com/search?q=תשומה+בבניין+מגורים
            - text: מדד תשומה בבנייה למגורים 106
            - generic [ref=e30]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e31]: מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא
          - link [ref=e32] [cursor=pointer]:
            - /url: https://google.com/search?q=תשומה+בבניין+מסחר+ומשרדים
            - text: מדד תשומה בבנייה למבני מסחר ומשרדים 106
            - generic [ref=e33]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e34]: מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא
        - generic [aria-hidden] [ref=e35]:
          - link [ref=e36] [cursor=pointer]:
            - /url: https://google.com/search?q=מדד+המחירים+לצרכן
            - text: מדד המחירים לצרכן 106
            - generic [ref=e37]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e38]: מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי
          - link [ref=e39] [cursor=pointer]:
            - /url: https://google.com/search?q=תשומה+בבניין+מגורים
            - text: מדד תשומה בבנייה למגורים 106
            - generic [ref=e40]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e41]: מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא
          - link [ref=e42] [cursor=pointer]:
            - /url: https://google.com/search?q=תשומה+בבניין+מסחר+ומשרדים
            - text: מדד תשומה בבנייה למבני מסחר ומשרדים 106
            - generic [ref=e43]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e44]: מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא
        - generic [aria-hidden] [ref=e45]:
          - link [ref=e46] [cursor=pointer]:
            - /url: https://google.com/search?q=מדד+המחירים+לצרכן
            - text: מדד המחירים לצרכן 106
            - generic [ref=e47]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e48]: מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי
          - link [ref=e49] [cursor=pointer]:
            - /url: https://google.com/search?q=תשומה+בבניין+מגורים
            - text: מדד תשומה בבנייה למגורים 106
            - generic [ref=e50]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e51]: מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא
          - link [ref=e52] [cursor=pointer]:
            - /url: https://google.com/search?q=תשומה+בבניין+מסחר+ומשרדים
            - text: מדד תשומה בבנייה למבני מסחר ומשרדים 106
            - generic [ref=e53]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e54]: מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא
        - generic [aria-hidden] [ref=e55]:
          - link [ref=e56] [cursor=pointer]:
            - /url: https://google.com/search?q=מדד+המחירים+לצרכן
            - text: מדד המחירים לצרכן 106
            - generic [ref=e57]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e58]: מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי
          - link [ref=e59] [cursor=pointer]:
            - /url: https://google.com/search?q=תשומה+בבניין+מגורים
            - text: מדד תשומה בבנייה למגורים 106
            - generic [ref=e60]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e61]: מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא
          - link [ref=e62] [cursor=pointer]:
            - /url: https://google.com/search?q=תשומה+בבניין+מסחר+ומשרדים
            - text: מדד תשומה בבנייה למבני מסחר ומשרדים 106
            - generic [ref=e63]: שינוי חודשי
            - text: ⭡ 0.4%+
            - generic [ref=e64]: מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא
    - generic "מחירי שוק" [ref=e65]:
      - generic [ref=e66]:
        - generic [ref=e67]:
          - generic [ref=e68]:
            - generic [ref=e69]: TA-35
            - generic [ref=e70]:
              - generic [ref=e71]: 4,255.37
              - generic [ref=e72]: +0.85% ⭡
            - generic [ref=e73]: "TA-35: 4,255.37 (+0.85%) · רמת המדד בנקודות"
          - generic [ref=e74]:
            - generic [ref=e75]: GOLD
            - generic [ref=e76]:
              - generic [ref=e77]: $3,697.30
              - generic [ref=e78]: +1.61% ⭡
            - generic [ref=e79]: "GOLD: $3,697.30 (+1.61%) · חוזה עתידי (COMEX)"
          - generic [ref=e80]:
            - generic [ref=e81]: USD/ILS
            - generic [ref=e82]:
              - generic [ref=e83]: ₪3.3641
              - generic [ref=e84]: "-0.43% ⭣"
            - generic [ref=e85]: "USD/ILS: ₪3.3641 (-0.43%)"
        - generic [aria-hidden] [ref=e86]:
          - generic [ref=e87]:
            - generic [ref=e88]: TA-35
            - generic [ref=e89]:
              - generic [ref=e90]: 4,255.37
              - generic [ref=e91]: +0.85% ⭡
            - generic [ref=e92]: "TA-35: 4,255.37 (+0.85%) · רמת המדד בנקודות"
          - generic [ref=e93]:
            - generic [ref=e94]: GOLD
            - generic [ref=e95]:
              - generic [ref=e96]: $3,697.30
              - generic [ref=e97]: +1.61% ⭡
            - generic [ref=e98]: "GOLD: $3,697.30 (+1.61%) · חוזה עתידי (COMEX)"
          - generic [ref=e99]:
            - generic [ref=e100]: USD/ILS
            - generic [ref=e101]:
              - generic [ref=e102]: ₪3.3641
              - generic [ref=e103]: "-0.43% ⭣"
            - generic [ref=e104]: "USD/ILS: ₪3.3641 (-0.43%)"
        - generic [aria-hidden] [ref=e105]:
          - generic [ref=e106]:
            - generic [ref=e107]: TA-35
            - generic [ref=e108]:
              - generic [ref=e109]: 4,255.37
              - generic [ref=e110]: +0.85% ⭡
            - generic [ref=e111]: "TA-35: 4,255.37 (+0.85%) · רמת המדד בנקודות"
          - generic [ref=e112]:
            - generic [ref=e113]: GOLD
            - generic [ref=e114]:
              - generic [ref=e115]: $3,697.30
              - generic [ref=e116]: +1.61% ⭡
            - generic [ref=e117]: "GOLD: $3,697.30 (+1.61%) · חוזה עתידי (COMEX)"
          - generic [ref=e118]:
            - generic [ref=e119]: USD/ILS
            - generic [ref=e120]:
              - generic [ref=e121]: ₪3.3641
              - generic [ref=e122]: "-0.43% ⭣"
            - generic [ref=e123]: "USD/ILS: ₪3.3641 (-0.43%)"
        - generic [aria-hidden] [ref=e124]:
          - generic [ref=e125]:
            - generic [ref=e126]: TA-35
            - generic [ref=e127]:
              - generic [ref=e128]: 4,255.37
              - generic [ref=e129]: +0.85% ⭡
            - generic [ref=e130]: "TA-35: 4,255.37 (+0.85%) · רמת המדד בנקודות"
          - generic [ref=e131]:
            - generic [ref=e132]: GOLD
            - generic [ref=e133]:
              - generic [ref=e134]: $3,697.30
              - generic [ref=e135]: +1.61% ⭡
            - generic [ref=e136]: "GOLD: $3,697.30 (+1.61%) · חוזה עתידי (COMEX)"
          - generic [ref=e137]:
            - generic [ref=e138]: USD/ILS
            - generic [ref=e139]:
              - generic [ref=e140]: ₪3.3641
              - generic [ref=e141]: "-0.43% ⭣"
            - generic [ref=e142]: "USD/ILS: ₪3.3641 (-0.43%)"
        - generic [aria-hidden] [ref=e143]:
          - generic [ref=e144]:
            - generic [ref=e145]: TA-35
            - generic [ref=e146]:
              - generic [ref=e147]: 4,255.37
              - generic [ref=e148]: +0.85% ⭡
            - generic [ref=e149]: "TA-35: 4,255.37 (+0.85%) · רמת המדד בנקודות"
          - generic [ref=e150]:
            - generic [ref=e151]: GOLD
            - generic [ref=e152]:
              - generic [ref=e153]: $3,697.30
              - generic [ref=e154]: +1.61% ⭡
            - generic [ref=e155]: "GOLD: $3,697.30 (+1.61%) · חוזה עתידי (COMEX)"
          - generic [ref=e156]:
            - generic [ref=e157]: USD/ILS
            - generic [ref=e158]:
              - generic [ref=e159]: ₪3.3641
              - generic [ref=e160]: "-0.43% ⭣"
            - generic [ref=e161]: "USD/ILS: ₪3.3641 (-0.43%)"
        - generic [aria-hidden] [ref=e162]:
          - generic [ref=e163]:
            - generic [ref=e164]: TA-35
            - generic [ref=e165]:
              - generic [ref=e166]: 4,255.37
              - generic [ref=e167]: +0.85% ⭡
            - generic [ref=e168]: "TA-35: 4,255.37 (+0.85%) · רמת המדד בנקודות"
          - generic [ref=e169]:
            - generic [ref=e170]: GOLD
            - generic [ref=e171]:
              - generic [ref=e172]: $3,697.30
              - generic [ref=e173]: +1.61% ⭡
            - generic [ref=e174]: "GOLD: $3,697.30 (+1.61%) · חוזה עתידי (COMEX)"
          - generic [ref=e175]:
            - generic [ref=e176]: USD/ILS
            - generic [ref=e177]:
              - generic [ref=e178]: ₪3.3641
              - generic [ref=e179]: "-0.43% ⭣"
            - generic [ref=e180]: "USD/ILS: ₪3.3641 (-0.43%)"
    - navigation [ref=e181]:
      - checkbox
      - link "ראשי" [ref=e183] [cursor=pointer]:
        - /url: /
      - generic:
        - list:
          - listitem [ref=e184]:
            - link "ראשי" [ref=e185] [cursor=pointer]:
              - /url: /
          - listitem [ref=e186]:
            - link "השירות שלנו" [ref=e187] [cursor=pointer]:
              - /url: /services
          - listitem [ref=e188]:
            - button "כלי משכנתא" [ref=e189] [cursor=pointer]
            - link [ref=e193] [cursor=pointer]:
              - /url: /calculators
              - generic [ref=e196]: מחשבון משכנתא
            - link [ref=e197] [cursor=pointer]:
              - /url: /compare
              - generic [ref=e200]: השוואת תמהילים
            - link [ref=e201] [cursor=pointer]:
              - /url: /refinance
              - generic [ref=e204]: מחזור משכנתא
          - listitem [ref=e205]:
            - link "מאמרים" [ref=e206] [cursor=pointer]:
              - /url: /articles
          - listitem [ref=e207]:
            - link "חנות" [ref=e208] [cursor=pointer]:
              - /url: /shop
          - listitem [ref=e209]:
            - link "צרו קשר" [ref=e210] [cursor=pointer]:
              - /url: /contact
          - generic [ref=e211]:
            - listitem [ref=e212]:
              - link [ref=e213] [cursor=pointer]:
                - /url: tel:0527729974
            - listitem [ref=e216]:
              - link [ref=e217] [cursor=pointer]:
                - /url: https://wa.me/972527729974?text=What's%20up%3F
            - listitem [ref=e220]:
              - link [ref=e221] [cursor=pointer]:
                - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
            - listitem [ref=e224]:
              - link [ref=e225] [cursor=pointer]:
                - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - list [ref=e228]:
          - listitem [ref=e229]:
            - link "מועדפים" [ref=e230] [cursor=pointer]:
              - /url: /shop/wishlist
            - link "עגלה" [ref=e233] [cursor=pointer]:
              - /url: /shop/bag
          - listitem [ref=e238]:
            - button "החשבון" [ref=e240] [cursor=pointer]
      - generic [ref=e244] [cursor=pointer]
    - main [ref=e248]:
      - main [ref=e249]:
        - generic [ref=e250]:
          - generic [ref=e251]:
            - link "חזרה להשוואת תמהילים" [ref=e252] [cursor=pointer]:
              - /url: /compare
              - generic [aria-hidden] [ref=e253]: ←
              - text: חזרה להשוואת תמהילים
            - heading "מחזור משכנתא" [level=1] [ref=e254]
            - paragraph [ref=e255]: השוואת המשכנתא הקיימת להצעה חדשה. החישוב מבוסס על היתרה, יתרת התשלומים והריבית שהזנתם; שינויי ריבית עתידיים מחושבים לפי מועד העדכון הרשום והשינוי שתזינו, ובמסלולים צמודים ההצמדה מחושבת לפי הנחת המדד של המערכת.
          - generic [ref=e257]:
            - tablist "הצעות המיחזור" [ref=e258]:
              - tab "הצעה 1 17 בדצמ׳ 2026" [selected] [ref=e259] [cursor=pointer]:
                - generic [ref=e260]: הצעה 1
                - generic [ref=e261]: 17 בדצמ׳ 2026
              - button "הוספת הצעה" [ref=e262] [cursor=pointer]
            - button "התחבר כדי לשמור" [ref=e266] [cursor=pointer]
          - generic [ref=e269]:
            - generic [ref=e270]:
              - generic [ref=e272]:
                - heading "המשכנתא הקיימת" [level=2] [ref=e274]
                - link "העלאת מסמך" [ref=e275] [cursor=pointer]:
                  - /url: /login?next=/refinance
              - generic [ref=e277]:
                - generic [ref=e278]:
                  - generic [ref=e279]: הנחת שינוי ריבית
                  - button "מידע נוסף על הנחת שינוי הריבית" [ref=e281] [cursor=pointer]:
                    - generic [aria-hidden] [ref=e282]: "?"
                - generic [ref=e283]:
                  - textbox "הנחת שינוי ריבית מידע נוסף על הנחת שינוי הריבית נק׳" [ref=e284]: "0"
                  - generic [ref=e285]: נק׳
              - generic [ref=e286]:
                - group "מסלול 1" [ref=e287]:
                  - generic [ref=e289]:
                    - generic [ref=e290]:
                      - text: סוג מסלול
                      - combobox "סוג מסלול" [ref=e292] [cursor=pointer]:
                        - option "לא ידוע"
                        - option "פריים"
                        - option "קבועה לא צמודה" [selected]
                        - option "משתנה כל 5 שנים לא צמודה"
                        - option "משתנה כל שנה לא צמודה"
                        - option "קבועה צמודה למדד"
                        - option "משתנה צמודה כל 5 שנים"
                        - option "משתנה צמודה כל שנה"
                    - generic [ref=e293]:
                      - text: יתרת קרן נוכחית
                      - generic [ref=e294]:
                        - textbox "יתרת קרן נוכחית ₪" [ref=e295]: 100,000
                        - generic [ref=e296]: ₪
                    - generic [ref=e297]:
                      - generic [ref=e298]:
                        - generic [ref=e299]: בלון בסיום התקופה
                        - button "מידע נוסף על הבלון" [ref=e301] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e302]: "?"
                      - generic [ref=e303]:
                        - textbox "בלון בסיום התקופה מידע נוסף על הבלון %" [ref=e304]
                        - generic [ref=e305]: "%"
                    - generic [ref=e306]:
                      - text: ריבית שנתית נוכחית
                      - generic [ref=e307]:
                        - textbox "ריבית שנתית נוכחית %" [ref=e308]: "6"
                        - generic [ref=e309]: "%"
                    - generic [ref=e310]:
                      - text: תשלומים שנותרו
                      - generic [ref=e311]:
                        - textbox "תשלומים שנותרו חודשים" [ref=e312]: "120"
                        - generic [ref=e313]: חודשים
                    - generic [ref=e314]:
                      - text: לוח סילוקין
                      - combobox "לוח סילוקין" [ref=e316] [cursor=pointer]:
                        - option "לא ידוע"
                        - option "שפיצר" [selected]
                        - option "קרן שווה"
                  - button "הסר מסלול" [ref=e317] [cursor=pointer]
                - group "מסלול 2" [ref=e320]:
                  - generic [ref=e322]:
                    - generic [ref=e323]:
                      - text: סוג מסלול
                      - combobox "סוג מסלול" [ref=e325] [cursor=pointer]:
                        - option "לא ידוע"
                        - option "פריים"
                        - option "קבועה לא צמודה" [selected]
                        - option "משתנה כל 5 שנים לא צמודה"
                        - option "משתנה כל שנה לא צמודה"
                        - option "קבועה צמודה למדד"
                        - option "משתנה צמודה כל 5 שנים"
                        - option "משתנה צמודה כל שנה"
                    - generic [ref=e326]:
                      - text: יתרת קרן נוכחית
                      - generic [ref=e327]:
                        - textbox "יתרת קרן נוכחית ₪" [ref=e328]
                        - generic [ref=e329]: ₪
                    - generic [ref=e330]:
                      - generic [ref=e331]:
                        - generic [ref=e332]: בלון בסיום התקופה
                        - button "מידע נוסף על הבלון" [ref=e334] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e335]: "?"
                      - generic [ref=e336]:
                        - textbox "בלון בסיום התקופה מידע נוסף על הבלון %" [ref=e337]
                        - generic [ref=e338]: "%"
                    - generic [ref=e339]:
                      - text: ריבית שנתית נוכחית
                      - generic [ref=e340]:
                        - textbox "ריבית שנתית נוכחית %" [ref=e341]
                        - generic [ref=e342]: "%"
                    - generic [ref=e343]:
                      - text: תשלומים שנותרו
                      - generic [ref=e344]:
                        - textbox "תשלומים שנותרו חודשים" [ref=e345]
                        - generic [ref=e346]: חודשים
                    - generic [ref=e347]:
                      - text: לוח סילוקין
                      - combobox "לוח סילוקין" [ref=e349] [cursor=pointer]:
                        - option "לא ידוע"
                        - option "שפיצר" [selected]
                        - option "קרן שווה"
                  - status [ref=e350]: "חסר מידע: יתרת קרן"
                  - button "הסר מסלול" [ref=e351] [cursor=pointer]
              - button "הוסף מסלול" [active] [ref=e355] [cursor=pointer]
            - tabpanel "הצעה 1 17 בדצמ׳ 2026" [ref=e358]:
              - generic [ref=e362]:
                - heading "ההצעה החדשה" [level=2] [ref=e363]
                - button "מידע נוסף על הקרן בהצעה" [ref=e365] [cursor=pointer]:
                  - generic [aria-hidden] [ref=e366]: "?"
              - generic [ref=e367]:
                - generic [ref=e368]:
                  - generic [ref=e369]:
                    - generic [ref=e370]:
                      - generic [ref=e371]: עמלת פירעון מאומתת
                      - button "מידע נוסף על עמלת הפירעון" [ref=e373] [cursor=pointer]:
                        - generic [aria-hidden] [ref=e374]: "?"
                    - generic [ref=e375]:
                      - textbox "עמלת פירעון מאומתת מידע נוסף על עמלת הפירעון" [ref=e376]
                      - generic [aria-hidden] [ref=e377]: ₪
                  - group "איך משולמת העמלה?" [ref=e378]:
                    - generic [ref=e380]:
                      - generic [ref=e381]:
                        - radio "במזומן" [checked] [ref=e382]
                        - text: במזומן
                      - generic [ref=e383]:
                        - radio "מגולגלת לקרן" [ref=e384]
                        - text: מגולגלת לקרן
                - generic [ref=e386]:
                  - heading "פריסת משיכות מידע נוסף על פריסת המשיכות" [level=3] [ref=e388]:
                    - generic [ref=e389]:
                      - generic [ref=e390]: פריסת משיכות
                      - button "מידע נוסף על פריסת המשיכות" [ref=e392] [cursor=pointer]:
                        - generic [aria-hidden] [ref=e393]: "?"
                  - button "הוספת משיכה" [ref=e394] [cursor=pointer]
              - generic [ref=e397]:
                - group "מסלול 1" [ref=e398]:
                  - generic [ref=e400]:
                    - generic [ref=e401]:
                      - text: סוג מסלול
                      - combobox "סוג מסלול" [ref=e403] [cursor=pointer]:
                        - option "פריים"
                        - option "קבועה לא צמודה" [selected]
                        - option "משתנה כל 5 שנים לא צמודה"
                        - option "משתנה כל שנה לא צמודה"
                        - option "קבועה צמודה למדד"
                        - option "משתנה צמודה כל 5 שנים"
                        - option "משתנה צמודה כל שנה"
                    - generic [ref=e404]:
                      - text: נתח מהקרן
                      - generic [ref=e405]:
                        - textbox "נתח מהקרן %" [ref=e406]: "50"
                        - generic [ref=e407]: "%"
                    - generic [ref=e408]:
                      - text: ריבית שנתית
                      - generic [ref=e409]:
                        - textbox "ריבית שנתית %" [ref=e410]: "5"
                        - generic [ref=e411]: "%"
                    - generic [ref=e412]:
                      - generic [ref=e413]:
                        - generic [ref=e414]: בלון בסיום התקופה
                        - button "מידע נוסף על הבלון" [ref=e416] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e417]: "?"
                      - generic [ref=e418]:
                        - textbox "בלון בסיום התקופה מידע נוסף על הבלון %" [ref=e419]
                        - generic [ref=e420]: "%"
                    - generic [ref=e421]:
                      - text: תקופה חדשה
                      - generic [ref=e422]:
                        - textbox "תקופה חדשה שנים" [ref=e423]: "20"
                        - generic [ref=e424]: שנים
                    - generic [ref=e425]:
                      - text: לוח סילוקין
                      - combobox "לוח סילוקין" [ref=e427] [cursor=pointer]:
                        - option "שפיצר" [selected]
                        - option "קרן שווה"
                  - paragraph [ref=e428]: "קרן במסלול: ‏50,000 ‏₪"
                  - button "הסר מסלול" [ref=e429] [cursor=pointer]
                - group "מסלול 2" [ref=e432]:
                  - generic [ref=e434]:
                    - generic [ref=e435]:
                      - text: סוג מסלול
                      - combobox "סוג מסלול" [ref=e437] [cursor=pointer]:
                        - option "פריים"
                        - option "קבועה לא צמודה" [selected]
                        - option "משתנה כל 5 שנים לא צמודה"
                        - option "משתנה כל שנה לא צמודה"
                        - option "קבועה צמודה למדד"
                        - option "משתנה צמודה כל 5 שנים"
                        - option "משתנה צמודה כל שנה"
                    - generic [ref=e438]:
                      - text: נתח מהקרן
                      - generic [ref=e439]:
                        - textbox "נתח מהקרן %" [ref=e440]: "50"
                        - generic [ref=e441]: "%"
                    - generic [ref=e442]:
                      - text: ריבית שנתית
                      - generic [ref=e443]:
                        - textbox "ריבית שנתית %" [ref=e444]: "5"
                        - generic [ref=e445]: "%"
                    - generic [ref=e446]:
                      - generic [ref=e447]:
                        - generic [ref=e448]: בלון בסיום התקופה
                        - button "מידע נוסף על הבלון" [ref=e450] [cursor=pointer]:
                          - generic [aria-hidden] [ref=e451]: "?"
                      - generic [ref=e452]:
                        - textbox "בלון בסיום התקופה מידע נוסף על הבלון %" [ref=e453]
                        - generic [ref=e454]: "%"
                    - generic [ref=e455]:
                      - text: תקופה חדשה
                      - generic [ref=e456]:
                        - textbox "תקופה חדשה שנים" [ref=e457]: "20"
                        - generic [ref=e458]: שנים
                    - generic [ref=e459]:
                      - text: לוח סילוקין
                      - combobox "לוח סילוקין" [ref=e461] [cursor=pointer]:
                        - option "שפיצר" [selected]
                        - option "קרן שווה"
                  - paragraph [ref=e462]: "קרן במסלול: ‏50,000 ‏₪"
                  - button "הסר מסלול" [ref=e463] [cursor=pointer]
              - button "הוסף מסלול" [ref=e467] [cursor=pointer]
          - paragraph [ref=e470]: החישוב הוא הערכה לפי הנתונים שהוזנו ואינו הצעה, אישור או התחייבות של בנק. עמלת הפירעון חייבת להילקח מדוח רשמי; המערכת אינה ממציאה עמלה חסרה.
    - contentinfo [ref=e471]:
      - generic [ref=e472]:
        - generic [ref=e473]: makeyev finance © 2026
        - generic [ref=e474]:
          - paragraph [ref=e475]:
            - link "ראשי" [ref=e476] [cursor=pointer]:
              - /url: /
          - text: ·
          - paragraph [ref=e477]:
            - link "השירות שלנו" [ref=e478] [cursor=pointer]:
              - /url: /services
          - text: ·
          - paragraph [ref=e479]:
            - link "מחשבון משכנתא" [ref=e480] [cursor=pointer]:
              - /url: /calculators
          - text: ·
          - paragraph [ref=e481]:
            - link "מאמרים" [ref=e482] [cursor=pointer]:
              - /url: /articles
          - text: ·
          - paragraph [ref=e483]:
            - link "צרו קשר" [ref=e484] [cursor=pointer]:
              - /url: /contact
      - generic [ref=e485]:
        - link [ref=e486] [cursor=pointer]:
          - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - link [ref=e489] [cursor=pointer]:
          - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
        - link [ref=e492] [cursor=pointer]:
          - /url: https://wa.me/972527729974?text=What's%20up%3F
        - link [ref=e495] [cursor=pointer]:
          - /url: tel:0527729974
  - alert [ref=e498]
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
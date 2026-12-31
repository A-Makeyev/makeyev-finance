# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/refinanceProposal.spec.ts >> holds the form with a loader while a saved plan loads on reload
- Location: e2e/tests/ui/refinanceProposal.spec.ts:91:5

# Error details

```
Error: page.waitForFunction: EvalError: Evaluating a string as JavaScript violates the following Content Security Policy directive because 'unsafe-eval' is not an allowed source of script: script-src 'self' 'unsafe-inline'".

    at eval (<anonymous>)
    at predicate (eval at evaluate (:311:30), <anonymous>:4:60)
    at next (eval at evaluate (:311:30), <anonymous>:29:33)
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
        - generic [ref=e21]: SPY
        - generic [ref=e26]: QQQ
        - generic [ref=e31]: TA-35
        - generic [ref=e36]: GOLD
        - generic [ref=e41]: BTC
        - generic [ref=e46]: USD/ILS
    - navigation [ref=e51]:
      - checkbox "תפריט ניווט"
      - link "ראשי" [ref=e53] [cursor=pointer]:
        - /url: /
      - generic [ref=e54]:
        - list [ref=e55]:
          - listitem [ref=e56]:
            - link "ראשי" [ref=e57] [cursor=pointer]:
              - /url: /
          - listitem [ref=e58]:
            - link "השירות שלנו" [ref=e59] [cursor=pointer]:
              - /url: /services
          - listitem [ref=e60]:
            - button "כלי משכנתא" [ref=e61] [cursor=pointer]
          - listitem [ref=e65]:
            - link "מאמרים" [ref=e66] [cursor=pointer]:
              - /url: /articles
          - listitem [ref=e67]:
            - link "חנות" [ref=e68] [cursor=pointer]:
              - /url: /shop
          - listitem [ref=e69]:
            - link "צרו קשר" [ref=e70] [cursor=pointer]:
              - /url: /contact
          - listitem [ref=e71]:
            - list [ref=e72]:
              - listitem [ref=e73]:
                - link "התקשרו אלינו" [ref=e74] [cursor=pointer]:
                  - /url: tel:0527729974
              - listitem [ref=e77]:
                - link "שליחת הודעת וואטסאפ" [ref=e78] [cursor=pointer]:
                  - /url: https://wa.me/972527729974?text=What's%20up%3F
              - listitem [ref=e81]:
                - link "ניווט ב-Waze" [ref=e82] [cursor=pointer]:
                  - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
              - listitem [ref=e85]:
                - link "שליחת מייל" [ref=e86] [cursor=pointer]:
                  - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - list [ref=e89]:
          - listitem [ref=e90]:
            - link "מועדפים" [ref=e91] [cursor=pointer]:
              - /url: /shop/wishlist
            - link "עגלה" [ref=e94] [cursor=pointer]:
              - /url: /shop/bag
          - listitem [ref=e99]:
            - button "Test User" [ref=e101] [cursor=pointer]:
              - generic [aria-hidden] [ref=e102]: TU
    - main [ref=e103]:
      - generic [ref=e105]:
        - generic [ref=e106]:
          - link "חזרה להשוואת תמהילים" [ref=e107] [cursor=pointer]:
            - /url: /compare
            - generic [aria-hidden] [ref=e108]: ←
            - text: חזרה להשוואת תמהילים
          - heading "מחזור משכנתא" [level=1] [ref=e109]
          - paragraph [ref=e110]: השוואת המשכנתא הקיימת להצעה חדשה. החישוב מבוסס על היתרה, יתרת התשלומים והריבית שהזנתם; שינויי ריבית עתידיים מחושבים לפי מועד העדכון הרשום והשינוי שתזינו, ובמסלולים צמודים ההצמדה מחושבת לפי הנחת המדד של המערכת.
        - generic [ref=e112]:
          - status [ref=e113]:
            - generic [ref=e116]: טוען את תוכנית המיחזור...
          - generic [ref=e117]: טוען את תוכנית המיחזור...
    - contentinfo [ref=e138]:
      - generic [ref=e139]:
        - generic [ref=e140]: makeyev finance © 2026
        - generic [ref=e141]:
          - paragraph [ref=e142]:
            - link "ראשי" [ref=e143] [cursor=pointer]:
              - /url: /
          - text: ·
          - paragraph [ref=e144]:
            - link "השירות שלנו" [ref=e145] [cursor=pointer]:
              - /url: /services
          - text: ·
          - paragraph [ref=e146]:
            - link "מחשבון משכנתא" [ref=e147] [cursor=pointer]:
              - /url: /calculators
          - text: ·
          - paragraph [ref=e148]:
            - link "מאמרים" [ref=e149] [cursor=pointer]:
              - /url: /articles
          - text: ·
          - paragraph [ref=e150]:
            - link "צרו קשר" [ref=e151] [cursor=pointer]:
              - /url: /contact
      - generic [ref=e152]:
        - link "שליחת מייל" [ref=e153] [cursor=pointer]:
          - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
        - link "ניווט ב-Waze" [ref=e156] [cursor=pointer]:
          - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
        - link "שליחת הודעת וואטסאפ" [ref=e159] [cursor=pointer]:
          - /url: https://wa.me/972527729974?text=What's%20up%3F
        - link "התקשרו אלינו" [ref=e162] [cursor=pointer]:
          - /url: tel:0527729974
  - alert [ref=e165]
```
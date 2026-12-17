# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/compare.spec.ts >> mortgage comparison - /compare >> compares cash flow against the baseline and keeps the remaining debt separate
- Location: e2e/tests/ui/compare.spec.ts:105:7

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: getByTestId('compare-cashflow-break-even-2')
Expected substring: "החודש הראשון"
Timeout: 12000ms
Error: element(s) not found

Call log:
  - Expect "toContainText" getByTestId('compare-cashflow-break-even-2') with timeout 12000ms
  - waiting for getByTestId('compare-cashflow-break-even-2')

```

```yaml
- link "מדד המחירים לצרכן 105 hiddentext שינוי חודשי ⭣ 0.2%- שינוי שנתי ⭡ 1.4%+ מדד המחירים לצרכן עוקב אחר השינוי במחירים שמשקי הבית משלמים על סל מוצרים ושירותים · המדד שלפיו מוצמדים מסלולי משכנתא צמודים, ולכן עלייתו מגדילה את החוב הצמוד ואת ההחזר החודשי":
  - /url: https://google.com/search?q=מדד+המחירים+לצרכן
- link "מדד תשומה בבנייה למגורים 104.8 hiddentext שינוי חודשי ⭡ 0.4%+ שינוי שנתי ⭣ 3.7% מדד תשומה בבנייה למגורים עוקב אחר עלות החומרים והעבודה בבנייה למגורים · משפיע על עלות בניית דירה חדשה, ולכן על מחירי הדירות החדשות ולא ישירות על ההחזר במשכנתא":
  - /url: https://google.com/search?q=מדד+תשומה+בבנייה+למגורים
- link "מדד תשומה בבנייה למבני מסחר ומשרדים 137.1 hiddentext שינוי חודשי ⭡ 0.5%+ שינוי שנתי ⭣ 2.9% מדד תשומה בבנייה למבני מסחר ומשרדים עוקב אחר עלות התשומות בענף · משפיע על עלויות הבנייה של נכסים מסחריים ומשרדים, ולא ישירות על ההחזר במשכנתא":
  - /url: https://google.com/search?q=מדד+תשומה+בבנייה+למבני+מסחר+ומשרדים
- text: "TA-35 4,255.37 +0.85% ⭡ TA-35: 4,255.37 (+0.85%) · רמת המדד בנקודות GOLD $3,695.50 +1.56% ⭡ GOLD: $3,695.50 (+1.56%) · חוזה עתידי (COMEX) USD/ILS ₪3.3641 -0.43% ⭣ USD/ILS: ₪3.3641 (-0.43%)"
- navigation:
  - checkbox
  - link "ראשי":
    - /url: /
  - list:
    - listitem:
      - link "ראשי":
        - /url: /
    - listitem:
      - link "השירות שלנו":
        - /url: /services
    - listitem:
      - button "כלי משכנתא"
    - listitem:
      - link "מאמרים":
        - /url: /articles
    - listitem:
      - link "חנות":
        - /url: /shop
    - listitem:
      - link "צרו קשר":
        - /url: /contact
    - listitem:
      - link:
        - /url: tel:0527729974
    - listitem:
      - link:
        - /url: https://wa.me/972527729974?text=What's%20up%3F
    - listitem:
      - link:
        - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
    - listitem:
      - link:
        - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
  - list:
    - listitem:
      - link "מועדפים":
        - /url: /shop/wishlist
      - link "עגלה":
        - /url: /shop/bag
    - listitem:
      - button "החשבון"
- main:
  - heading "השוואת תמהילי משכנתא" [level=1]
  - button "גלישה אל התוכן שמתחת לבאנר"
  - main:
    - region "תמהילים":
      - heading "תמהילים" [level=2]
      - button "התחבר כדי לשמור"
      - link "חזרה למחשבון משכנתא":
        - /url: /calculators
      - text: תכלית הרכישה
      - combobox "תכלית הרכישה":
        - option "דירה ראשונה (75% מימון)" [selected]
        - option "שדרוג דירה (70% מימון)"
        - option "דירה להשקעה (50% מימון)"
      - text: סכום המשכנתא
      - textbox "סכום המשכנתא": 1,000,000
      - text: שווי הנכס
      - textbox "שווי הנכס":
        - /placeholder: 1,333,500
      - text: הון עצמי
      - textbox "הון עצמי":
        - /placeholder: 250,000
      - text: הכנסה נטו חודשית
      - textbox "הכנסה נטו חודשית":
        - /placeholder: 23,500
      - text: תשלום חודשי
      - textbox "תשלום חודשי"
      - text: תשלום חד פעמי
      - textbox "תשלום חד פעמי"
      - text: דמי תיווך
      - spinbutton "דמי תיווך"
      - textbox "דמי תיווך - סכום כולל מע\"מ":
        - /placeholder: 23,600
      - text: שכר עו"ד
      - spinbutton "שכר עו\"ד"
      - textbox "שכר עו\"ד - סכום כולל מע\"מ":
        - /placeholder: 7,080
      - text: שמאי
      - textbox "שמאי"
      - text: שיפוצים
      - textbox "שיפוצים"
      - text: הסכומים כוללים מע"מ
    - textbox "שם התמהיל":
      - /placeholder: תמהיל 1
    - button "הסר תמהיל": ×
    - text: תקופה 1
    - slider "תקופה": "15"
    - text: 30 שנים תאריך אישור עקרוני
    - button "מידע נוסף על תוקף הריבית באישור העקרוני"
    - textbox "תאריך אישור עקרוני מידע נוסף על תוקף הריבית באישור העקרוני הזינו תאריך בפורמט יום/חודש/שנה, למשל 03/03/2020.":
      - /placeholder: dd/mm/yyyy
    - text: הזינו תאריך בפורמט יום/חודש/שנה, למשל 03/03/2020.
    - group "בחירת תמהיל":
      - button "תמהיל 1"
      - button "תמהיל 2"
      - button "תמהיל 3"
      - button "תמהיל מומלץ" [pressed]
    - group "מסלול 1":
      - text: מסלול 1
      - button "הסר מסלול": ×
      - text: סוג מסלול
      - combobox "סוג מסלול":
        - option "פריים" [selected]
        - option "קבועה לא צמודה"
        - option "משתנה כל 5 שנים לא צמודה"
        - option "משתנה כל שנה לא צמודה"
        - option "קבועה צמודה למדד"
        - option "משתנה צמודה כל 5 שנים"
        - option "משתנה צמודה כל שנה"
      - text: סכום
      - textbox "סכום": 400,000
      - text: תקופה
      - spinbutton "תקופה": "15"
      - text: שנים ריבית
      - spinbutton "ריבית": "5.75"
      - text: "% לוח סילוקין"
      - combobox "לוח סילוקין":
        - option "שפיצר" [selected]
        - option "קרן שווה"
      - text: גרייס
      - button "מידע נוסף על גרייס"
      - spinbutton "גרייס": "0"
      - text: חודשים סוג גרייס
      - combobox "סוג גרייס":
        - option "ריבית בלבד" [selected]
        - option "גרייס מלא (קרן וריבית)"
    - group "מסלול 2":
      - text: מסלול 2
      - button "הסר מסלול": ×
      - text: סוג מסלול
      - combobox "סוג מסלול":
        - option "פריים"
        - option "קבועה לא צמודה" [selected]
        - option "משתנה כל 5 שנים לא צמודה"
        - option "משתנה כל שנה לא צמודה"
        - option "קבועה צמודה למדד"
        - option "משתנה צמודה כל 5 שנים"
        - option "משתנה צמודה כל שנה"
      - text: סכום
      - textbox "סכום": 340,000
      - text: תקופה
      - spinbutton "תקופה": "15"
      - text: שנים ריבית
      - spinbutton "ריבית": "4.5"
      - text: "% לוח סילוקין"
      - combobox "לוח סילוקין":
        - option "שפיצר" [selected]
        - option "קרן שווה"
      - text: גרייס
      - button "מידע נוסף על גרייס"
      - spinbutton "גרייס": "0"
      - text: חודשים סוג גרייס
      - combobox "סוג גרייס":
        - option "ריבית בלבד" [selected]
        - option "גרייס מלא (קרן וריבית)"
    - group "מסלול 3":
      - text: מסלול 3
      - button "הסר מסלול": ×
      - text: סוג מסלול
      - combobox "סוג מסלול":
        - option "פריים"
        - option "קבועה לא צמודה"
        - option "משתנה כל 5 שנים לא צמודה"
        - option "משתנה כל שנה לא צמודה"
        - option "קבועה צמודה למדד"
        - option "משתנה צמודה כל 5 שנים" [selected]
        - option "משתנה צמודה כל שנה"
      - text: סכום
      - textbox "סכום": 260,000
      - text: תקופה
      - spinbutton "תקופה": "15"
      - text: שנים ריבית
      - spinbutton "ריבית": "3"
      - text: "% לוח סילוקין"
      - combobox "לוח סילוקין":
        - option "שפיצר" [selected]
        - option "קרן שווה"
      - text: גרייס
      - button "מידע נוסף על גרייס"
      - spinbutton "גרייס": "0"
      - text: חודשים סוג גרייס
      - combobox "סוג גרייס":
        - option "ריבית בלבד" [selected]
        - option "גרייס מלא (קרן וריבית)"
      - text: מועד עדכון ריבית
      - combobox "מועד עדכון ריבית":
        - option "כל 12 חודשים"
        - option "כל 18 חודשים"
        - option "כל 24 חודשים (2+2)"
        - option "כל 30 חודשים (שנתיים וחצי)"
        - option "כל 36 חודשים (3 שנים)"
        - option "כל 48 חודשים (4 שנים)"
        - option "כל 60 חודשים (5 שנים)" [selected]
        - option "כל 84 חודשים (7 שנים)"
        - option "כל 120 חודשים (10 שנים)"
    - button "הוסף מסלול +"
    - textbox "שם התמהיל":
      - /placeholder: תמהיל 2
    - button "הסר תמהיל": ×
    - text: תקופה 1
    - slider "תקופה": "30"
    - text: 30 שנים תאריך אישור עקרוני
    - button "מידע נוסף על תוקף הריבית באישור העקרוני"
    - textbox "תאריך אישור עקרוני מידע נוסף על תוקף הריבית באישור העקרוני הזינו תאריך בפורמט יום/חודש/שנה, למשל 03/03/2020.":
      - /placeholder: dd/mm/yyyy
    - text: הזינו תאריך בפורמט יום/חודש/שנה, למשל 03/03/2020.
    - group "בחירת תמהיל":
      - button "תמהיל 1"
      - button "תמהיל 2"
      - button "תמהיל 3"
      - button "תמהיל מומלץ" [pressed]
    - group "מסלול 1":
      - text: מסלול 1
      - button "הסר מסלול": ×
      - text: סוג מסלול
      - combobox "סוג מסלול":
        - option "פריים" [selected]
        - option "קבועה לא צמודה"
        - option "משתנה כל 5 שנים לא צמודה"
        - option "משתנה כל שנה לא צמודה"
        - option "קבועה צמודה למדד"
        - option "משתנה צמודה כל 5 שנים"
        - option "משתנה צמודה כל שנה"
      - text: סכום
      - textbox "סכום": 400,000
      - text: תקופה
      - spinbutton "תקופה": "30"
      - text: שנים ריבית
      - spinbutton "ריבית": "5.75"
      - text: "% לוח סילוקין"
      - combobox "לוח סילוקין":
        - option "שפיצר" [selected]
        - option "קרן שווה"
      - text: גרייס
      - button "מידע נוסף על גרייס"
      - spinbutton "גרייס": "0"
      - text: חודשים סוג גרייס
      - combobox "סוג גרייס":
        - option "ריבית בלבד" [selected]
        - option "גרייס מלא (קרן וריבית)"
    - group "מסלול 2":
      - text: מסלול 2
      - button "הסר מסלול": ×
      - text: סוג מסלול
      - combobox "סוג מסלול":
        - option "פריים"
        - option "קבועה לא צמודה" [selected]
        - option "משתנה כל 5 שנים לא צמודה"
        - option "משתנה כל שנה לא צמודה"
        - option "קבועה צמודה למדד"
        - option "משתנה צמודה כל 5 שנים"
        - option "משתנה צמודה כל שנה"
      - text: סכום
      - textbox "סכום": 340,000
      - text: תקופה
      - spinbutton "תקופה": "30"
      - text: שנים ריבית
      - spinbutton "ריבית": "4.5"
      - text: "% לוח סילוקין"
      - combobox "לוח סילוקין":
        - option "שפיצר" [selected]
        - option "קרן שווה"
      - text: גרייס
      - button "מידע נוסף על גרייס"
      - spinbutton "גרייס": "0"
      - text: חודשים סוג גרייס
      - combobox "סוג גרייס":
        - option "ריבית בלבד" [selected]
        - option "גרייס מלא (קרן וריבית)"
    - group "מסלול 3":
      - text: מסלול 3
      - button "הסר מסלול": ×
      - text: סוג מסלול
      - combobox "סוג מסלול":
        - option "פריים"
        - option "קבועה לא צמודה"
        - option "משתנה כל 5 שנים לא צמודה"
        - option "משתנה כל שנה לא צמודה"
        - option "קבועה צמודה למדד"
        - option "משתנה צמודה כל 5 שנים" [selected]
        - option "משתנה צמודה כל שנה"
      - text: סכום
      - textbox "סכום": 260,000
      - text: תקופה
      - spinbutton "תקופה": "30"
      - text: שנים ריבית
      - spinbutton "ריבית": "3"
      - text: "% לוח סילוקין"
      - combobox "לוח סילוקין":
        - option "שפיצר" [selected]
        - option "קרן שווה"
      - text: גרייס
      - button "מידע נוסף על גרייס"
      - spinbutton "גרייס": "0"
      - text: חודשים סוג גרייס
      - combobox "סוג גרייס":
        - option "ריבית בלבד" [selected]
        - option "גרייס מלא (קרן וריבית)"
      - text: מועד עדכון ריבית
      - combobox "מועד עדכון ריבית":
        - option "כל 12 חודשים"
        - option "כל 18 חודשים"
        - option "כל 24 חודשים (2+2)"
        - option "כל 30 חודשים (שנתיים וחצי)"
        - option "כל 36 חודשים (3 שנים)"
        - option "כל 48 חודשים (4 שנים)"
        - option "כל 60 חודשים (5 שנים)" [selected]
        - option "כל 84 חודשים (7 שנים)"
        - option "כל 120 חודשים (10 שנים)"
    - button "הוסף מסלול +"
    - textbox "שם התמהיל":
      - /placeholder: תמהיל 3
    - button "הסר תמהיל": ×
    - text: תקופה 1
    - slider "תקופה": "15"
    - text: 30 שנים תאריך אישור עקרוני
    - button "מידע נוסף על תוקף הריבית באישור העקרוני"
    - textbox "תאריך אישור עקרוני מידע נוסף על תוקף הריבית באישור העקרוני הזינו תאריך בפורמט יום/חודש/שנה, למשל 03/03/2020.":
      - /placeholder: dd/mm/yyyy
    - text: הזינו תאריך בפורמט יום/חודש/שנה, למשל 03/03/2020.
    - group "בחירת תמהיל":
      - button "תמהיל 1"
      - button "תמהיל 2"
      - button "תמהיל 3"
      - button "תמהיל מומלץ"
    - group "מסלול 1":
      - text: מסלול 1 סוג מסלול
      - combobox "סוג מסלול":
        - option "פריים"
        - option "קבועה לא צמודה" [selected]
        - option "משתנה כל 5 שנים לא צמודה"
        - option "משתנה כל שנה לא צמודה"
        - option "קבועה צמודה למדד"
        - option "משתנה צמודה כל 5 שנים"
        - option "משתנה צמודה כל שנה"
      - text: סכום
      - textbox "סכום"
      - text: תקופה
      - spinbutton "תקופה": "15"
      - text: שנים ריבית
      - spinbutton "ריבית": "4.5"
      - text: "% לוח סילוקין"
      - combobox "לוח סילוקין":
        - option "שפיצר" [selected]
        - option "קרן שווה"
      - text: גרייס
      - button "מידע נוסף על גרייס"
      - spinbutton "גרייס": "0"
      - text: חודשים סוג גרייס
      - combobox "סוג גרייס":
        - option "ריבית בלבד" [selected]
        - option "גרייס מלא (קרן וריבית)"
    - button "הוסף מסלול +"
    - paragraph: אפשר להשוות עד 3 תמהילים. יש להסיר תמהיל כדי להוסיף חדש.
    - article:
      - 'heading "תמהיל 1 התמהיל המשתלם ביותר: עלות אשראי נמוכה" [level=2]'
      - term: החזר חודשי ממוצע
      - definition: ‏8,012 ‏₪
      - term: סך התשלומים ל-30 שנים
      - definition: ‏1,442,081 ‏₪ הטוב ביותר
      - term: סך הריבית
      - definition: ‏396,234 ‏₪ הטוב ביותר
      - term: ריבית ממוצעת משוקללת
      - definition: 4.61% הטוב ביותר
      - term: עלות אשראי כוללת
      - definition: 39.62% הטוב ביותר
      - term: יחס החזר ממוצע
      - definition: 1.4393 הטוב ביותר
      - term: תקופה
      - definition: 15 שנים
      - term: תמהיל
      - definition: פריים · קבועה לא צמודה · משתנה צמודה כל 5 שנים
      - term: סך המשכנתא
      - definition: ‏1,000,000 ‏₪
      - term: הכנסה נטו מומלצת
      - definition: ‏24,500 ‏₪
      - term: הון עצמי מומלץ לביצוע העסקה
      - definition: ‏280,680 ‏₪
      - text: ✔️ מימון תקין ✔️ הכנסה מספיקה (DTI) ✔️ החזר בתקרה המומלצת
      - img "תרשים התפלגות התמהיל לפי מסלולים": 40% 34% 26% סך המשכנתא ₪1M
      - list:
        - listitem: פריים ‏400,000 ‏₪ · 40%
        - listitem: קבועה לא צמודה ‏340,000 ‏₪ · 34%
        - listitem: משתנה צמודה כל 5 שנים ‏260,000 ‏₪ · 26%
      - heading "טבלת תשלומים" [level=3]
      - region "תמהיל 1 · טבלת תשלומים":
        - table "טבלת תשלומים":
          - caption: טבלת תשלומים
          - rowgroup:
            - row "שנה החזר קרן ריבית יתרה":
              - columnheader "שנה"
              - columnheader "החזר"
              - columnheader "קרן"
              - columnheader "ריבית"
              - columnheader "יתרה"
          - rowgroup:
            - row "1 ‏7,735 ‏₪ ‏47,620 ‏₪ ‏45,194 ‏₪ ‏957,015 ‏₪":
              - rowheader "1"
              - cell "‏7,735 ‏₪"
              - cell "‏47,620 ‏₪"
              - cell "‏45,194 ‏₪"
              - cell "‏957,015 ‏₪"
            - row "2 ‏7,771 ‏₪ ‏50,106 ‏₪ ‏43,143 ‏₪ ‏911,787 ‏₪":
              - rowheader "2"
              - cell "‏7,771 ‏₪"
              - cell "‏50,106 ‏₪"
              - cell "‏43,143 ‏₪"
              - cell "‏911,787 ‏₪"
            - row "3 ‏7,808 ‏₪ ‏52,723 ‏₪ ‏40,970 ‏₪ ‏863,737 ‏₪":
              - rowheader "3"
              - cell "‏7,808 ‏₪"
              - cell "‏52,723 ‏₪"
              - cell "‏40,970 ‏₪"
              - cell "‏863,737 ‏₪"
            - row "4 ‏7,845 ‏₪ ‏55,479 ‏₪ ‏38,667 ‏₪ ‏812,707 ‏₪":
              - rowheader "4"
              - cell "‏7,845 ‏₪"
              - cell "‏55,479 ‏₪"
              - cell "‏38,667 ‏₪"
              - cell "‏812,707 ‏₪"
            - row "5 ‏7,884 ‏₪ ‏58,380 ‏₪ ‏36,227 ‏₪ ‏758,530 ‏₪":
              - rowheader "5"
              - cell "‏7,884 ‏₪"
              - cell "‏58,380 ‏₪"
              - cell "‏36,227 ‏₪"
              - cell "‏758,530 ‏₪"
            - row "6 ‏7,923 ‏₪ ‏61,434 ‏₪ ‏33,643 ‏₪ ‏701,032 ‏₪":
              - rowheader "6"
              - cell "‏7,923 ‏₪"
              - cell "‏61,434 ‏₪"
              - cell "‏33,643 ‏₪"
              - cell "‏701,032 ‏₪"
            - row "7 ‏7,963 ‏₪ ‏64,650 ‏₪ ‏30,907 ‏₪ ‏640,027 ‏₪":
              - rowheader "7"
              - cell "‏7,963 ‏₪"
              - cell "‏64,650 ‏₪"
              - cell "‏30,907 ‏₪"
              - cell "‏640,027 ‏₪"
            - row "8 ‏8,004 ‏₪ ‏68,036 ‏₪ ‏28,011 ‏₪ ‏575,321 ‏₪":
              - rowheader "8"
              - cell "‏8,004 ‏₪"
              - cell "‏68,036 ‏₪"
              - cell "‏28,011 ‏₪"
              - cell "‏575,321 ‏₪"
            - row "9 ‏8,046 ‏₪ ‏71,602 ‏₪ ‏24,945 ‏₪ ‏506,709 ‏₪":
              - rowheader "9"
              - cell "‏8,046 ‏₪"
              - cell "‏71,602 ‏₪"
              - cell "‏24,945 ‏₪"
              - cell "‏506,709 ‏₪"
            - row "10 ‏8,088 ‏₪ ‏75,357 ‏₪ ‏21,699 ‏₪ ‏433,973 ‏₪":
              - rowheader "10"
              - cell "‏8,088 ‏₪"
              - cell "‏75,357 ‏₪"
              - cell "‏21,699 ‏₪"
              - cell "‏433,973 ‏₪"
            - row "11 ‏8,131 ‏₪ ‏79,311 ‏₪ ‏18,265 ‏₪ ‏356,884 ‏₪":
              - rowheader "11"
              - cell "‏8,131 ‏₪"
              - cell "‏79,311 ‏₪"
              - cell "‏18,265 ‏₪"
              - cell "‏356,884 ‏₪"
            - row "12 ‏8,176 ‏₪ ‏83,474 ‏₪ ‏14,632 ‏₪ ‏275,204 ‏₪":
              - rowheader "12"
              - cell "‏8,176 ‏₪"
              - cell "‏83,474 ‏₪"
              - cell "‏14,632 ‏₪"
              - cell "‏275,204 ‏₪"
            - row "13 ‏8,221 ‏₪ ‏87,859 ‏₪ ‏10,788 ‏₪ ‏188,677 ‏₪":
              - rowheader "13"
              - cell "‏8,221 ‏₪"
              - cell "‏87,859 ‏₪"
              - cell "‏10,788 ‏₪"
              - cell "‏188,677 ‏₪"
            - row "14 ‏8,267 ‏₪ ‏92,477 ‏₪ ‏6,722 ‏₪ ‏97,036 ‏₪":
              - rowheader "14"
              - cell "‏8,267 ‏₪"
              - cell "‏92,477 ‏₪"
              - cell "‏6,722 ‏₪"
              - cell "‏97,036 ‏₪"
            - row "15 ‏8,313 ‏₪ ‏97,339 ‏₪ ‏2,421 ‏₪ ‏0 ‏₪":
              - rowheader "15"
              - cell "‏8,313 ‏₪"
              - cell "‏97,339 ‏₪"
              - cell "‏2,421 ‏₪"
              - cell "‏0 ‏₪"
    - article:
      - heading "תמהיל 2 זול יותר כבר מהחודש הראשון" [level=2]
      - term: החזר חודשי ממוצע
      - definition: ‏5,553 ‏₪ הטוב ביותר
      - term: סך התשלומים ל-30 שנים
      - definition: ‏1,999,036 ‏₪
      - term: סך הריבית
      - definition: ‏888,608 ‏₪
      - term: ריבית ממוצעת משוקללת
      - definition: 4.61% הטוב ביותר
      - term: עלות אשראי כוללת
      - definition: 88.86%
      - term: יחס החזר ממוצע
      - definition: "1.9987"
      - term: תקופה
      - definition: 30 שנים
      - term: תמהיל
      - definition: פריים · קבועה לא צמודה · משתנה צמודה כל 5 שנים
      - term: סך המשכנתא
      - definition: ‏1,000,000 ‏₪
      - term: הכנסה נטו מומלצת
      - definition: ‏17,000 ‏₪ הטוב ביותר
      - term: הון עצמי מומלץ לביצוע העסקה
      - definition: ‏280,680 ‏₪
      - text: ✔️ מימון תקין ✔️ הכנסה מספיקה (DTI) ✔️ החזר בתקרה המומלצת
      - img "תרשים התפלגות התמהיל לפי מסלולים": 40% 34% 26% סך המשכנתא ₪1M
      - list:
        - listitem: פריים ‏400,000 ‏₪ · 40%
        - listitem: קבועה לא צמודה ‏340,000 ‏₪ · 34%
        - listitem: משתנה צמודה כל 5 שנים ‏260,000 ‏₪ · 26%
      - heading "טבלת תשלומים" [level=3]
      - region "תמהיל 2 · טבלת תשלומים":
        - table "טבלת תשלומים":
          - caption: טבלת תשלומים
          - rowgroup:
            - row "שנה החזר קרן ריבית יתרה":
              - columnheader "שנה"
              - columnheader "החזר"
              - columnheader "קרן"
              - columnheader "ריבית"
              - columnheader "יתרה"
          - rowgroup:
            - row "1 ‏5,163 ‏₪ ‏16,109 ‏₪ ‏45,850 ‏₪ ‏988,604 ‏₪":
              - rowheader "1"
              - cell "‏5,163 ‏₪"
              - cell "‏16,109 ‏₪"
              - cell "‏45,850 ‏₪"
              - cell "‏988,604 ‏₪"
            - row "2 ‏5,185 ‏₪ ‏16,944 ‏₪ ‏45,280 ‏₪ ‏976,793 ‏₪":
              - rowheader "2"
              - cell "‏5,185 ‏₪"
              - cell "‏16,944 ‏₪"
              - cell "‏45,280 ‏₪"
              - cell "‏976,793 ‏₪"
            - row "3 ‏5,208 ‏₪ ‏17,823 ‏₪ ‏44,672 ‏₪ ‏964,087 ‏₪":
              - rowheader "3"
              - cell "‏5,208 ‏₪"
              - cell "‏17,823 ‏₪"
              - cell "‏44,672 ‏₪"
              - cell "‏964,087 ‏₪"
            - row "4 ‏5,231 ‏₪ ‏18,748 ‏₪ ‏44,023 ‏₪ ‏950,435 ‏₪":
              - rowheader "4"
              - cell "‏5,231 ‏₪"
              - cell "‏18,748 ‏₪"
              - cell "‏44,023 ‏₪"
              - cell "‏950,435 ‏₪"
            - row "5 ‏5,254 ‏₪ ‏19,722 ‏₪ ‏43,331 ‏₪ ‏935,780 ‏₪":
              - rowheader "5"
              - cell "‏5,254 ‏₪"
              - cell "‏19,722 ‏₪"
              - cell "‏43,331 ‏₪"
              - cell "‏935,780 ‏₪"
            - row "6 ‏5,278 ‏₪ ‏20,747 ‏₪ ‏42,593 ‏₪ ‏920,066 ‏₪":
              - rowheader "6"
              - cell "‏5,278 ‏₪"
              - cell "‏20,747 ‏₪"
              - cell "‏42,593 ‏₪"
              - cell "‏920,066 ‏₪"
            - row "7 ‏5,303 ‏₪ ‏21,825 ‏₪ ‏41,808 ‏₪ ‏903,230 ‏₪":
              - rowheader "7"
              - cell "‏5,303 ‏₪"
              - cell "‏21,825 ‏₪"
              - cell "‏41,808 ‏₪"
              - cell "‏903,230 ‏₪"
            - row "8 ‏5,328 ‏₪ ‏22,961 ‏₪ ‏40,971 ‏₪ ‏885,207 ‏₪":
              - rowheader "8"
              - cell "‏5,328 ‏₪"
              - cell "‏22,961 ‏₪"
              - cell "‏40,971 ‏₪"
              - cell "‏885,207 ‏₪"
            - row "9 ‏5,353 ‏₪ ‏24,156 ‏₪ ‏40,081 ‏₪ ‏865,929 ‏₪":
              - rowheader "9"
              - cell "‏5,353 ‏₪"
              - cell "‏24,156 ‏₪"
              - cell "‏40,081 ‏₪"
              - cell "‏865,929 ‏₪"
            - row "10 ‏5,379 ‏₪ ‏25,414 ‏₪ ‏39,135 ‏₪ ‏845,323 ‏₪":
              - rowheader "10"
              - cell "‏5,379 ‏₪"
              - cell "‏25,414 ‏₪"
              - cell "‏39,135 ‏₪"
              - cell "‏845,323 ‏₪"
            - row "11 ‏5,405 ‏₪ ‏26,738 ‏₪ ‏38,128 ‏₪ ‏823,315 ‏₪":
              - rowheader "11"
              - cell "‏5,405 ‏₪"
              - cell "‏26,738 ‏₪"
              - cell "‏38,128 ‏₪"
              - cell "‏823,315 ‏₪"
            - row "12 ‏5,432 ‏₪ ‏28,131 ‏₪ ‏37,058 ‏₪ ‏799,823 ‏₪":
              - rowheader "12"
              - cell "‏5,432 ‏₪"
              - cell "‏28,131 ‏₪"
              - cell "‏37,058 ‏₪"
              - cell "‏799,823 ‏₪"
            - row "13 ‏5,460 ‏₪ ‏29,599 ‏₪ ‏35,921 ‏₪ ‏774,763 ‏₪":
              - rowheader "13"
              - cell "‏5,460 ‏₪"
              - cell "‏29,599 ‏₪"
              - cell "‏35,921 ‏₪"
              - cell "‏774,763 ‏₪"
            - row "14 ‏5,488 ‏₪ ‏31,143 ‏₪ ‏34,713 ‏₪ ‏748,045 ‏₪":
              - rowheader "14"
              - cell "‏5,488 ‏₪"
              - cell "‏31,143 ‏₪"
              - cell "‏34,713 ‏₪"
              - cell "‏748,045 ‏₪"
            - row "15 ‏5,517 ‏₪ ‏32,769 ‏₪ ‏33,430 ‏₪ ‏719,576 ‏₪":
              - rowheader "15"
              - cell "‏5,517 ‏₪"
              - cell "‏32,769 ‏₪"
              - cell "‏33,430 ‏₪"
              - cell "‏719,576 ‏₪"
            - row "16 ‏5,546 ‏₪ ‏34,481 ‏₪ ‏32,069 ‏₪ ‏689,256 ‏₪":
              - rowheader "16"
              - cell "‏5,546 ‏₪"
              - cell "‏34,481 ‏₪"
              - cell "‏32,069 ‏₪"
              - cell "‏689,256 ‏₪"
            - row "17 ‏5,576 ‏₪ ‏36,283 ‏₪ ‏30,624 ‏₪ ‏656,981 ‏₪":
              - rowheader "17"
              - cell "‏5,576 ‏₪"
              - cell "‏36,283 ‏₪"
              - cell "‏30,624 ‏₪"
              - cell "‏656,981 ‏₪"
            - row "18 ‏5,606 ‏₪ ‏38,181 ‏₪ ‏29,091 ‏₪ ‏622,639 ‏₪":
              - rowheader "18"
              - cell "‏5,606 ‏₪"
              - cell "‏38,181 ‏₪"
              - cell "‏29,091 ‏₪"
              - cell "‏622,639 ‏₪"
            - row "19 ‏5,637 ‏₪ ‏40,178 ‏₪ ‏27,465 ‏₪ ‏586,116 ‏₪":
              - rowheader "19"
              - cell "‏5,637 ‏₪"
              - cell "‏40,178 ‏₪"
              - cell "‏27,465 ‏₪"
              - cell "‏586,116 ‏₪"
            - row "20 ‏5,669 ‏₪ ‏42,281 ‏₪ ‏25,741 ‏₪ ‏547,288 ‏₪":
              - rowheader "20"
              - cell "‏5,669 ‏₪"
              - cell "‏42,281 ‏₪"
              - cell "‏25,741 ‏₪"
              - cell "‏547,288 ‏₪"
            - row "21 ‏5,701 ‏₪ ‏44,496 ‏₪ ‏23,913 ‏₪ ‏506,026 ‏₪":
              - rowheader "21"
              - cell "‏5,701 ‏₪"
              - cell "‏44,496 ‏₪"
              - cell "‏23,913 ‏₪"
              - cell "‏506,026 ‏₪"
            - row "22 ‏5,734 ‏₪ ‏46,828 ‏₪ ‏21,976 ‏₪ ‏462,194 ‏₪":
              - rowheader "22"
              - cell "‏5,734 ‏₪"
              - cell "‏46,828 ‏₪"
              - cell "‏21,976 ‏₪"
              - cell "‏462,194 ‏₪"
            - row "23 ‏5,767 ‏₪ ‏49,283 ‏₪ ‏19,923 ‏₪ ‏415,647 ‏₪":
              - rowheader "23"
              - cell "‏5,767 ‏₪"
              - cell "‏49,283 ‏₪"
              - cell "‏19,923 ‏₪"
              - cell "‏415,647 ‏₪"
            - row "24 ‏5,801 ‏₪ ‏51,869 ‏₪ ‏17,748 ‏₪ ‏366,235 ‏₪":
              - rowheader "24"
              - cell "‏5,801 ‏₪"
              - cell "‏51,869 ‏₪"
              - cell "‏17,748 ‏₪"
              - cell "‏366,235 ‏₪"
            - row "25 ‏5,836 ‏₪ ‏54,591 ‏₪ ‏15,444 ‏₪ ‏313,797 ‏₪":
              - rowheader "25"
              - cell "‏5,836 ‏₪"
              - cell "‏54,591 ‏₪"
              - cell "‏15,444 ‏₪"
              - cell "‏313,797 ‏₪"
            - row "26 ‏5,872 ‏₪ ‏57,458 ‏₪ ‏13,004 ‏₪ ‏258,165 ‏₪":
              - rowheader "26"
              - cell "‏5,872 ‏₪"
              - cell "‏57,458 ‏₪"
              - cell "‏13,004 ‏₪"
              - cell "‏258,165 ‏₪"
            - row "27 ‏5,908 ‏₪ ‏60,477 ‏₪ ‏10,420 ‏₪ ‏199,162 ‏₪":
              - rowheader "27"
              - cell "‏5,908 ‏₪"
              - cell "‏60,477 ‏₪"
              - cell "‏10,420 ‏₪"
              - cell "‏199,162 ‏₪"
            - row "28 ‏5,945 ‏₪ ‏63,657 ‏₪ ‏7,685 ‏₪ ‏136,600 ‏₪":
              - rowheader "28"
              - cell "‏5,945 ‏₪"
              - cell "‏63,657 ‏₪"
              - cell "‏7,685 ‏₪"
              - cell "‏136,600 ‏₪"
            - row "29 ‏5,983 ‏₪ ‏67,005 ‏₪ ‏4,790 ‏₪ ‏70,282 ‏₪":
              - rowheader "29"
              - cell "‏5,983 ‏₪"
              - cell "‏67,005 ‏₪"
              - cell "‏4,790 ‏₪"
              - cell "‏70,282 ‏₪"
            - row "30 ‏6,021 ‏₪ ‏70,531 ‏₪ ‏1,726 ‏₪ ‏0 ‏₪":
              - rowheader "30"
              - cell "‏6,021 ‏₪"
              - cell "‏70,531 ‏₪"
              - cell "‏1,726 ‏₪"
              - cell "‏0 ‏₪"
    - article:
      - heading "תמהיל 3" [level=2]
      - term: החזר חודשי ממוצע
      - definition: "-"
      - term: סך התשלומים ל-30 שנים
      - definition: "-"
      - term: סך הריבית
      - definition: "-"
      - term: ריבית ממוצעת משוקללת
      - definition: "-"
      - term: עלות אשראי כוללת
      - definition: "-"
      - term: יחס החזר ממוצע
      - definition: "-"
      - term: תקופה
      - definition: "-"
      - term: תמהיל
      - definition: "-"
      - term: סך המשכנתא
      - definition: "-"
      - term: הכנסה נטו מומלצת
      - definition: "-"
      - term: הון עצמי מומלץ לביצוע העסקה
      - definition: "-"
      - text: ℹ️ הזינו מסלולים להצגת נתונים
    - region "השוואת תזרים מול הבסיס":
      - heading "השוואת תזרים מול הבסיס" [level=2]
      - paragraph: הבסיס הוא תמהיל 1. ההשוואה על פני 15 שנים (180 חודשים) המשותפות לשני התמהילים. ערך חיובי = התמהיל המושווה עדיף באותו מדד.
      - article:
        - 'heading "התמהיל הנוכחי: תמהיל 1" [level=3]'
        - term: החזר חודשי ראשון
        - definition: ‏7,718 ‏₪
        - term: ריבית עד נקודת ההשוואה
        - definition: ‏396,234 ‏₪
        - term: הצמדה עד נקודת ההשוואה
        - definition: ‏45,847 ‏₪
        - term: עלויות חד־פעמיות
        - definition: ‏45,680 ‏₪
        - term: יתרת קרן בנקודת ההשוואה
        - definition: ‏0 ‏₪
        - term: סך תשלומים עד נקודת ההשוואה
        - definition: ‏1,487,761 ‏₪
      - article:
        - heading "תמהיל 2" [level=3]
        - term: פער בתשלום החודשי הראשון
        - definition: ⁦+2,565 ₪⁩
        - term: פער בריבית עד נקודת ההשוואה
        - definition: ⁦-210,757 ₪⁩
        - term: פער בהצמדה
        - definition: ⁦-26,558 ₪⁩
        - term: פער בעלויות חד־פעמיות
        - definition: ‏0 ‏₪
        - term: פער ביתרת קרן בנקודת ההשוואה
        - definition: ⁦-719,576 ₪⁩
        - term: תזרים נטו מצטבר
        - definition: ⁦+482,261 ₪⁩
      - paragraph: ההשוואה כוללת תשלומים חודשיים ועלויות חד־פעמיות בלבד. יתרת הקרן מוצגת בנפרד ואינה נכללת בתזרים, כדי שתקופה ארוכה יותר לא תיראה כחיסכון.
    - region "תשלומים לאורך זמן":
      - heading "תשלומים לאורך זמן" [level=2]
      - list "מקרא תמהילים":
        - listitem: תמהיל 1
        - listitem: תמהיל 2
      - 'heading "הרכב התשלום החודשי: קרן, הצמדה וריבית" [level=3]'
      - text: קרן נטו הצמדה ריבית
      - 'img "גרף הרכב התשלום החודשי: קרן, הצמדה וריבית לפי שנה"': ₪0 ₪2.5K ₪5K ₪7.5K 1 3 5 7 9 11 13 15 17 19 21 23 25 27 29 תשלום חודשי
      - 'heading "הרכב התשלום החודשי: קרן, הצמדה וריבית" [level=4]'
      - table "תמהיל 1":
        - caption: תמהיל 1
        - rowgroup:
          - row "שנה קרן נטו הצמדה ריבית":
            - columnheader "שנה"
            - columnheader "קרן נטו"
            - columnheader "הצמדה"
            - columnheader "ריבית"
        - rowgroup:
          - row "1 ‏3,582 ‏₪ ‏386 ‏₪ ‏3,766 ‏₪":
            - rowheader "1"
            - cell "‏3,582 ‏₪"
            - cell "‏386 ‏₪"
            - cell "‏3,766 ‏₪"
          - row "2 ‏3,769 ‏₪ ‏406 ‏₪ ‏3,595 ‏₪":
            - rowheader "2"
            - cell "‏3,769 ‏₪"
            - cell "‏406 ‏₪"
            - cell "‏3,595 ‏₪"
          - row "3 ‏4,004 ‏₪ ‏389 ‏₪ ‏3,414 ‏₪":
            - rowheader "3"
            - cell "‏4,004 ‏₪"
            - cell "‏389 ‏₪"
            - cell "‏3,414 ‏₪"
          - row "4 ‏4,253 ‏₪ ‏371 ‏₪ ‏3,222 ‏₪":
            - rowheader "4"
            - cell "‏4,253 ‏₪"
            - cell "‏371 ‏₪"
            - cell "‏3,222 ‏₪"
          - row "5 ‏4,515 ‏₪ ‏350 ‏₪ ‏3,019 ‏₪":
            - rowheader "5"
            - cell "‏4,515 ‏₪"
            - cell "‏350 ‏₪"
            - cell "‏3,019 ‏₪"
          - row "6 ‏4,792 ‏₪ ‏328 ‏₪ ‏2,804 ‏₪":
            - rowheader "6"
            - cell "‏4,792 ‏₪"
            - cell "‏328 ‏₪"
            - cell "‏2,804 ‏₪"
          - row "7 ‏5,084 ‏₪ ‏304 ‏₪ ‏2,576 ‏₪":
            - rowheader "7"
            - cell "‏5,084 ‏₪"
            - cell "‏304 ‏₪"
            - cell "‏2,576 ‏₪"
          - row "8 ‏5,392 ‏₪ ‏278 ‏₪ ‏2,334 ‏₪":
            - rowheader "8"
            - cell "‏5,392 ‏₪"
            - cell "‏278 ‏₪"
            - cell "‏2,334 ‏₪"
          - row "9 ‏5,718 ‏₪ ‏249 ‏₪ ‏2,079 ‏₪":
            - rowheader "9"
            - cell "‏5,718 ‏₪"
            - cell "‏249 ‏₪"
            - cell "‏2,079 ‏₪"
          - row "10 ‏6,061 ‏₪ ‏218 ‏₪ ‏1,808 ‏₪":
            - rowheader "10"
            - cell "‏6,061 ‏₪"
            - cell "‏218 ‏₪"
            - cell "‏1,808 ‏₪"
          - row "11 ‏6,424 ‏₪ ‏185 ‏₪ ‏1,522 ‏₪":
            - rowheader "11"
            - cell "‏6,424 ‏₪"
            - cell "‏185 ‏₪"
            - cell "‏1,522 ‏₪"
          - row "12 ‏6,807 ‏₪ ‏149 ‏₪ ‏1,219 ‏₪":
            - rowheader "12"
            - cell "‏6,807 ‏₪"
            - cell "‏149 ‏₪"
            - cell "‏1,219 ‏₪"
          - row "13 ‏7,211 ‏₪ ‏111 ‏₪ ‏899 ‏₪":
            - rowheader "13"
            - cell "‏7,211 ‏₪"
            - cell "‏111 ‏₪"
            - cell "‏899 ‏₪"
          - row "14 ‏7,637 ‏₪ ‏70 ‏₪ ‏560 ‏₪":
            - rowheader "14"
            - cell "‏7,637 ‏₪"
            - cell "‏70 ‏₪"
            - cell "‏560 ‏₪"
          - row "15 ‏8,086 ‏₪ ‏25 ‏₪ ‏202 ‏₪":
            - rowheader "15"
            - cell "‏8,086 ‏₪"
            - cell "‏25 ‏₪"
            - cell "‏202 ‏₪"
      - table "תמהיל 2":
        - caption: תמהיל 2
        - rowgroup:
          - row "שנה קרן נטו הצמדה ריבית":
            - columnheader "שנה"
            - columnheader "קרן נטו"
            - columnheader "הצמדה"
            - columnheader "ריבית"
        - rowgroup:
          - row "1 ‏950 ‏₪ ‏393 ‏₪ ‏3,821 ‏₪":
            - rowheader "1"
            - cell "‏950 ‏₪"
            - cell "‏393 ‏₪"
            - cell "‏3,821 ‏₪"
          - row "2 ‏984 ‏₪ ‏428 ‏₪ ‏3,773 ‏₪":
            - rowheader "2"
            - cell "‏984 ‏₪"
            - cell "‏428 ‏₪"
            - cell "‏3,773 ‏₪"
          - row "3 ‏1,059 ‏₪ ‏426 ‏₪ ‏3,723 ‏₪":
            - rowheader "3"
            - cell "‏1,059 ‏₪"
            - cell "‏426 ‏₪"
            - cell "‏3,723 ‏₪"
          - row "4 ‏1,138 ‏₪ ‏425 ‏₪ ‏3,669 ‏₪":
            - rowheader "4"
            - cell "‏1,138 ‏₪"
            - cell "‏425 ‏₪"
            - cell "‏3,669 ‏₪"
          - row "5 ‏1,221 ‏₪ ‏422 ‏₪ ‏3,611 ‏₪":
            - rowheader "5"
            - cell "‏1,221 ‏₪"
            - cell "‏422 ‏₪"
            - cell "‏3,611 ‏₪"
          - row "6 ‏1,310 ‏₪ ‏419 ‏₪ ‏3,549 ‏₪":
            - rowheader "6"
            - cell "‏1,310 ‏₪"
            - cell "‏419 ‏₪"
            - cell "‏3,549 ‏₪"
          - row "7 ‏1,403 ‏₪ ‏416 ‏₪ ‏3,484 ‏₪":
            - rowheader "7"
            - cell "‏1,403 ‏₪"
            - cell "‏416 ‏₪"
            - cell "‏3,484 ‏₪"
          - row "8 ‏1,502 ‏₪ ‏411 ‏₪ ‏3,414 ‏₪":
            - rowheader "8"
            - cell "‏1,502 ‏₪"
            - cell "‏411 ‏₪"
            - cell "‏3,414 ‏₪"
          - row "9 ‏1,606 ‏₪ ‏406 ‏₪ ‏3,340 ‏₪":
            - rowheader "9"
            - cell "‏1,606 ‏₪"
            - cell "‏406 ‏₪"
            - cell "‏3,340 ‏₪"
          - row "10 ‏1,717 ‏₪ ‏401 ‏₪ ‏3,261 ‏₪":
            - rowheader "10"
            - cell "‏1,717 ‏₪"
            - cell "‏401 ‏₪"
            - cell "‏3,261 ‏₪"
          - row "11 ‏1,834 ‏₪ ‏394 ‏₪ ‏3,177 ‏₪":
            - rowheader "11"
            - cell "‏1,834 ‏₪"
            - cell "‏394 ‏₪"
            - cell "‏3,177 ‏₪"
          - row "12 ‏1,958 ‏₪ ‏387 ‏₪ ‏3,088 ‏₪":
            - rowheader "12"
            - cell "‏1,958 ‏₪"
            - cell "‏387 ‏₪"
            - cell "‏3,088 ‏₪"
          - row "13 ‏2,088 ‏₪ ‏378 ‏₪ ‏2,993 ‏₪":
            - rowheader "13"
            - cell "‏2,088 ‏₪"
            - cell "‏378 ‏₪"
            - cell "‏2,993 ‏₪"
          - row "14 ‏2,226 ‏₪ ‏369 ‏₪ ‏2,893 ‏₪":
            - rowheader "14"
            - cell "‏2,226 ‏₪"
            - cell "‏369 ‏₪"
            - cell "‏2,893 ‏₪"
          - row "15 ‏2,372 ‏₪ ‏358 ‏₪ ‏2,786 ‏₪":
            - rowheader "15"
            - cell "‏2,372 ‏₪"
            - cell "‏358 ‏₪"
            - cell "‏2,786 ‏₪"
          - row "16 ‏2,527 ‏₪ ‏347 ‏₪ ‏2,672 ‏₪":
            - rowheader "16"
            - cell "‏2,527 ‏₪"
            - cell "‏347 ‏₪"
            - cell "‏2,672 ‏₪"
          - row "17 ‏2,690 ‏₪ ‏334 ‏₪ ‏2,552 ‏₪":
            - rowheader "17"
            - cell "‏2,690 ‏₪"
            - cell "‏334 ‏₪"
            - cell "‏2,552 ‏₪"
          - row "18 ‏2,862 ‏₪ ‏320 ‏₪ ‏2,424 ‏₪":
            - rowheader "18"
            - cell "‏2,862 ‏₪"
            - cell "‏320 ‏₪"
            - cell "‏2,424 ‏₪"
          - row "19 ‏3,044 ‏₪ ‏305 ‏₪ ‏2,289 ‏₪":
            - rowheader "19"
            - cell "‏3,044 ‏₪"
            - cell "‏305 ‏₪"
            - cell "‏2,289 ‏₪"
          - row "20 ‏3,236 ‏₪ ‏288 ‏₪ ‏2,145 ‏₪":
            - rowheader "20"
            - cell "‏3,236 ‏₪"
            - cell "‏288 ‏₪"
            - cell "‏2,145 ‏₪"
          - row "21 ‏3,439 ‏₪ ‏270 ‏₪ ‏1,993 ‏₪":
            - rowheader "21"
            - cell "‏3,439 ‏₪"
            - cell "‏270 ‏₪"
            - cell "‏1,993 ‏₪"
          - row "22 ‏3,653 ‏₪ ‏250 ‏₪ ‏1,831 ‏₪":
            - rowheader "22"
            - cell "‏3,653 ‏₪"
            - cell "‏250 ‏₪"
            - cell "‏1,831 ‏₪"
          - row "23 ‏3,879 ‏₪ ‏228 ‏₪ ‏1,660 ‏₪":
            - rowheader "23"
            - cell "‏3,879 ‏₪"
            - cell "‏228 ‏₪"
            - cell "‏1,660 ‏₪"
          - row "24 ‏4,118 ‏₪ ‏205 ‏₪ ‏1,479 ‏₪":
            - rowheader "24"
            - cell "‏4,118 ‏₪"
            - cell "‏205 ‏₪"
            - cell "‏1,479 ‏₪"
          - row "25 ‏4,370 ‏₪ ‏179 ‏₪ ‏1,287 ‏₪":
            - rowheader "25"
            - cell "‏4,370 ‏₪"
            - cell "‏179 ‏₪"
            - cell "‏1,287 ‏₪"
          - row "26 ‏4,636 ‏₪ ‏152 ‏₪ ‏1,084 ‏₪":
            - rowheader "26"
            - cell "‏4,636 ‏₪"
            - cell "‏152 ‏₪"
            - cell "‏1,084 ‏₪"
          - row "27 ‏4,917 ‏₪ ‏123 ‏₪ ‏868 ‏₪":
            - rowheader "27"
            - cell "‏4,917 ‏₪"
            - cell "‏123 ‏₪"
            - cell "‏868 ‏₪"
          - row "28 ‏5,213 ‏₪ ‏91 ‏₪ ‏640 ‏₪":
            - rowheader "28"
            - cell "‏5,213 ‏₪"
            - cell "‏91 ‏₪"
            - cell "‏640 ‏₪"
          - row "29 ‏5,527 ‏₪ ‏57 ‏₪ ‏399 ‏₪":
            - rowheader "29"
            - cell "‏5,527 ‏₪"
            - cell "‏57 ‏₪"
            - cell "‏399 ‏₪"
          - row "30 ‏5,857 ‏₪ ‏21 ‏₪ ‏144 ‏₪":
            - rowheader "30"
            - cell "‏5,857 ‏₪"
            - cell "‏21 ‏₪"
            - cell "‏144 ‏₪"
      - heading "יתרת קרן לאורך זמן" [level=3]
      - img "גרף יתרת קרן לאורך זמן לפי שנה": ₪0 ₪250K ₪500K ₪750K ₪988.6K 1 3 5 7 9 11 13 15 17 19 21 23 25 27 29 יתרה
      - heading "יתרת קרן לאורך זמן" [level=4]
      - list:
        - listitem: "תמהיל 1: מ-‏957,015 ‏₪ ל-‏0 ‏₪"
        - listitem: "תמהיל 2: מ-‏988,604 ‏₪ ל-‏0 ‏₪"
      - heading "סך כל התשלומים" [level=3]
      - img "גרף סך כל התשלומים לפי שנה": ₪0 ₪500K ₪1M ₪1.5M ₪2M 1 3 5 7 9 11 13 15 17 19 21 23 25 27 29 סה"כ שולם
      - heading "סך כל התשלומים" [level=4]
      - list:
        - listitem: "תמהיל 1: מ-‏92,814 ‏₪ ל-‏1,442,081 ‏₪"
        - listitem: "תמהיל 2: מ-‏61,958 ‏₪ ל-‏1,999,036 ‏₪"
      - heading "ריבית מצטברת לאורך זמן" [level=3]
      - text: ריבית שנתית סה"כ מצטבר
      - img "גרף ריבית מצטברת לאורך זמן לפי שנה": ₪0 ₪10K ₪20K ₪30K ₪40K ₪50K ₪0 ₪200K ₪400K ₪600K ₪800K ₪1M 1 3 5 7 9 11 13 15 17 19 21 23 25 27 29 ריבית שנתית ריבית מצטברת
      - heading "ריבית מצטברת לאורך זמן" [level=4]
      - table "תמהיל 1":
        - caption: תמהיל 1
        - rowgroup:
          - row "שנה ריבית שנתית סה\"כ מצטבר":
            - columnheader "שנה"
            - columnheader "ריבית שנתית"
            - columnheader "סה\"כ מצטבר"
        - rowgroup:
          - row "1 ‏45,194 ‏₪ ‏45,194 ‏₪":
            - rowheader "1"
            - cell "‏45,194 ‏₪"
            - cell "‏45,194 ‏₪"
          - row "2 ‏43,143 ‏₪ ‏88,338 ‏₪":
            - rowheader "2"
            - cell "‏43,143 ‏₪"
            - cell "‏88,338 ‏₪"
          - row "3 ‏40,970 ‏₪ ‏129,307 ‏₪":
            - rowheader "3"
            - cell "‏40,970 ‏₪"
            - cell "‏129,307 ‏₪"
          - row "4 ‏38,667 ‏₪ ‏167,974 ‏₪":
            - rowheader "4"
            - cell "‏38,667 ‏₪"
            - cell "‏167,974 ‏₪"
          - row "5 ‏36,227 ‏₪ ‏204,201 ‏₪":
            - rowheader "5"
            - cell "‏36,227 ‏₪"
            - cell "‏204,201 ‏₪"
          - row "6 ‏33,643 ‏₪ ‏237,845 ‏₪":
            - rowheader "6"
            - cell "‏33,643 ‏₪"
            - cell "‏237,845 ‏₪"
          - row "7 ‏30,907 ‏₪ ‏268,752 ‏₪":
            - rowheader "7"
            - cell "‏30,907 ‏₪"
            - cell "‏268,752 ‏₪"
          - row "8 ‏28,011 ‏₪ ‏296,763 ‏₪":
            - rowheader "8"
            - cell "‏28,011 ‏₪"
            - cell "‏296,763 ‏₪"
          - row "9 ‏24,945 ‏₪ ‏321,707 ‏₪":
            - rowheader "9"
            - cell "‏24,945 ‏₪"
            - cell "‏321,707 ‏₪"
          - row "10 ‏21,699 ‏₪ ‏343,407 ‏₪":
            - rowheader "10"
            - cell "‏21,699 ‏₪"
            - cell "‏343,407 ‏₪"
          - row "11 ‏18,265 ‏₪ ‏361,672 ‏₪":
            - rowheader "11"
            - cell "‏18,265 ‏₪"
            - cell "‏361,672 ‏₪"
          - row "12 ‏14,632 ‏₪ ‏376,303 ‏₪":
            - rowheader "12"
            - cell "‏14,632 ‏₪"
            - cell "‏376,303 ‏₪"
          - row "13 ‏10,788 ‏₪ ‏387,091 ‏₪":
            - rowheader "13"
            - cell "‏10,788 ‏₪"
            - cell "‏387,091 ‏₪"
          - row "14 ‏6,722 ‏₪ ‏393,813 ‏₪":
            - rowheader "14"
            - cell "‏6,722 ‏₪"
            - cell "‏393,813 ‏₪"
          - row "15 ‏2,421 ‏₪ ‏396,234 ‏₪":
            - rowheader "15"
            - cell "‏2,421 ‏₪"
            - cell "‏396,234 ‏₪"
      - table "תמהיל 2":
        - caption: תמהיל 2
        - rowgroup:
          - row "שנה ריבית שנתית סה\"כ מצטבר":
            - columnheader "שנה"
            - columnheader "ריבית שנתית"
            - columnheader "סה\"כ מצטבר"
        - rowgroup:
          - row "1 ‏45,850 ‏₪ ‏45,850 ‏₪":
            - rowheader "1"
            - cell "‏45,850 ‏₪"
            - cell "‏45,850 ‏₪"
          - row "2 ‏45,280 ‏₪ ‏91,129 ‏₪":
            - rowheader "2"
            - cell "‏45,280 ‏₪"
            - cell "‏91,129 ‏₪"
          - row "3 ‏44,672 ‏₪ ‏135,801 ‏₪":
            - rowheader "3"
            - cell "‏44,672 ‏₪"
            - cell "‏135,801 ‏₪"
          - row "4 ‏44,023 ‏₪ ‏179,824 ‏₪":
            - rowheader "4"
            - cell "‏44,023 ‏₪"
            - cell "‏179,824 ‏₪"
          - row "5 ‏43,331 ‏₪ ‏223,154 ‏₪":
            - rowheader "5"
            - cell "‏43,331 ‏₪"
            - cell "‏223,154 ‏₪"
          - row "6 ‏42,593 ‏₪ ‏265,747 ‏₪":
            - rowheader "6"
            - cell "‏42,593 ‏₪"
            - cell "‏265,747 ‏₪"
          - row "7 ‏41,808 ‏₪ ‏307,555 ‏₪":
            - rowheader "7"
            - cell "‏41,808 ‏₪"
            - cell "‏307,555 ‏₪"
          - row "8 ‏40,971 ‏₪ ‏348,526 ‏₪":
            - rowheader "8"
            - cell "‏40,971 ‏₪"
            - cell "‏348,526 ‏₪"
          - row "9 ‏40,081 ‏₪ ‏388,608 ‏₪":
            - rowheader "9"
            - cell "‏40,081 ‏₪"
            - cell "‏388,608 ‏₪"
          - row "10 ‏39,135 ‏₪ ‏427,742 ‏₪":
            - rowheader "10"
            - cell "‏39,135 ‏₪"
            - cell "‏427,742 ‏₪"
          - row "11 ‏38,128 ‏₪ ‏465,870 ‏₪":
            - rowheader "11"
            - cell "‏38,128 ‏₪"
            - cell "‏465,870 ‏₪"
          - row "12 ‏37,058 ‏₪ ‏502,928 ‏₪":
            - rowheader "12"
            - cell "‏37,058 ‏₪"
            - cell "‏502,928 ‏₪"
          - row "13 ‏35,921 ‏₪ ‏538,848 ‏₪":
            - rowheader "13"
            - cell "‏35,921 ‏₪"
            - cell "‏538,848 ‏₪"
          - row "14 ‏34,713 ‏₪ ‏573,561 ‏₪":
            - rowheader "14"
            - cell "‏34,713 ‏₪"
            - cell "‏573,561 ‏₪"
          - row "15 ‏33,430 ‏₪ ‏606,991 ‏₪":
            - rowheader "15"
            - cell "‏33,430 ‏₪"
            - cell "‏606,991 ‏₪"
          - row "16 ‏32,069 ‏₪ ‏639,060 ‏₪":
            - rowheader "16"
            - cell "‏32,069 ‏₪"
            - cell "‏639,060 ‏₪"
          - row "17 ‏30,624 ‏₪ ‏669,683 ‏₪":
            - rowheader "17"
            - cell "‏30,624 ‏₪"
            - cell "‏669,683 ‏₪"
          - row "18 ‏29,091 ‏₪ ‏698,774 ‏₪":
            - rowheader "18"
            - cell "‏29,091 ‏₪"
            - cell "‏698,774 ‏₪"
          - row "19 ‏27,465 ‏₪ ‏726,239 ‏₪":
            - rowheader "19"
            - cell "‏27,465 ‏₪"
            - cell "‏726,239 ‏₪"
          - row "20 ‏25,741 ‏₪ ‏751,980 ‏₪":
            - rowheader "20"
            - cell "‏25,741 ‏₪"
            - cell "‏751,980 ‏₪"
          - row "21 ‏23,913 ‏₪ ‏775,893 ‏₪":
            - rowheader "21"
            - cell "‏23,913 ‏₪"
            - cell "‏775,893 ‏₪"
          - row "22 ‏21,976 ‏₪ ‏797,868 ‏₪":
            - rowheader "22"
            - cell "‏21,976 ‏₪"
            - cell "‏797,868 ‏₪"
          - row "23 ‏19,923 ‏₪ ‏817,791 ‏₪":
            - rowheader "23"
            - cell "‏19,923 ‏₪"
            - cell "‏817,791 ‏₪"
          - row "24 ‏17,748 ‏₪ ‏835,539 ‏₪":
            - rowheader "24"
            - cell "‏17,748 ‏₪"
            - cell "‏835,539 ‏₪"
          - row "25 ‏15,444 ‏₪ ‏850,983 ‏₪":
            - rowheader "25"
            - cell "‏15,444 ‏₪"
            - cell "‏850,983 ‏₪"
          - row "26 ‏13,004 ‏₪ ‏863,987 ‏₪":
            - rowheader "26"
            - cell "‏13,004 ‏₪"
            - cell "‏863,987 ‏₪"
          - row "27 ‏10,420 ‏₪ ‏874,407 ‏₪":
            - rowheader "27"
            - cell "‏10,420 ‏₪"
            - cell "‏874,407 ‏₪"
          - row "28 ‏7,685 ‏₪ ‏882,092 ‏₪":
            - rowheader "28"
            - cell "‏7,685 ‏₪"
            - cell "‏882,092 ‏₪"
          - row "29 ‏4,790 ‏₪ ‏886,882 ‏₪":
            - rowheader "29"
            - cell "‏4,790 ‏₪"
            - cell "‏886,882 ‏₪"
          - row "30 ‏1,726 ‏₪ ‏888,608 ‏₪":
            - rowheader "30"
            - cell "‏1,726 ‏₪"
            - cell "‏888,608 ‏₪"
      - heading "הצמדה מצטברת לאורך זמן" [level=3]
      - text: הצמדה שנתית סה"כ מצטבר
      - img "גרף הצמדה מצטברת לאורך זמן לפי שנה": ₪0 ₪1K ₪2K ₪3K ₪4K ₪5K ₪6K ₪0 ₪20K ₪40K ₪60K ₪80K ₪100K ₪120K 1 3 5 7 9 11 13 15 17 19 21 23 25 27 29 הצמדה שנתית הצמדה מצטברת
      - heading "הצמדה מצטברת לאורך זמן" [level=4]
      - table "תמהיל 1":
        - caption: תמהיל 1
        - rowgroup:
          - row "שנה הצמדה שנתית סה\"כ מצטבר":
            - columnheader "שנה"
            - columnheader "הצמדה שנתית"
            - columnheader "סה\"כ מצטבר"
        - rowgroup:
          - row "1 ‏4,635 ‏₪ ‏4,635 ‏₪":
            - rowheader "1"
            - cell "‏4,635 ‏₪"
            - cell "‏4,635 ‏₪"
          - row "2 ‏4,878 ‏₪ ‏9,513 ‏₪":
            - rowheader "2"
            - cell "‏4,878 ‏₪"
            - cell "‏9,513 ‏₪"
          - row "3 ‏4,673 ‏₪ ‏14,186 ‏₪":
            - rowheader "3"
            - cell "‏4,673 ‏₪"
            - cell "‏14,186 ‏₪"
          - row "4 ‏4,448 ‏₪ ‏18,634 ‏₪":
            - rowheader "4"
            - cell "‏4,448 ‏₪"
            - cell "‏18,634 ‏₪"
          - row "5 ‏4,203 ‏₪ ‏22,837 ‏₪":
            - rowheader "5"
            - cell "‏4,203 ‏₪"
            - cell "‏22,837 ‏₪"
          - row "6 ‏3,936 ‏₪ ‏26,773 ‏₪":
            - rowheader "6"
            - cell "‏3,936 ‏₪"
            - cell "‏26,773 ‏₪"
          - row "7 ‏3,646 ‏₪ ‏30,419 ‏₪":
            - rowheader "7"
            - cell "‏3,646 ‏₪"
            - cell "‏30,419 ‏₪"
          - row "8 ‏3,331 ‏₪ ‏33,749 ‏₪":
            - rowheader "8"
            - cell "‏3,331 ‏₪"
            - cell "‏33,749 ‏₪"
          - row "9 ‏2,989 ‏₪ ‏36,739 ‏₪":
            - rowheader "9"
            - cell "‏2,989 ‏₪"
            - cell "‏36,739 ‏₪"
          - row "10 ‏2,621 ‏₪ ‏39,359 ‏₪":
            - rowheader "10"
            - cell "‏2,621 ‏₪"
            - cell "‏39,359 ‏₪"
          - row "11 ‏2,223 ‏₪ ‏41,582 ‏₪":
            - rowheader "11"
            - cell "‏2,223 ‏₪"
            - cell "‏41,582 ‏₪"
          - row "12 ‏1,794 ‏₪ ‏43,376 ‏₪":
            - rowheader "12"
            - cell "‏1,794 ‏₪"
            - cell "‏43,376 ‏₪"
          - row "13 ‏1,332 ‏₪ ‏44,708 ‏₪":
            - rowheader "13"
            - cell "‏1,332 ‏₪"
            - cell "‏44,708 ‏₪"
          - row "14 ‏836 ‏₪ ‏45,544 ‏₪":
            - rowheader "14"
            - cell "‏836 ‏₪"
            - cell "‏45,544 ‏₪"
          - row "15 ‏303 ‏₪ ‏45,847 ‏₪":
            - rowheader "15"
            - cell "‏303 ‏₪"
            - cell "‏45,847 ‏₪"
      - table "תמהיל 2":
        - caption: תמהיל 2
        - rowgroup:
          - row "שנה הצמדה שנתית סה\"כ מצטבר":
            - columnheader "שנה"
            - columnheader "הצמדה שנתית"
            - columnheader "סה\"כ מצטבר"
        - rowgroup:
          - row "1 ‏4,713 ‏₪ ‏4,713 ‏₪":
            - rowheader "1"
            - cell "‏4,713 ‏₪"
            - cell "‏4,713 ‏₪"
          - row "2 ‏5,133 ‏₪ ‏9,846 ‏₪":
            - rowheader "2"
            - cell "‏5,133 ‏₪"
            - cell "‏9,846 ‏₪"
          - row "3 ‏5,117 ‏₪ ‏14,963 ‏₪":
            - rowheader "3"
            - cell "‏5,117 ‏₪"
            - cell "‏14,963 ‏₪"
          - row "4 ‏5,096 ‏₪ ‏20,059 ‏₪":
            - rowheader "4"
            - cell "‏5,096 ‏₪"
            - cell "‏20,059 ‏₪"
          - row "5 ‏5,068 ‏₪ ‏25,127 ‏₪":
            - rowheader "5"
            - cell "‏5,068 ‏₪"
            - cell "‏25,127 ‏₪"
          - row "6 ‏5,032 ‏₪ ‏30,159 ‏₪":
            - rowheader "6"
            - cell "‏5,032 ‏₪"
            - cell "‏30,159 ‏₪"
          - row "7 ‏4,989 ‏₪ ‏35,148 ‏₪":
            - rowheader "7"
            - cell "‏4,989 ‏₪"
            - cell "‏35,148 ‏₪"
          - row "8 ‏4,938 ‏₪ ‏40,086 ‏₪":
            - rowheader "8"
            - cell "‏4,938 ‏₪"
            - cell "‏40,086 ‏₪"
          - row "9 ‏4,878 ‏₪ ‏44,964 ‏₪":
            - rowheader "9"
            - cell "‏4,878 ‏₪"
            - cell "‏44,964 ‏₪"
          - row "10 ‏4,808 ‏₪ ‏49,772 ‏₪":
            - rowheader "10"
            - cell "‏4,808 ‏₪"
            - cell "‏49,772 ‏₪"
          - row "11 ‏4,729 ‏₪ ‏54,502 ‏₪":
            - rowheader "11"
            - cell "‏4,729 ‏₪"
            - cell "‏54,502 ‏₪"
          - row "12 ‏4,639 ‏₪ ‏59,141 ‏₪":
            - rowheader "12"
            - cell "‏4,639 ‏₪"
            - cell "‏59,141 ‏₪"
          - row "13 ‏4,538 ‏₪ ‏63,680 ‏₪":
            - rowheader "13"
            - cell "‏4,538 ‏₪"
            - cell "‏63,680 ‏₪"
          - row "14 ‏4,426 ‏₪ ‏68,105 ‏₪":
            - rowheader "14"
            - cell "‏4,426 ‏₪"
            - cell "‏68,105 ‏₪"
          - row "15 ‏4,300 ‏₪ ‏72,405 ‏₪":
            - rowheader "15"
            - cell "‏4,300 ‏₪"
            - cell "‏72,405 ‏₪"
          - row "16 ‏4,161 ‏₪ ‏76,566 ‏₪":
            - rowheader "16"
            - cell "‏4,161 ‏₪"
            - cell "‏76,566 ‏₪"
          - row "17 ‏4,008 ‏₪ ‏80,574 ‏₪":
            - rowheader "17"
            - cell "‏4,008 ‏₪"
            - cell "‏80,574 ‏₪"
          - row "18 ‏3,839 ‏₪ ‏84,413 ‏₪":
            - rowheader "18"
            - cell "‏3,839 ‏₪"
            - cell "‏84,413 ‏₪"
          - row "19 ‏3,655 ‏₪ ‏88,068 ‏₪":
            - rowheader "19"
            - cell "‏3,655 ‏₪"
            - cell "‏88,068 ‏₪"
          - row "20 ‏3,453 ‏₪ ‏91,522 ‏₪":
            - rowheader "20"
            - cell "‏3,453 ‏₪"
            - cell "‏91,522 ‏₪"
          - row "21 ‏3,234 ‏₪ ‏94,756 ‏₪":
            - rowheader "21"
            - cell "‏3,234 ‏₪"
            - cell "‏94,756 ‏₪"
          - row "22 ‏2,995 ‏₪ ‏97,751 ‏₪":
            - rowheader "22"
            - cell "‏2,995 ‏₪"
            - cell "‏97,751 ‏₪"
          - row "23 ‏2,737 ‏₪ ‏100,488 ‏₪":
            - rowheader "23"
            - cell "‏2,737 ‏₪"
            - cell "‏100,488 ‏₪"
          - row "24 ‏2,456 ‏₪ ‏102,944 ‏₪":
            - rowheader "24"
            - cell "‏2,456 ‏₪"
            - cell "‏102,944 ‏₪"
          - row "25 ‏2,153 ‏₪ ‏105,097 ‏₪":
            - rowheader "25"
            - cell "‏2,153 ‏₪"
            - cell "‏105,097 ‏₪"
          - row "26 ‏1,826 ‏₪ ‏106,924 ‏₪":
            - rowheader "26"
            - cell "‏1,826 ‏₪"
            - cell "‏106,924 ‏₪"
          - row "27 ‏1,474 ‏₪ ‏108,397 ‏₪":
            - rowheader "27"
            - cell "‏1,474 ‏₪"
            - cell "‏108,397 ‏₪"
          - row "28 ‏1,095 ‏₪ ‏109,492 ‏₪":
            - rowheader "28"
            - cell "‏1,095 ‏₪"
            - cell "‏109,492 ‏₪"
          - row "29 ‏687 ‏₪ ‏110,179 ‏₪":
            - rowheader "29"
            - cell "‏687 ‏₪"
            - cell "‏110,179 ‏₪"
          - row "30 ‏249 ‏₪ ‏110,428 ‏₪":
            - rowheader "30"
            - cell "‏249 ‏₪"
            - cell "‏110,428 ‏₪"
      - heading "עמלת פירעון מוקדם לאורך זמן" [level=3]
      - img "גרף עמלת פירעון מוקדם לאורך זמן לפי שנה": ₪0 ₪25 ₪50 ₪75 ₪94 1 3 5 7 9 11 13 15 17 19 21 23 25 27 29 עמלת היוון
      - heading "עמלת פירעון מוקדם לאורך זמן" [level=4]
      - list:
        - listitem: "תמהיל 1: מ-‏0 ‏₪ ל-‏22 ‏₪"
        - listitem: "תמהיל 2: מ-‏0 ‏₪ ל-‏15 ‏₪"
      - heading "החזר חודשי לפי תרחיש ריבית" [level=3]
      - text: "ללא שינוי טווח: ±1 נק'"
      - list "מועדי עדכון ריבית לכל תמהיל":
        - 'listitem "תמהיל 1, עדכוני ריבית: 6 ו-11"': "תמהיל 1 עדכוני ריבית: 6 ו-11"
        - 'listitem "תמהיל 2, עדכוני ריבית: 6, 11, 16, 21 ו-26"': "תמהיל 2 עדכוני ריבית: 6, 11, 16, 21 ו-26"
      - img "גרף החזר חודשי לפי תרחישי ריבית לכל תמהיל, עם טווח תרחישים מוצלל ומועדי עדכון מסומנים": ₪4K ₪6K ₪8K ₪10K 1 3 5 7 9 11 13 15 17 19 21 23 25 27 29 תשלום חודשי
      - heading "החזר חודשי לפי תרחיש ריבית" [level=4]
      - table "החזר חודשי לפי שנה ותרחיש ריבית עבור תמהיל 1":
        - caption: תמהיל 1
        - rowgroup:
          - row "שנה ללא שינוי עלייה של 1 נק' ירידה של 1 נק'":
            - columnheader "שנה"
            - columnheader "ללא שינוי"
            - columnheader "עלייה של 1 נק'"
            - columnheader "ירידה של 1 נק'"
        - rowgroup:
          - row "1 ‏7,718 ‏₪ ‏7,718 ‏₪ ‏7,718 ‏₪":
            - rowheader "1"
            - cell "‏7,718 ‏₪"
            - cell "‏7,718 ‏₪"
            - cell "‏7,718 ‏₪"
          - row "2 ‏7,754 ‏₪ ‏7,754 ‏₪ ‏7,754 ‏₪":
            - rowheader "2"
            - cell "‏7,754 ‏₪"
            - cell "‏7,754 ‏₪"
            - cell "‏7,754 ‏₪"
          - row "3 ‏7,791 ‏₪ ‏7,791 ‏₪ ‏7,791 ‏₪":
            - rowheader "3"
            - cell "‏7,791 ‏₪"
            - cell "‏7,791 ‏₪"
            - cell "‏7,791 ‏₪"
          - row "4 ‏7,828 ‏₪ ‏7,828 ‏₪ ‏7,828 ‏₪":
            - rowheader "4"
            - cell "‏7,828 ‏₪"
            - cell "‏7,828 ‏₪"
            - cell "‏7,828 ‏₪"
          - row "5 ‏7,866 ‏₪ ‏7,866 ‏₪ ‏7,866 ‏₪":
            - rowheader "5"
            - cell "‏7,866 ‏₪"
            - cell "‏7,866 ‏₪"
            - cell "‏7,866 ‏₪"
          - row "6 ‏7,905 ‏₪ ‏8,001 ‏₪ ‏7,812 ‏₪":
            - rowheader "6"
            - cell "‏7,905 ‏₪"
            - cell "‏8,001 ‏₪"
            - cell "‏7,812 ‏₪"
          - row "7 ‏7,945 ‏₪ ‏8,043 ‏₪ ‏7,849 ‏₪":
            - rowheader "7"
            - cell "‏7,945 ‏₪"
            - cell "‏8,043 ‏₪"
            - cell "‏7,849 ‏₪"
          - row "8 ‏7,985 ‏₪ ‏8,085 ‏₪ ‏7,888 ‏₪":
            - rowheader "8"
            - cell "‏7,985 ‏₪"
            - cell "‏8,085 ‏₪"
            - cell "‏7,888 ‏₪"
          - row "9 ‏8,026 ‏₪ ‏8,128 ‏₪ ‏7,927 ‏₪":
            - rowheader "9"
            - cell "‏8,026 ‏₪"
            - cell "‏8,128 ‏₪"
            - cell "‏7,927 ‏₪"
          - row "10 ‏8,068 ‏₪ ‏8,173 ‏₪ ‏7,967 ‏₪":
            - rowheader "10"
            - cell "‏8,068 ‏₪"
            - cell "‏8,173 ‏₪"
            - cell "‏7,967 ‏₪"
          - row "11 ‏8,111 ‏₪ ‏8,274 ‏₪ ‏7,957 ‏₪":
            - rowheader "11"
            - cell "‏8,111 ‏₪"
            - cell "‏8,274 ‏₪"
            - cell "‏7,957 ‏₪"
          - row "12 ‏8,155 ‏₪ ‏8,321 ‏₪ ‏7,997 ‏₪":
            - rowheader "12"
            - cell "‏8,155 ‏₪"
            - cell "‏8,321 ‏₪"
            - cell "‏7,997 ‏₪"
          - row "13 ‏8,200 ‏₪ ‏8,369 ‏₪ ‏8,039 ‏₪":
            - rowheader "13"
            - cell "‏8,200 ‏₪"
            - cell "‏8,369 ‏₪"
            - cell "‏8,039 ‏₪"
          - row "14 ‏8,245 ‏₪ ‏8,418 ‏₪ ‏8,081 ‏₪":
            - rowheader "14"
            - cell "‏8,245 ‏₪"
            - cell "‏8,418 ‏₪"
            - cell "‏8,081 ‏₪"
          - row "15 ‏8,292 ‏₪ ‏8,468 ‏₪ ‏8,124 ‏₪":
            - rowheader "15"
            - cell "‏8,292 ‏₪"
            - cell "‏8,468 ‏₪"
            - cell "‏8,124 ‏₪"
      - table "החזר חודשי לפי שנה ותרחיש ריבית עבור תמהיל 2":
        - caption: תמהיל 2
        - rowgroup:
          - row "שנה ללא שינוי עלייה של 1 נק' ירידה של 1 נק'":
            - columnheader "שנה"
            - columnheader "ללא שינוי"
            - columnheader "עלייה של 1 נק'"
            - columnheader "ירידה של 1 נק'"
        - rowgroup:
          - row "1 ‏5,153 ‏₪ ‏5,153 ‏₪ ‏5,153 ‏₪":
            - rowheader "1"
            - cell "‏5,153 ‏₪"
            - cell "‏5,153 ‏₪"
            - cell "‏5,153 ‏₪"
          - row "2 ‏5,175 ‏₪ ‏5,175 ‏₪ ‏5,175 ‏₪":
            - rowheader "2"
            - cell "‏5,175 ‏₪"
            - cell "‏5,175 ‏₪"
            - cell "‏5,175 ‏₪"
          - row "3 ‏5,197 ‏₪ ‏5,197 ‏₪ ‏5,197 ‏₪":
            - rowheader "3"
            - cell "‏5,197 ‏₪"
            - cell "‏5,197 ‏₪"
            - cell "‏5,197 ‏₪"
          - row "4 ‏5,220 ‏₪ ‏5,220 ‏₪ ‏5,220 ‏₪":
            - rowheader "4"
            - cell "‏5,220 ‏₪"
            - cell "‏5,220 ‏₪"
            - cell "‏5,220 ‏₪"
          - row "5 ‏5,244 ‏₪ ‏5,244 ‏₪ ‏5,244 ‏₪":
            - rowheader "5"
            - cell "‏5,244 ‏₪"
            - cell "‏5,244 ‏₪"
            - cell "‏5,244 ‏₪"
          - row "6 ‏5,267 ‏₪ ‏5,404 ‏₪ ‏5,139 ‏₪":
            - rowheader "6"
            - cell "‏5,267 ‏₪"
            - cell "‏5,404 ‏₪"
            - cell "‏5,139 ‏₪"
          - row "7 ‏5,291 ‏₪ ‏5,431 ‏₪ ‏5,160 ‏₪":
            - rowheader "7"
            - cell "‏5,291 ‏₪"
            - cell "‏5,431 ‏₪"
            - cell "‏5,160 ‏₪"
          - row "8 ‏5,316 ‏₪ ‏5,459 ‏₪ ‏5,182 ‏₪":
            - rowheader "8"
            - cell "‏5,316 ‏₪"
            - cell "‏5,459 ‏₪"
            - cell "‏5,182 ‏₪"
          - row "9 ‏5,341 ‏₪ ‏5,487 ‏₪ ‏5,205 ‏₪":
            - rowheader "9"
            - cell "‏5,341 ‏₪"
            - cell "‏5,487 ‏₪"
            - cell "‏5,205 ‏₪"
          - row "10 ‏5,367 ‏₪ ‏5,515 ‏₪ ‏5,228 ‏₪":
            - rowheader "10"
            - cell "‏5,367 ‏₪"
            - cell "‏5,515 ‏₪"
            - cell "‏5,228 ‏₪"
          - row "11 ‏5,393 ‏₪ ‏5,677 ‏₪ ‏5,143 ‏₪":
            - rowheader "11"
            - cell "‏5,393 ‏₪"
            - cell "‏5,677 ‏₪"
            - cell "‏5,143 ‏₪"
          - row "12 ‏5,420 ‏₪ ‏5,709 ‏₪ ‏5,164 ‏₪":
            - rowheader "12"
            - cell "‏5,420 ‏₪"
            - cell "‏5,709 ‏₪"
            - cell "‏5,164 ‏₪"
          - row "13 ‏5,447 ‏₪ ‏5,742 ‏₪ ‏5,187 ‏₪":
            - rowheader "13"
            - cell "‏5,447 ‏₪"
            - cell "‏5,742 ‏₪"
            - cell "‏5,187 ‏₪"
          - row "14 ‏5,475 ‏₪ ‏5,776 ‏₪ ‏5,209 ‏₪":
            - rowheader "14"
            - cell "‏5,475 ‏₪"
            - cell "‏5,776 ‏₪"
            - cell "‏5,209 ‏₪"
          - row "15 ‏5,503 ‏₪ ‏5,810 ‏₪ ‏5,232 ‏₪":
            - rowheader "15"
            - cell "‏5,503 ‏₪"
            - cell "‏5,810 ‏₪"
            - cell "‏5,232 ‏₪"
          - row "16 ‏5,532 ‏₪ ‏5,965 ‏₪ ‏5,170 ‏₪":
            - rowheader "16"
            - cell "‏5,532 ‏₪"
            - cell "‏5,965 ‏₪"
            - cell "‏5,170 ‏₪"
          - row "17 ‏5,562 ‏₪ ‏6,004 ‏₪ ‏5,192 ‏₪":
            - rowheader "17"
            - cell "‏5,562 ‏₪"
            - cell "‏6,004 ‏₪"
            - cell "‏5,192 ‏₪"
          - row "18 ‏5,592 ‏₪ ‏6,043 ‏₪ ‏5,215 ‏₪":
            - rowheader "18"
            - cell "‏5,592 ‏₪"
            - cell "‏6,043 ‏₪"
            - cell "‏5,215 ‏₪"
          - row "19 ‏5,623 ‏₪ ‏6,082 ‏₪ ‏5,238 ‏₪":
            - rowheader "19"
            - cell "‏5,623 ‏₪"
            - cell "‏6,082 ‏₪"
            - cell "‏5,238 ‏₪"
          - row "20 ‏5,654 ‏₪ ‏6,123 ‏₪ ‏5,262 ‏₪":
            - rowheader "20"
            - cell "‏5,654 ‏₪"
            - cell "‏6,123 ‏₪"
            - cell "‏5,262 ‏₪"
          - row "21 ‏5,686 ‏₪ ‏6,261 ‏₪ ‏5,286 ‏₪":
            - rowheader "21"
            - cell "‏5,686 ‏₪"
            - cell "‏6,261 ‏₪"
            - cell "‏5,286 ‏₪"
          - row "22 ‏5,718 ‏₪ ‏6,305 ‏₪ ‏5,310 ‏₪":
            - rowheader "22"
            - cell "‏5,718 ‏₪"
            - cell "‏6,305 ‏₪"
            - cell "‏5,310 ‏₪"
          - row "23 ‏5,752 ‏₪ ‏6,350 ‏₪ ‏5,335 ‏₪":
            - rowheader "23"
            - cell "‏5,752 ‏₪"
            - cell "‏6,350 ‏₪"
            - cell "‏5,335 ‏₪"
          - row "24 ‏5,786 ‏₪ ‏6,395 ‏₪ ‏5,361 ‏₪":
            - rowheader "24"
            - cell "‏5,786 ‏₪"
            - cell "‏6,395 ‏₪"
            - cell "‏5,361 ‏₪"
          - row "25 ‏5,820 ‏₪ ‏6,442 ‏₪ ‏5,387 ‏₪":
            - rowheader "25"
            - cell "‏5,820 ‏₪"
            - cell "‏6,442 ‏₪"
            - cell "‏5,387 ‏₪"
          - row "26 ‏5,855 ‏₪ ‏6,548 ‏₪ ‏5,413 ‏₪":
            - rowheader "26"
            - cell "‏5,855 ‏₪"
            - cell "‏6,548 ‏₪"
            - cell "‏5,413 ‏₪"
          - row "27 ‏5,891 ‏₪ ‏6,598 ‏₪ ‏5,441 ‏₪":
            - rowheader "27"
            - cell "‏5,891 ‏₪"
            - cell "‏6,598 ‏₪"
            - cell "‏5,441 ‏₪"
          - row "28 ‏5,928 ‏₪ ‏6,649 ‏₪ ‏5,468 ‏₪":
            - rowheader "28"
            - cell "‏5,928 ‏₪"
            - cell "‏6,649 ‏₪"
            - cell "‏5,468 ‏₪"
          - row "29 ‏5,965 ‏₪ ‏6,701 ‏₪ ‏5,496 ‏₪":
            - rowheader "29"
            - cell "‏5,965 ‏₪"
            - cell "‏6,701 ‏₪"
            - cell "‏5,496 ‏₪"
          - row "30 ‏6,004 ‏₪ ‏6,754 ‏₪ ‏5,525 ‏₪":
            - rowheader "30"
            - cell "‏6,004 ‏₪"
            - cell "‏6,754 ‏₪"
            - cell "‏5,525 ‏₪"
    - paragraph: ההשוואה מבוססת על אותם חישובים כמו המחשבון הראשי והיא הערכה כללית בלבד - אינה הצעה או אישור הלוואה.
- contentinfo:
  - text: makeyev finance © 2026
  - paragraph:
    - link "ראשי":
      - /url: /
  - paragraph:
    - link "השירות שלנו":
      - /url: /services
  - paragraph:
    - link "מחשבון משכנתא":
      - /url: /calculators
  - paragraph:
    - link "מאמרים":
      - /url: /articles
  - paragraph:
    - link "צרו קשר":
      - /url: /contact
  - link:
    - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
  - link:
    - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
  - link:
    - /url: https://wa.me/972527729974?text=What's%20up%3F
  - link:
    - /url: tel:0527729974
- alert
```

# Test source

```ts
  34  |     // the DIRECT-visit test below asserts: that visit never fetches BOI and so
  35  |     // keeps the 5.75 fallback prime, while this one carries the calculator's
  36  |     // live 6.0 rate over.
  37  |     await calc.goto()
  38  |     await expect(calc.avgMonthlyPayment).toHaveText(ils(8_323))
  39  |     await calc.page.getByTestId('open-comparison').click()
  40  |     await expect(calc.page.getByTestId('compare-shell')).toBeVisible()
  41  |     await expect(page.getByTestId('compare-metric-avgPayment-1')).toContainText(ils(8_065))
  42  |     await expect(page.getByTestId('compare-metric-recommendedIncome-1')).toContainText(ils(24_500))
  43  |   })
  44  | 
  45  |   test('default (direct) visit opens scenario 1 with the calculator default mix', async ({
  46  |     page,
  47  |   }) => {
  48  |     await page.goto('/compare')
  49  |     await expect(page.getByTestId('compare-shell')).toBeVisible()
  50  |     // Desktop renders one result card per scenario.
  51  |     await expect(page.getByTestId('compare-result-card-1')).toBeVisible()
  52  |     await expect(page.getByTestId('compare-result-card-2')).toBeVisible()
  53  |     // Scenario 1 (תמהיל 1) opens with the calculator's own ₪1,000,000
  54  |     // תמהיל מומלץ: 400k prime @ 5.75 + 340k fixed @ 4.5 + 260k indexed @ 3.0
  55  |     // (fallback prime - the compare page does not fetch the live BOI rate).
  56  |     await expect(page.getByTestId('compare-track-amount-1-1')).toHaveValue('400,000')
  57  |     await expect(page.getByTestId('compare-track-rate-1-1')).toHaveValue('5.75')
  58  |     // Scenario 2 stays blank: the alternative mix is the user's to define.
  59  |     await expect(page.getByTestId('compare-track-amount-2-1')).toHaveValue('')
  60  |     await expect(page.getByTestId('compare-track-rate-2-1')).toHaveValue('4.5')
  61  |     // One priced card has nothing to beat yet: no best highlighting.
  62  |     await expect(page.getByTestId('compare-metric-avgPayment-1')).not.toHaveClass(/best/)
  63  |     await expect(page.getByTestId('compare-metric-avgPayment-2')).not.toHaveClass(/best/)
  64  |     // Scenario 1's mix averages ₪8,011.56/month (hand-checked golden:
  65  |     // total 1,442,081 / 180 months); the blank card reads as "no figures
  66  |     // yet", not as a ₪0 mortgage.
  67  |     await expect(page.getByTestId('compare-metric-avgPayment-1').locator('dd')).toHaveText(
  68  |       ils(8_012),
  69  |     )
  70  |     await expect(page.getByTestId('compare-metric-avgPayment-2').locator('dd')).toHaveText('-')
  71  |     // The recommended net income metric: 33% ceiling on the average payment
  72  |     // (ceil(8011.56/0.33/500)·500 = 24,500); dash for the blank scenario.
  73  |     await expect(page.getByTestId('compare-metric-recommendedIncome-1').locator('dd')).toHaveText(
  74  |       ils(24_500),
  75  |     )
  76  |     await expect(page.getByTestId('compare-metric-recommendedIncome-2').locator('dd')).toHaveText(
  77  |       '-',
  78  |     )
  79  |     await expect(page.getByTestId('compare-result-card-2')).toContainText('הזינו מסלולים')
  80  |     // A term now exists, so the payments metric names it instead of the generic.
  81  |     await expect(page.getByTestId('compare-metric-totalPayment-1').locator('dt')).toHaveText(
  82  |       'סך התשלומים ל-15 שנים',
  83  |     )
  84  |   })
  85  | 
  86  |   test('tweaking one scenario highlights the best value per row', async ({ calc, page }) => {
  87  |     await gotoSeeded(calc)
  88  |     // Scenario 2 opens blank, so give it something to compare against by
  89  |     // duplicating the mix the calculator seeded into scenario 1 (the copy
  90  |     // lands in the middle: [mix, copy, blank]).
  91  |     await page.getByTestId('compare-duplicate-1').click()
  92  |     await expect(page.getByTestId('compare-scenario-editor-3')).toBeVisible()
  93  |     // Scenario 1: stretch the scenario term to 20 years - the same loan over
  94  |     // 240 months instead of 180, so a lower average payment (6,784.52 vs
  95  |     // 8,065.35, seeded at the mocked prime 6.0) and a higher total interest
  96  |     // (563,258 vs 405,916). The scenario term slider drives every track.
  97  |     await page.getByTestId('compare-term-1').fill('20')
  98  | 
  99  |     // The longer term must win the average-payment metric (scenario 1's card)
  100 |     // while losing the total-interest metric (scenario 2's card wins).
  101 |     await expect(page.getByTestId('compare-metric-totalInterest-2')).toHaveClass(/best/)
  102 |     await expect(page.getByTestId('compare-metric-avgPayment-1')).toHaveClass(/best/)
  103 |   })
  104 | 
  105 |   test('compares cash flow against the baseline and keeps the remaining debt separate', async ({
  106 |     page,
  107 |   }) => {
  108 |     await page.goto('/compare')
  109 |     await expect(page.getByTestId('compare-shell')).toBeVisible()
  110 |     // Baseline: the default 15-year mix. Candidate: the same mix over 30 years.
  111 |     await page.getByTestId('compare-duplicate-1').click()
  112 |     await expect(page.getByTestId('compare-scenario-editor-3')).toBeVisible()
  113 |     await page.getByTestId('compare-term-2').fill('30')
  114 | 
  115 |     const compare = new ComparePage(page)
  116 |     await expect(compare.cashFlowSection).toBeVisible()
  117 |     await expect(compare.cashFlowSection).toContainText('השוואת תזרים מול הבסיס')
  118 | 
  119 |     // The baseline card shows the current mix's own figures beside the
  120 |     // deltas, so the reader can see what the differences are measured against.
  121 |     await expect(page.getByTestId('compare-cashflow-baseline')).toBeVisible()
  122 |     await expect(page.getByTestId('compare-cashflow-baseline-firstPayment')).toContainText('₪')
  123 |     await expect(page.getByTestId('compare-cashflow-baseline-firstPayment')).not.toContainText('+')
  124 |     await expect(page.getByTestId('compare-cashflow-baseline-outlay')).toContainText('₪')
  125 | 
  126 |     // The 30-year mix pays less each month, so the cash-flow delta is positive.
  127 |     await expect(compare.cashFlowFirstPayment).toContainText('+')
  128 |     // ...but it still owes principal when the 15-year baseline is paid off, and
  129 |     // that debt is reported separately instead of being counted as savings.
  130 |     await expect(compare.cashFlowBalance).toContainText('-')
  131 |     // A signed amount keeps its sign at the start of an LTR-isolated run, so an
  132 |     // RTL line cannot flip "-184,322 ₪" into "184,322 ₪-".
  133 |     await expect(compare.cashFlowBalance).toHaveText(/^\u2066-/)
> 134 |     await expect(compare.cashFlowBreakEven).toContainText('החודש הראשון')
      |                                             ^ Error: expect(locator).toContainText(expected) failed
  135 |     await expect(compare.cashFlowSection).toContainText('יתרת הקרן מוצגת בנפרד')
  136 |   })
  137 | 
  138 |   test('the early-repayment fee card stays and explains a zero fee', async ({ page }) => {
  139 |     await page.goto('/compare')
  140 |     await expect(page.getByTestId('compare-shell')).toBeVisible()
  141 | 
  142 |     // A mix priced well below the comparison rate owes no early-repayment fee.
  143 |     const rates = page.locator('[data-testid^="compare-track-rate-1-"]')
  144 |     const count = await rates.count()
  145 |     for (let index = 0; index < count; index++) {
  146 |       await rates.nth(index).fill('1')
  147 |       await rates.nth(index).blur()
  148 |     }
  149 | 
  150 |     // The card no longer disappears with the data: it keeps the gallery's
  151 |     // shape and says why there is nothing to plot.
  152 |     const panel = page.getByTestId('compare-trend-prepayment')
  153 |     await expect(panel).toBeVisible()
  154 |     await expect(panel).toContainText('עמלת פירעון מוקדם לאורך זמן')
  155 |     await expect(page.getByTestId('compare-trend-prepayment-empty')).toBeVisible()
  156 |     await expect(page.getByTestId('compare-trend-prepayment-empty')).toContainText(
  157 |       'אין עמלה להציג',
  158 |     )
  159 |   })
  160 | 
  161 |   test('the cheapest compliant mix is marked as the best-value mix', async ({ page }) => {
  162 |     await page.goto('/compare')
  163 |     await expect(page.getByTestId('compare-shell')).toBeVisible()
  164 |     // One priced mix has nothing to beat yet, so nothing is recommended.
  165 |     await expect(page.getByTestId('compare-result-card-1')).not.toHaveClass(/is-best/)
  166 |     await expect(page.getByTestId('compare-result-card-2')).not.toHaveClass(/is-best/)
  167 | 
  168 |     // Duplicate mix 1, then stretch the copy's term to 30 years: the same mix
  169 |     // over twice the term owes the bank materially more interest per shekel
  170 |     // borrowed, so the untouched 15-year original is the cheaper credit and
  171 |     // takes the teal ring + badge.
  172 |     await page.getByTestId('compare-duplicate-1').click()
  173 |     await expect(page.getByTestId('compare-scenario-editor-3')).toBeVisible()
  174 |     await page.getByTestId('compare-term-2').fill('30')
  175 | 
  176 |     await expect(page.getByTestId('compare-result-card-1')).toHaveClass(/is-best/)
  177 |     await expect(page.getByTestId('compare-result-card-1')).toContainText(
  178 |       'התמהיל המשתלם ביותר',
  179 |     )
  180 |     await expect(page.getByTestId('compare-result-card-1')).toHaveAttribute(
  181 |       'data-best-mix',
  182 |       'true',
  183 |     )
  184 |     await expect(page.getByTestId('compare-result-card-2')).not.toHaveClass(/is-best/)
  185 |     await expect(page.getByTestId('compare-result-card-2')).not.toContainText(
  186 |       'התמהיל המשתלם ביותר',
  187 |     )
  188 | 
  189 |     // The badge itself carries the reason, briefly, so no separate caption is
  190 |     // needed on the page.
  191 |     await expect(
  192 |       page.getByTestId('compare-result-card-1').locator('.compare-best-mix-badge'),
  193 |     ).toHaveText('התמהיל המשתלם ביותר: עלות אשראי נמוכה')
  194 | 
  195 |     // The ring and the badge share the theme's deep teal (--calc-teal-dark),
  196 |     // not the brand green: both flip together in dark mode.
  197 |     const colors = (await page.evaluate(`(() => {
  198 |       const card = document.querySelector('[data-testid="compare-result-card-1"]')
  199 |       const badge = card.querySelector('.compare-best-mix-badge')
  200 |       return {
  201 |         border: getComputedStyle(card).borderTopColor,
  202 |         badge: getComputedStyle(badge).backgroundColor,
  203 |       }
  204 |     })()`)) as { border: string; badge: string }
  205 |     expect(colors.border).toBe(colors.badge)
  206 |     expect(colors.border).not.toBe('rgb(35, 185, 55)')
  207 |   })
  208 | 
  209 |   test('blank shared inputs hint the values the priced scenarios need', async ({ page }) => {
  210 |     await page.goto('/compare')
  211 |     // Scenario 1 carries the calculator's ₪1,000,000 recommended mix and
  212 |     // scenario 2 is blank, so the hints come from that one priced column:
  213 |     // the value financing ₪1M at the 75% first-home limit, its required 25%
  214 |     // equity, and the income whose 33% ceiling allowance carries the mix's
  215 |     // 7,718.13 first payment.
  216 |     await expect(page.getByTestId('compare-property-value')).toHaveAttribute(
  217 |       'placeholder',
  218 |       '1,333,500',
  219 |     )
  220 |     await expect(page.getByTestId('compare-capital')).toHaveAttribute('placeholder', '250,000')
  221 |     await expect(page.getByTestId('compare-income')).toHaveAttribute('placeholder', '23,500')
  222 | 
  223 |     // Typing the property value drops its own hint (advice only shows while
  224 |     // the field is blank) and re-derives the equity hint from the typed value
  225 |     // (25% of ₪1.2M), following תכלית הרכישה.
  226 |     await page.getByTestId('compare-property-value').fill('1,200,000')
  227 |     expect(await page.getByTestId('compare-property-value').getAttribute('placeholder')).toBeNull()
  228 |     await expect(page.getByTestId('compare-capital')).toHaveAttribute('placeholder', '300,000')
  229 | 
  230 |     // תכלית הרכישה re-prices the same hint: an investment property needs 50%
  231 |     // of the ₪1.2M value in equity.
  232 |     await page.getByTestId('compare-purpose').selectOption('investment')
  233 |     await expect(page.getByTestId('compare-capital')).toHaveAttribute('placeholder', '600,000')
  234 |   })
```
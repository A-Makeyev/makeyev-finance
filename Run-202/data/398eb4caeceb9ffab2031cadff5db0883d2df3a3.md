# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/crmWrites.spec.ts >> signed-in case document writes >> an advisor requests, uploads, downloads and verifies a case document
- Location: e2e/tests/ui/crmWrites.spec.ts:77:7

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: getByTestId('case-document-title').first()
Expected substring: "E2E Payslip 1798643784567"
Timeout: 12000ms
Error: element(s) not found

Call log:
  - Expect "toContainText" getByTestId('case-document-title').first() with timeout 12000ms
  - waiting for getByTestId('case-document-title').first()

```

```yaml
- navigation:
  - checkbox
  - link "ראשי":
    - /url: /
  - list:
    - listitem:
      - link "אזור היועץ":
        - /url: "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')"
    - listitem:
      - link "ניהול החנות":
        - /url: /admin/products
    - listitem:
      - link "אזור הלקוח":
        - /url: /client
    - listitem:
      - button "כלי משכנתא"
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
      - button "E2E Buyer"
- main:
  - heading "אזור יועצים" [level=1]
  - paragraph: העמוד הזה זמין ליועצים ולמנהלים בלבד
  - paragraph: מחובר בתור e2e-2e24e57d-0b5e-46d2-96e9-cbf990d72ac8@example.test
  - button "התנתקות"
  - heading "סביבת עבודה ליועצים" [level=2]
  - paragraph: תיקי לקוחות משותפים, שלבי טיפול, פעולות המשך ועבודה משותפת עם יועצים אחרים.
  - paragraph: e2e-2e24e57d-0b5e-46d2-96e9-cbf990d72ac8@example.test
  - heading "קישורים מהירים" [level=3]
  - paragraph: פורטלי הבנקים, בנק ישראל ומשרדי הממשלה. הקישורים נפתחים באתר הרשמי.
  - list:
    - listitem:
      - link "בנק ישראל ~ מידע על משכנתאות":
        - /url: https://www.boi.org.il/information/interestrates/mortgage/
    - listitem:
      - link "בנק ישראל ~ מחשבון ריבית אפקטיבית":
        - /url: https://www.boi.org.il/en/information-and-service-to-the-public/tools-and-calculators/nominal-effective-interest-rate-calculator/
    - listitem:
      - link "gov.il ~ משכנתא למשפחות":
        - /url: https://www.gov.il/he/pages/old_and_new_family_mortgage
    - listitem:
      - link "gov.il ~ סיוע במשכנתא":
        - /url: https://www.gov.il/he/Departments/General/mortgage_help_individuals
    - listitem:
      - link "לאומי למשכנתאות":
        - /url: https://mortgage.leumi.co.il/
    - listitem:
      - link "בנק הפועלים ~ משכנתאות":
        - /url: https://www.bankhapoalim.co.il/mortgage
    - listitem:
      - link "בנק דיסקונט ~ משכנתאות":
        - /url: https://mortgage.discountbank.co.il/
  - heading "המשימות שלי" [level=2]
  - paragraph: העבודה הפתוחה שלכם בתיקים שיש לכם גישה אליהם. הספירות מגיעות מרשומות המשימות.
  - term: פתוחות
  - definition: "0"
  - term: באיחור
  - definition: "0"
  - term: מתקרבות
  - definition: "0"
  - term: הושלמו ב-30 הימים האחרונים
  - definition: "0"
  - group "המשימות שלי":
    - button "הכל" [pressed]
    - button "באיחור"
    - button "בתוך 7 ימים"
    - button "פתוחות"
    - button "הושלמו"
  - paragraph: אין משימות לפי הסינון הזה.
  - list
  - paragraph: 0 משימות
  - button "הקודם" [disabled]
  - text: עמוד 1 מתוך 1
  - button "הבא" [disabled]
  - heading "דוח עומס" [level=2]
  - paragraph: ספירות בלבד, מתוך רשומות המשימות. שמות לקוחות או שמות משימות לא מופיעים כאן.
  - paragraph: אתם רואים את כל חשבונות היועצים.
  - table:
    - rowgroup:
      - row "יועץ פתוחות באיחור מתקרבות הושלמו (30 ימים)":
        - columnheader "יועץ"
        - columnheader "פתוחות"
        - columnheader "באיחור"
        - columnheader "מתקרבות"
        - columnheader "הושלמו (30 ימים)"
    - rowgroup:
      - row "E2E Buyer((אתם)) 0 0 0 0":
        - cell "E2E Buyer((אתם))"
        - cell "0"
        - cell "0"
        - cell "0"
        - cell "0"
      - row "E2E Buyer 0 0 0 0":
        - cell "E2E Buyer"
        - cell "0"
        - cell "0"
        - cell "0"
        - cell "0"
      - row "E2E Buyer 0 0 0 0":
        - cell "E2E Buyer"
        - cell "0"
        - cell "0"
        - cell "0"
        - cell "0"
      - row "E2E Buyer 0 0 0 0":
        - cell "E2E Buyer"
        - cell "0"
        - cell "0"
        - cell "0"
        - cell "0"
  - heading "תבניות תהליך עבודה" [level=3]
  - paragraph: רשימות משימות לשימוש חוזר לפי יועץ. החלה של תבנית על תיק יוצרת משימות עצמאיות שמועד היעד שלהן הוא מספר ימים אחרי יום ההחלה.
  - button "תבנית חדשה"
  - paragraph: עדיין אין לכם תבניות.
  - list
  - heading "דוחות עסקיים" [level=2]
  - paragraph: מדדים מתוך התיקים, המשימות והסקרים שבטווח ההרשאה שלכם. המספרים מחושבים מהנתונים השמורים בלבד.
  - link "ייצוא CSV":
    - /url: /api/advisor-reports/export
  - paragraph: "טווח: כל התיקים הפעילים במערכת ~ חושב ב-30 בדצמ׳ 2026, 15:16"
  - paragraph: כל מספר בדוח וקובץ ה-CSV מגיעים מאותו חישוב ומאותו טווח הרשאה.
  - heading "תיקים לפי שלב" [level=3]
  - paragraph: "סה״כ תיקים: 4"
  - table:
    - rowgroup:
      - row "שלב מספר תיקים":
        - columnheader "שלב"
        - columnheader "מספר תיקים"
    - rowgroup:
      - row "חדש 4":
        - cell "חדש"
        - cell "4"
  - heading "משימות" [level=3]
  - term: משימות פתוחות
  - definition: "0"
  - term: משימות באיחור
  - definition: "0"
  - heading "משך הטיפול" [level=3]
  - term: תיקים שאושרו
  - definition: "4"
  - term: זמן ממוצע עד אישור התיק
  - definition: 0 ימים
  - paragraph: משך שלב מחושב רק ממעברים שהושלמו בין שלבים עוקבים, לפי היסטוריית התיק.
  - paragraph: אין עדיין מעברי שלב להצגה.
  - heading "תוצאות סקרים" [level=3]
  - paragraph: מדגם קטן אינו מייצג. תוצאות עם פחות מחמש תשובות מסומנות ולא מוצגות כמייצגות.
  - term: סקרים
  - definition: "0"
  - term: סקרים שנענו
  - definition: "0"
  - term: שיעור מענה
  - definition: לא זמין
  - text: מדגם קטן
  - term: סה״כ תשובות
  - definition: "0"
  - term: דירוג ממוצע
  - definition: לא זמין
  - text: מדגם קטן
  - term: תשובות בחירה וטקסט
  - definition: 0 בחירות, 0 תגובות טקסט
  - heading "שלבי הטיפול" [level=2]
  - paragraph: אפשר לשנות שמות, להוסיף, לסדר מחדש או להסיר שלבים. שלב שיש בו תיק פעיל לא ניתן להסיר.
  - button "עריכת שלבים"
  - heading "ספריית מסמכים רשמית" [level=3]
  - paragraph: קישורים רשמיים שמתחזק צוות האתר. הקישורים פותחים את אתר המפרסם; קבצים לא מתארחים כאן.
  - paragraph: עדיין אין קישורים רשמיים.
  - list
  - button "הוספת קישור"
  - heading "ניהול ספקים והפניות" [level=2]
  - paragraph: ספר הספקים מנוהל על ידי מנהל מערכת. ההפניות נשמרות לפי בעל החשבון והסכמה מפורשת.
  - button "הוספת ספק"
  - heading "ספקים בספר" [level=3]
  - paragraph: עדיין לא הוזנו ספקים.
  - heading "בקשות הפניה" [level=3]
  - paragraph: רק פרטי הקשר שהלקוח בחר למסור מוצגים כאן. בקשה שבוטלה אינה מציגה פרטי קשר.
  - paragraph: אין בקשות הפניה.
  - heading "יצירת תיק ללקוח" [level=2]
  - paragraph: מנהל מערכת יכול ליצור תיק פעיל עבור לקוח ולשייך אותו ליועץ.
  - text: דוא״ל הלקוח
  - textbox "דוא״ל הלקוח":
    - /placeholder: advisor@example.com
  - button "טעינת התמהילים של הלקוח" [disabled]
  - heading "תיקים" [level=3]
  - text: חיפוש תיקים
  - searchbox "חיפוש תיקים"
  - button "חיפוש"
  - text: סינון לפי שלב
  - combobox "סינון לפי שלב":
    - option "כל השלבים" [selected]
    - option "חדש"
    - option "איסוף מסמכים"
    - option "השוואת הצעות"
    - option "הוגש לבנק"
    - option "אושר"
    - option "נסגר"
  - list:
    - listitem:
      - button "לקוח פעיל E2E Letter Rebuild Plan חדש ~ E2E next action" [pressed]
    - listitem:
      - button "לקוח פעיל E2E Letter Plan חדש ~ E2E next action"
    - listitem:
      - button "לקוח פעיל E2E Correction Plan חדש ~ E2E next action"
    - listitem:
      - button "לקוח פעיל E2E Docs Plan חדש ~ E2E next action"
  - paragraph: 4 תיקים
  - button "הקודם" [disabled]
  - text: עמוד 1 מתוך 1
  - button "הבא" [disabled]
  - paragraph: פרטי התיק
  - heading "לקוח" [level=2]
  - paragraph: E2E Letter Rebuild Plan
  - text: פעיל צפייה כמנהל מערכת
  - heading "נתוני העסקה" [level=3]
  - alert: התמהיל השמור של הלקוח לא נמצא עוד.
  - heading "ניהול התיק" [level=3]
  - text: שלב
  - combobox "שלב":
    - option "חדש" [selected]
    - option "איסוף מסמכים"
    - option "השוואת הצעות"
    - option "הוגש לבנק"
    - option "אושר"
    - option "נסגר"
  - text: פעולה הבאה
  - textbox "פעולה הבאה":
    - /placeholder: מה הפעולה הבאה בתיק?
    - text: E2E next action
  - button "שמירת השינויים" [disabled]
  - heading "שיוך ליועץ אחר" [level=4]
  - paragraph: העברת התיק ליועץ אחר מסירה את הגישה מהיועץ הקודם.
  - text: דוא״ל של היועץ החדש
  - textbox "דוא״ל של היועץ החדש":
    - /placeholder: advisor@example.com
  - button "העברת התיק" [disabled]
  - heading "שותפים בתיק" [level=3]
  - paragraph: שיתוף מפורש נותן ליועץ אחר גישה לקריאה ולהוספת הערות בתיק הזה בלבד. אפשר להסיר שיתוף בכל רגע.
  - paragraph: אין עדיין שותפים בתיק.
  - text: שיתוף עם יועץ
  - textbox "שיתוף עם יועץ":
    - /placeholder: דוא״ל של יועץ
  - button "הוספת שותף" [disabled]
  - heading "היסטוריית התיק" [level=3]
  - list:
    - listitem:
      - text: התיק נוצרמנהל מערכת ~
      - time: 30 בדצמ׳ 2026, 15:16
  - heading "משימות התיק" [level=3]
  - paragraph: המשימות שייכות לתיק הזה בלבד. היועץ המשויך והמנהלים יכולים להוסיף ולשנות אותן; משתפי הפעולה יכולים לצפות בהן.
  - paragraph: עדיין אין משימות בתיק הזה.
  - list
  - button "הוספת משימה"
  - heading "החלת תבנית" [level=4]
  - paragraph: כדי להחיל תבנית, קודם צריך ליצור אחת.
  - heading "מסמכי התיק" [level=3]
  - paragraph: בקשות למסמכים בתיק הזה. רק הלקוח, היועץ המשויך, מנהלים ומשתפי פעולה עם גישה לתיק יכולים לפתוח קבצים.
  - paragraph: עדיין אין בקשות למסמכים.
  - list
  - paragraph: קבצים
  - paragraph: עדיין לא הועלו קבצים.
  - text: העלאת קובץ
  - button "העלאת קובץ PDF, PNG, JPEG או WebP, עד 10MB"
  - text: PDF, PNG, JPEG או WebP, עד 10MB
  - button "בקשת מסמך"
  - heading "מכתבים לבנק" [level=3]
  - paragraph: טיוטות מכתבים לבנק עבור התיק הזה. יוצרים טיוטה מהנתונים הידועים בתיק, עורכים, בודקים ומאשרים לפני ייצוא. ערכים חסרים מסומנים ולא מנוחשים.
  - paragraph: אין עדיין מכתבים לבנק.
  - text: שפת המכתב
  - combobox "שפת המכתב":
    - option "עברית" [selected]
    - option "אנגלית"
  - button "יצירת טיוטה"
  - heading "יומן הגשות (דיווח יועץ)" [level=4]
  - paragraph: "רושמים איך ומתי שלחתם את החבילה לבנק. זוהי הערה שלכם: היא אינה אישור מהבנק, והממשק לא מציג שהבנק קיבל או אישר."
  - paragraph: לא נרשמו הגשות.
  - text: ערוץ
  - combobox "ערוץ":
    - option "אתר הבנק" [selected]
    - option "דוא\"ל"
    - option "סניף"
    - option "אחר"
  - text: תאריך השליחה
  - textbox "תאריך השליחה": 2026-12-30
  - text: מכתב מאושר מקושר (אופציונלי)
  - combobox "מכתב מאושר מקושר (אופציונלי)":
    - option "לא נבחר מכתב" [selected]
  - text: אסמכתא (אופציונלי)
  - textbox "אסמכתא (אופציונלי)":
    - /placeholder: מספר בקשה או אישור
  - text: הערה (אופציונלית)
  - textbox "הערה (אופציונלית)":
    - /placeholder: מה נשלח ולמי...
  - button "רישום הגשה"
  - heading "סקרי משוב לתיק" [level=3]
  - paragraph: סקרים קצרים ללקוח בשלב נבחר בתיק. אפשר להגדיר עד עשר שאלות, לבחור כמה זמן נשמרות התשובות ולצפות בתוצאות מצטברות.
  - button "סקר חדש"
  - paragraph: עדיין לא נשלח סקר לתיק הזה.
  - list
  - heading "הערות התיק" [level=3]
  - paragraph: הערות מתוארכות שמשותפות בין הלקוח והיועצים בתיק.
  - text: הוספת הערה
  - textbox "הוספת הערה":
    - /placeholder: כתבו הערה על התיק...
  - button "הוספת הערה" [disabled]
  - alert: לא ניתן לטעון את ההערות.
  - list
- alert
```

# Test source

```ts
  30  | 
  31  | interface TestAccount {
  32  |   context: BrowserContext
  33  |   page: Page
  34  |   account: SignedInAccount
  35  | }
  36  | 
  37  | async function openSignedIn(
  38  |   browser: Browser,
  39  |   baseURL: string,
  40  |   role: SeededRole,
  41  | ): Promise<TestAccount> {
  42  |   const context = await browser.newContext({ baseURL })
  43  |   const created = await createSignedInAccount(context, baseURL, role)
  44  |   if (!created.ok) {
  45  |     await context.close()
  46  |     test.skip(true, `signed-in fixture skipped: ${created.reason}`)
  47  |     throw new Error(created.reason)
  48  |   }
  49  |   const page = await context.newPage()
  50  |   await installExternalMocks(page, { boiKeyRate: 4.5 })
  51  |   return { context, page, account: created.account }
  52  | }
  53  | 
  54  | async function closeSignedIn(entry: TestAccount): Promise<void> {
  55  |   await entry.account.cleanup()
  56  |   await entry.context.close()
  57  | }
  58  | 
  59  | // A valid 1x1 transparent PNG. The server sniffs magic bytes, not the name.
  60  | const PNG_1X1 = Buffer.from(
  61  |   'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  62  |   'base64',
  63  | )
  64  | 
  65  | // A task or document owner cannot be the case client, so these cases link a
  66  | // separate synthetic client id to the signed-in admin advisor.
  67  | const SYNTHETIC_CLIENT_ID = '000000000000000000000001'
  68  | 
  69  | test.describe('signed-in case document writes', () => {
  70  |   test.describe.configure({ timeout: 180_000 })
  71  |   test.use({ sessionRole: 'admin' })
  72  | 
  73  |   test.beforeEach(() => {
  74  |     requireSeedDatabase()
  75  |   })
  76  | 
  77  |   test('an advisor requests, uploads, downloads and verifies a case document', async ({
  78  |     mockedPage,
  79  |     signedIn,
  80  |   }) => {
  81  |     expect(signedIn.role).toBe('admin')
  82  |     const mix = await signedIn.seedMix({ label: 'E2E Docs Plan' })
  83  |     await signedIn.seedCase({
  84  |       mixId: mix.id,
  85  |       assignedAdvisorId: signedIn.id,
  86  |       clientUserId: SYNTHETIC_CLIENT_ID,
  87  |     })
  88  |     const areas = new GatedAreasPage(mockedPage)
  89  |     await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
  90  |     await mockedPage.setViewportSize({ width: 1440, height: 900 })
  91  |     await areas.goto('/en/advisor')
  92  |     await areas.openFirstCase()
  93  | 
  94  |     await expect(areas.crmCaseDocuments).toBeVisible()
  95  |     await expect(areas.documentEmpty).toBeVisible()
  96  | 
  97  |     // The general upload input is usable before any general file exists.
  98  |     await expect(areas.documentGeneralUpload).toBeVisible()
  99  |     await areas.uploadGeneralDocumentFile('general-e2e.png', 'image/png', PNG_1X1)
  100 |     await expect(areas.documentFilenameContaining('general-e2e.png')).toBeVisible()
  101 | 
  102 |     const title = `E2E Payslip ${Date.now()}`
  103 |     await areas.requestDocument(title)
  104 |     await expect(areas.documentItems).toHaveCount(1)
  105 |     await expect(areas.documentTitles.first()).toContainText(title)
  106 |     await expect(areas.documentStatuses.first()).toContainText('Requested')
  107 | 
  108 |     await areas.uploadDocumentFile('payslip-e2e.png', 'image/png', PNG_1X1)
  109 |     await expect(areas.documentFilenames.first()).toContainText('payslip-e2e.png')
  110 |     await expect(areas.documentStatuses.first()).toContainText('Received')
  111 | 
  112 |     const download = await areas.downloadFirstDocument()
  113 |     expect(download.suggestedFilename()).toBe('payslip-e2e.png')
  114 |     const downloadPath = await download.path()
  115 |     if (!downloadPath) throw new Error('document download has no local path')
  116 |     const downloaded = await readFile(downloadPath)
  117 |     expect(downloaded.equals(PNG_1X1)).toBe(true)
  118 | 
  119 |     await areas.verifyFirstDocument()
  120 |     await expect(areas.documentStatuses.first()).toContainText('Verified')
  121 |     await expect(areas.documentNotice).toBeVisible()
  122 |     await expect(areas.documentUploadInput).toHaveCount(0)
  123 | 
  124 |     // The same verified document renders on the narrow RTL dark layout.
  125 |     await seedSiteState(mockedPage, { language: 'hebrew', theme: 'dark' })
  126 |     await mockedPage.setViewportSize({ width: 360, height: 900 })
  127 |     await areas.goto('/advisor')
  128 |     await areas.openFirstCase()
  129 |     await expect(areas.crmCaseDocuments).toBeVisible()
> 130 |     await expect(areas.documentTitles.first()).toContainText(title)
      |                                                ^ Error: expect(locator).toContainText(expected) failed
  131 |     await expect(areas.documentFilenameContaining('payslip-e2e.png')).toBeVisible()
  132 |     await expect(areas.documentFilenameContaining('general-e2e.png')).toBeVisible()
  133 |     await expectNoHorizontalOverflow(mockedPage)
  134 |   })
  135 | })
  136 | 
  137 | test.describe('signed-in case document management', () => {
  138 |   test.describe.configure({ timeout: 180_000 })
  139 |   test.use({ sessionRole: 'admin' })
  140 | 
  141 |   test.beforeEach(() => {
  142 |     requireSeedDatabase()
  143 |   })
  144 | 
  145 |   test('an advisor requests a correction, deletes a document and manages the library', async ({
  146 |     mockedPage,
  147 |     signedIn,
  148 |   }) => {
  149 |     expect(signedIn.role).toBe('admin')
  150 |     const mix = await signedIn.seedMix({ label: 'E2E Correction Plan' })
  151 |     await signedIn.seedCase({
  152 |       mixId: mix.id,
  153 |       assignedAdvisorId: signedIn.id,
  154 |       clientUserId: SYNTHETIC_CLIENT_ID,
  155 |     })
  156 |     const areas = new GatedAreasPage(mockedPage)
  157 |     await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
  158 |     await mockedPage.setViewportSize({ width: 1440, height: 900 })
  159 |     await areas.goto('/en/advisor')
  160 |     await areas.openFirstCase()
  161 | 
  162 |     const title = `E2E Correction ${Date.now()}`
  163 |     await areas.requestDocument(title)
  164 |     await expect(areas.documentItems).toHaveCount(1)
  165 | 
  166 |     await areas.uploadDocumentFile('draft-e2e.png', 'image/png', PNG_1X1)
  167 |     await expect(areas.documentStatuses.first()).toContainText('Received')
  168 |     await expect(areas.documentFilenames.first()).toContainText('draft-e2e.png')
  169 | 
  170 |     await areas.deleteFirstDocumentFile()
  171 |     await expect(areas.documentFilenames).toHaveCount(0)
  172 |     await expect(areas.documentNotice).toContainText('File deleted.')
  173 | 
  174 |     await areas.requestCorrectionForFirstDocument('Please upload a clearer copy')
  175 |     await expect(areas.documentStatuses.first()).toContainText('Needs correction')
  176 |     await expect(areas.documentItems.first()).toContainText('Please upload a clearer copy')
  177 |     await expect(areas.documentUploadInput).toBeVisible()
  178 |     await expectNoHorizontalOverflow(mockedPage)
  179 | 
  180 |     await areas.deleteFirstDocumentItem()
  181 |     await expect(areas.documentItems).toHaveCount(0)
  182 |     await expect(areas.documentEmpty).toBeVisible()
  183 | 
  184 |     const stamp = Date.now()
  185 |     const libTitle = `E2E Link ${stamp}`
  186 |     const libTitleEdited = `E2E Updated Link ${stamp}`
  187 |     await areas.addDocumentLibraryItem({
  188 |       title: libTitle,
  189 |       publisher: 'E2E Publisher',
  190 |       url: 'https://example.test/e2e-library',
  191 |       version: 'v1',
  192 |     })
  193 |     await expect(areas.documentLibraryItemContaining(libTitle)).toContainText('E2E Publisher')
  194 |     await expect(areas.documentLibraryItemContaining(libTitle)).toContainText('v1')
  195 |     await expect(areas.documentLibraryNotice).toContainText('Link saved.')
  196 | 
  197 |     await areas.editDocumentLibraryItem(libTitle, libTitleEdited, 'v2')
  198 |     await expect(areas.documentLibraryItemContaining(libTitleEdited)).toContainText('v2')
  199 |     await expect(areas.documentLibraryItemContaining(libTitle)).toHaveCount(0)
  200 |     await expect(areas.documentLibraryNotice).toContainText('Link saved.')
  201 | 
  202 |     await areas.deleteDocumentLibraryItem(libTitleEdited)
  203 |     await expect(areas.documentLibraryItemContaining(libTitleEdited)).toHaveCount(0)
  204 |     await expect(areas.documentLibraryNotice).toContainText('Link deleted.')
  205 | 
  206 |     await seedSiteState(mockedPage, { language: 'hebrew', theme: 'dark' })
  207 |     await mockedPage.setViewportSize({ width: 360, height: 900 })
  208 |     await areas.goto('/advisor')
  209 |     await expect(areas.documentLibrary).toBeVisible()
  210 |     await expectNoHorizontalOverflow(mockedPage)
  211 |   })
  212 | })
  213 | 
  214 | test.describe('signed-in bank letter writes', () => {
  215 |   test.describe.configure({ timeout: 180_000 })
  216 |   test.use({ sessionRole: 'admin' })
  217 | 
  218 |   test.beforeEach(() => {
  219 |     requireSeedDatabase()
  220 |   })
  221 | 
  222 |   test('an advisor drafts, approves, downloads and logs a bank letter submission', async ({
  223 |     mockedPage,
  224 |     signedIn,
  225 |   }) => {
  226 |     expect(signedIn.role).toBe('admin')
  227 |     const mix = await signedIn.seedMix({ label: 'E2E Letter Plan' })
  228 |     await signedIn.seedCase({
  229 |       mixId: mix.id,
  230 |       assignedAdvisorId: signedIn.id,
```
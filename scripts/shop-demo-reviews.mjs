/**
 * Deterministic demo reviews for the dev shop.
 *
 * This is sample data for local development only: it is never imported by the
 * app at runtime, only by `scripts/seed-dev.mjs`. It is pure so the shape can be
 * unit-tested without a database (see tests/unit/shopDemoReviews.test.ts):
 *
 * - the same products, users and `now` always produce the same reviews, so
 *   rerunning the seed does not shuffle dates or ratings;
 * - every product gets 2-3 reviews (as many distinct buyers as exist), so the
 *   catalogue always has stars to show;
 * - ratings are weighted towards 4-5 but include the occasional 2-3, and every
 *   product keeps at least one 4+ review;
 * - reviewers rotate across products instead of the same three names appearing
 *   on every design.
 *
 * Dates are spread over the previous ~5 months so the review list does not look
 * like one bulk import.
 */

/** @typedef {{ slug: string }} DemoProduct */
/** @typedef {{ id: string, name: string, image?: string | null }} DemoUser */
/**
 * @typedef {object} PlannedReview
 * @property {string} productId
 * @property {string} userId
 * @property {string} userName
 * @property {string | null} userImage
 * @property {number} rating
 * @property {string} title
 * @property {string} body
 * @property {Date} createdAt
 */

const DAY_MS = 24 * 60 * 60 * 1000

/** Stable 32-bit hash so a product/reviewer pair always picks the same text. */
function hashString(value) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Weighted star values: mostly five and four, some three, rare two. */
const RATING_POOL = [5, 5, 5, 5, 5, 4, 4, 4, 4, 3, 3, 2]

/** Review copy per star value. Hebrew, because the demo shop is Israeli. */
const REVIEW_COPY = {
  5: [
    { title: 'איכות מעולה', body: 'ההדפס חד והבד נעים. הגיע ארוז יפה ובזמן.' },
    { title: 'בדיוק כמו בתמונה', body: 'הצבע וההדפס תואמים לתמונות, גם אחרי כמה כיבוסים.' },
    { title: 'קיבלתי מלא מחמאות', body: 'כולם שואלים מאיפה החולצה. שווה כל שקל.' },
    { title: 'מידה מדויקת', body: 'לפי טבלת המידות זה התיישב בול. ממליץ להזמין.' },
    { title: 'קניתי שניים', body: 'שניהם מושלמים, המשלוח היה מהיר מהצפוי.' },
    { title: 'נראה טוב יותר במציאות', body: 'ההדפס איכותי ולא מתקלף. אקנה עוד.' },
    { title: 'סטייל ונוחות', body: 'בדיוק מה שחיפשתי, גם ללבוש יומיומי.' },
  ],
  4: [
    { title: 'מגניב', body: 'עיצוב מצחיק, המידה קצת גדולה אז קחו בחשבון.' },
    { title: 'שווה את הכסף', body: 'בד נעים, אחרי כמה כיבוסים עדיין נראה טוב.' },
    { title: 'כמעט מושלם', body: 'ההדפס היה יכול להיות טיפה גדול יותר, חוץ מזה מעולה.' },
    { title: 'משלוח איטי, מוצר מצוין', body: 'לקח שבוע להגיע, אבל החולצה שווה את ההמתנה.' },
    { title: 'אוהב את העיצוב', body: 'הצווארון קצת הדוק בהתחלה ואז מתרחב.' },
    { title: 'איכות טובה', body: 'פשוט ציפיתי לגוון טיפה אחר, עדיין מרוצה.' },
  ],
  3: [
    { title: 'סבבה', body: 'ההדפס טוב אבל המשלוח לקח יותר מהצפוי.' },
    { title: 'בסדר', body: 'לא יותר. הבד דק ממה שחשבתי.' },
    { title: 'עיצוב מגניב', body: 'המידה לא התאימה לי, אבל האיכות סבירה.' },
    { title: 'מוצר נחמד', body: 'האריזה הגיעה קצת פגומה, החולצה עצמה בסדר.' },
  ],
  2: [
    { title: 'ההדפס קטן מדי', body: 'פחות בולט ממה שהוא נראה בתמונות.' },
    { title: 'איחור במידה', body: 'הגיע באיחור ובמידה לא נכונה.' },
  ],
  1: [{ title: 'לא מה שציפיתי', body: 'ההדפס נראה שונה מהתמונה.' }],
}

/**
 * Plans the full set of demo reviews.
 *
 * @param {readonly DemoProduct[]} products
 * @param {readonly DemoUser[]} users
 * @param {Date} [now]
 * @returns {PlannedReview[]}
 */
export function planShopDemoReviews(products, users, now = new Date()) {
  if (products.length === 0 || users.length === 0) return []

  /** @type {PlannedReview[]} */
  const planned = []

  products.forEach((product, productIndex) => {
    // Two or three buyers per design, so ratings differ and one product's
    // reviews do not look copied from the next.
    const perProduct =
      users.length === 1 ? 1 : Math.min(users.length, 2 + (productIndex % 2))
    const start = (productIndex * 2) % users.length

    /** @type {{ user: DemoUser, rating: number, copy: { title: string, body: string } }[]} */
    const rows = []
    for (let slot = 0; slot < perProduct; slot += 1) {
      const user = users[(start + slot) % users.length]
      const seed = hashString(`${product.slug}:${user.id}`)
      const rating = RATING_POOL[seed % RATING_POOL.length]
      const copies = REVIEW_COPY[rating]
      const copy = copies[Math.floor(seed / RATING_POOL.length) % copies.length]
      rows.push({ user, rating, copy })
    }

    // Always keep at least one strong review, so no product reads as a dud.
    // The forced upgrade also swaps in copy that matches the new star value.
    if (rows.every((row) => row.rating < 4)) {
      const strong = REVIEW_COPY[5]
      rows[0].rating = 5
      rows[0].copy = strong[hashString(`${product.slug}:promoted`) % strong.length]
    }

    rows.forEach((row, slot) => {
      // Spread posts across ~150 days, newest per product first.
      const daysAgo = 5 + ((productIndex * 11 + slot * 23) % 150)
      const createdAt = new Date(now.getTime() - daysAgo * DAY_MS - slot * 3 * 60 * 60 * 1000)
      planned.push({
        productId: product.slug,
        userId: row.user.id,
        userName: row.user.name,
        userImage: row.user.image ?? null,
        rating: row.rating,
        title: row.copy.title,
        body: row.copy.body,
        createdAt,
      })
    })
  })

  return planned
}

/**
 * Four extra reviews for the "Fuck Your Portfolio" design, so that product has
 * enough reviews to fill its grid and pagination in the dev shop.
 *
 * @param {readonly DemoUser[]} users four distinct reviewers
 * @param {Date} [now]
 * @returns {PlannedReview[]}
 */
export function planShopPortfolioExtraReviews(users, now = new Date()) {
  const productId = 'fuck-your-portfolio'
  if (users.length < 4) return []
  const ratings = [5, 4, 5, 4]
  const daysAgo = [4, 11, 19, 33]
  return users.slice(0, 4).map((user, slot) => {
    const rating = ratings[slot]
    const copies = REVIEW_COPY[rating]
    const copy =
      copies[(hashString(`${productId}:extra:${user.id}`) + slot) % copies.length]
    const createdAt = new Date(
      now.getTime() - daysAgo[slot] * DAY_MS - slot * 2 * 60 * 60 * 1000,
    )
    return {
      productId,
      userId: user.id,
      userName: user.name,
      userImage: user.image ?? null,
      rating,
      title: copy.title,
      body: copy.body,
      createdAt,
    }
  })
}

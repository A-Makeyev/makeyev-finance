/**
 * Seeds sample users into the DEV database (the one named in MONGODB_URI).
 *
 * The documents are written in the exact shape the Better Auth MongoDB
 * adapter produces natively (verified against @better-auth/mongo-adapter):
 *   - user:    _id ObjectId, name, email, emailVerified, createdAt, updatedAt, role
 *   - account: _id ObjectId, userId -> user's ObjectId, accountId -> user id
 *              string, providerId 'credential', password -> scrypt hash
 * Password hashing uses better-auth/crypto's own hashPassword, the same
 * primitive the app's sign-in path verifies against - nothing hand-rolled
 * (see AGENTS.md security rules).
 *
 * The same run also fills the shop: the code catalogue (when `shop_products` is
 * empty), a random sale on part of it, and 2-3 published reviews per design
 * written by the existing accounts, so the storefront has star ratings and
 * comments to show. Products and reviews are idempotent, so reruns are safe.
 * The catalogue import uses Node's TypeScript stripping, so this script needs
 * Node 22.6+ (run it through `npm run seed`, which passes the flag).
 *
 * Usage:
 *   npm run seed
 *   SEED_PASSWORD='...' npm run seed   # override the sample password
 *
 * Existing emails are left untouched (the script is idempotent); use --force
 * to also reset their password to the sample value.
 *
 * Safety: refuses to run unless the URI names a dev-looking database, so the
 * production database (set later in the Render dashboard) can never be
 * seeded by accident.
 */
import { MongoClient, ObjectId } from 'mongodb'
import { hashPassword, verifyPassword } from 'better-auth/crypto'
import { planShopDemoReviews, planShopPortfolioExtraReviews } from './shop-demo-reviews.mjs'
import { planShopDemoSales } from './shop-demo-sales.mjs'

// npm does not load .env; Node does it natively (existing env vars still win,
// so `SEED_PASSWORD=... npm run seed` keeps overriding).
try {
  process.loadEnvFile('.env')
} catch {
  // No .env file: fine if the vars come from the environment instead.
}

const SAMPLE_PASSWORD_DEFAULT = 'Dev!Passw0rd!'

// The admin account uses the short dev-only password the owner asked for.
// Sign-in does not enforce minPasswordLength (only sign-up does), and this
// script refuses any database that does not look like dev/test/local/e2e.
const ADMIN_PASSWORD = 'admin'

const SAMPLE_USERS = [
  { email: 'admin@makeyev.local', name: 'Anatoly (Admin)', role: 'admin', password: ADMIN_PASSWORD },
  { email: 'advisor@makeyev.local', name: 'Maya (Advisor)', role: 'advisor' },
  { email: 'client@makeyev.local', name: 'Noa (Client)', role: 'client' },
]

// Extra reviewer rows used only for the "Fuck Your Portfolio" demo reviews.
// They are excluded from the general demo-review rotation so adding them does
// not change the other designs' seeded reviews.
const EXTRA_REVIEW_USERS = [
  { email: 'dana.reviews@makeyev.local', name: 'Dana' },
  { email: 'yossi.reviews@makeyev.local', name: 'Yossi' },
  { email: 'tamar.reviews@makeyev.local', name: 'Tamar' },
  { email: 'eitan.reviews@makeyev.local', name: 'Eitan' },
]

const args = process.argv.slice(2)
const force = args.includes('--force')
const samplePassword = process.env.SEED_PASSWORD ?? SAMPLE_PASSWORD_DEFAULT

// This is a dev-only script, so it prefers the local override when one is
// configured (NODE_ENV=production still uses the deployed URI). A .env can
// therefore carry both without being edited when switching databases.
const deployedUri = process.env.MONGODB_URI?.trim()
const localUri = process.env.MONGODB_URI_LOCAL?.trim()
const uri =
  process.env.NODE_ENV === 'production'
    ? deployedUri || localUri
    : localUri || deployedUri
if (!uri) {
  console.error(
    '[DB] MONGODB_URI is not set. Add MONGODB_URI (or MONGODB_URI_LOCAL for local dev) to .env (server-only; see docs/SECURITY.md).',
  )
  process.exit(1)
}

// Parse just the database name; the URI itself is never printed.
let dbName
try {
  dbName = new URL(uri.replace('mongodb+srv://', 'https://')).pathname.replace(/^\//, '')
} catch {
  dbName = ''
}
if (!dbName) {
  console.error('[DB] MONGODB_URI must include a database name (e.g. .../dev).')
  process.exit(1)
}
if (!/dev|test|local|e2e/i.test(dbName)) {
  console.error(
    `[DB] Refusing to seed database "${dbName}": this script is for dev/sample data only.` +
      ' Name the database dev (or test/local/e2e) to use it.',
  )
  process.exit(1)
}

if (samplePassword === SAMPLE_PASSWORD_DEFAULT) {
  console.log('[seed] Using the sample dev password (override with SEED_PASSWORD=...).')
}
console.log(`[seed] Admin login: admin@makeyev.local / ${ADMIN_PASSWORD}`)

/**
 * Writes the code catalogue into `shop_products` when the collection is empty,
 * so `npm run seed` alone gives a working shop. Without this the storefront
 * seeds products on its first page load, which means reviews cannot be seeded
 * until someone has visited /shop at least once.
 *
 * The app's own `seedIfEmpty` skips a non-empty collection, so these rows are
 * never duplicated. Rows match its shape (description from i18n, the seeded
 * hero flag, catalogue position).
 */
async function seedShopCatalogue(db) {
  const collection = db.collection('shop_products')
  if ((await collection.estimatedDocumentCount()) > 0) return

  let catalogue
  try {
    catalogue = await Promise.all([
      import('../src/server/shop/seedDesigns.ts'),
      import('../src/i18n/he.ts'),
      import('../src/i18n/en.ts'),
    ])
  } catch (error) {
    console.error(
      '[seed] could not read the code catalogue; run `npm run seed` (it enables TypeScript stripping).',
      error instanceof Error ? error.message : error,
    )
    return
  }

  const [{ SHOP_SEED_DESIGNS: SHOP_DESIGNS }, { he }, { en }] = catalogue
  const now = new Date()
  const docs = SHOP_DESIGNS.map((design, position) => ({
    slug: design.slug,
    name: design.name,
    colour: design.colour,
    theme: design.theme,
    ...(design.badge ? { badge: design.badge } : {}),
    featured: design.featured === true,
    gallery: [...design.gallery],
    description: {
      he: he.translation.shop.designs[design.slug]?.description ?? '',
      en: en.translation.shop.designs[design.slug]?.description ?? '',
    },
    active: true,
    position,
    createdAt: now,
    updatedAt: now,
  }))
  await collection.insertMany(docs, { ordered: false })
  console.log(`[seed] shop catalogue: ${docs.length} product(s).`)
}

async function seedShopDemo(db) {
  const products = await db
    .collection('shop_products')
    .find({ active: true })
    .sort({ position: 1 })
    .toArray()

  if (products.length === 0) {
    console.log(
      '[seed] no active shop products; open /shop once to seed the catalogue, then rerun.',
    )
    return
  }

  // A random sale on roughly a quarter of the catalogue, 10-30% off.
  const fallbackBaseAgorot = Math.round((Number(process.env.SHOP_PRODUCT_PRICE_ILS) || 129) * 100)
  let discounted = 0
  for (const product of products) {
    if (typeof product.salePriceAgorot === 'number') continue
    if (Math.random() > 0.25) continue
    const base = typeof product.priceAgorot === 'number' ? product.priceAgorot : fallbackBaseAgorot
    const percent = [10, 15, 20, 25, 30][Math.floor(Math.random() * 5)]
    const sale = Math.round((base * (100 - percent)) / 100)
    if (sale <= 0 || sale >= base) continue
    await db.collection('shop_products').updateOne(
      { _id: product._id, salePriceAgorot: { $exists: false } },
      { $set: { salePriceAgorot: sale, saleEndsAt: null, updatedAt: new Date() } },
    )
    discounted++
  }

  // Reviews need real author rows, otherwise the storefront labels them as a
  // deleted account. Use every account that exists (the sample users plus any
  // real dev account), capped so a big user table does not flood the demo.
  const extraEmails = EXTRA_REVIEW_USERS.map((user) => user.email)
  const extraUsers = []
  for (const reviewer of EXTRA_REVIEW_USERS) {
    let existing = await db.collection('user').findOne({ email: reviewer.email })
    if (!existing) {
      const timestamp = new Date()
      const doc = {
        _id: new ObjectId(),
        name: reviewer.name,
        email: reviewer.email,
        emailVerified: true,
        createdAt: timestamp,
        updatedAt: timestamp,
        role: 'client',
      }
      await db.collection('user').insertOne(doc)
      existing = doc
    }
    extraUsers.push({
      id: existing._id.toString(),
      name: existing.name,
      image: null,
    })
  }
  const users = await db
    .collection('user')
    .find({ email: { $nin: extraEmails } }, { projection: { name: 1 } })
    .sort({ createdAt: 1 })
    .limit(6)
    .toArray()
  // The sample accounts carry their role in the display name for the admin UI
  // ("Anatoly (Admin)"). That suffix must not show up on a public review, so
  // the seeded author name is the person's name only.
  const publicName = (name) =>
    String(name ?? '').replace(/\s*\((?:admin|advisor|client)\)\s*$/i, '').trim() || 'Buyer'
  const planned = planShopDemoReviews(
    products.map((product) => ({ slug: product.slug })),
    users.map((user) => ({ id: user._id.toString(), name: publicName(user.name), image: null })),
  )
  if (products.some((product) => product.slug === 'fuck-your-portfolio')) {
    planned.push(...planShopPortfolioExtraReviews(extraUsers))
  }

  let reviews = 0
  if (planned.length > 0) {
    const collection = db.collection('shop_reviews')
    // The app enforces one review per buyer and product with the same index;
    // creating it here keeps a rerun from inserting a duplicate pair.
    await collection
      .createIndex({ productId: 1, userId: 1 }, { unique: true })
      .catch(() => undefined)
    const photosBySlug = new Map(
      products.map((product) => [
        product.slug,
        (product.gallery ?? []).filter((src) => typeof src === 'string' && src.length > 0),
      ]),
    )
    const photoAssigned = new Set()
    for (const review of planned) {
      // Give the first review of the first few designs a photo, so the
      // "with photos" filter has something to show. Anatoly and Maya reviews
      // also carry attached photos so their cards show the images.
      let photos = []
      const gallery = photosBySlug.get(review.productId) ?? []
      const photo = gallery[1] ?? gallery[0]
      const isNamedDemoUser = review.userName === 'Anatoly' || review.userName === 'Maya'
      const needsDemoPhoto = !photoAssigned.has(review.productId) && photoAssigned.size < 3
      if (photo && (isNamedDemoUser || needsDemoPhoto)) {
        photos =
          review.userName === 'Anatoly'
            ? [gallery[1] ?? gallery[0], gallery[0]].filter(
                (src, index, all) => Boolean(src) && all.indexOf(src) === index,
              )
            : [photo]
        if (needsDemoPhoto) photoAssigned.add(review.productId)
      }
      const result = await collection.updateOne(
        { productId: review.productId, userId: review.userId },
        {
          $setOnInsert: {
            productId: review.productId,
            userId: review.userId,
            orderReferenceId: `seed-${review.productId}-${review.userId}`,
            rating: review.rating,
            title: review.title,
            body: review.body,
            photos,
            status: 'published',
            userName: review.userName,
            userImage: review.userImage,
            createdAt: review.createdAt,
            updatedAt: review.createdAt,
            editedAt: null,
            hiddenAt: null,
            hiddenBy: null,
            hiddenReason: null,
            deletedAt: null,
          },
        },
        { upsert: true },
      )
      if (result.upsertedCount === 1) reviews += 1
      else if (photos.length > 0) {
        // Backfill rows seeded before review photos existed, including rows
        // with an empty photos array. Anatoly's review is topped up to 2.
        const missingPhotos =
          review.userName === 'Anatoly'
            ? {
                $or: [
                  { photos: { $exists: false } },
                  { photos: { $size: 0 } },
                  { photos: { $size: 1 } },
                ],
              }
            : { $or: [{ photos: { $exists: false } }, { photos: { $size: 0 } }] }
        await collection.updateOne(
          { productId: review.productId, userId: review.userId, ...missingPhotos },
          { $set: { photos } },
        )
      }
    }
  }

  // Paid orders and their counters, so the admin dashboard, the funnel and
  // the "sold nothing yet" panel have real rows to read instead of zeros.
  // Existing orders are kept; demo orders are added by their stable reference
  // and each UTC day is marked once, so reruns never double the counters.
  let seededOrders = 0
  const orders = db.collection('shop_orders')
  const counters = db.collection('shop_analytics_daily')
  const purchases = db.collection('shop_analytics_purchases')
  const marks = db.collection('seed_marks')
  const fallbackAgorot = Math.round((Number(process.env.SHOP_PRODUCT_PRICE_ILS) || 129) * 100)
  const sales = planShopDemoSales(
    products.map((product) => ({
      slug: product.slug,
      name: product.name,
      price:
        (typeof product.salePriceAgorot === 'number'
          ? product.salePriceAgorot
          : typeof product.priceAgorot === 'number'
            ? product.priceAgorot
            : fallbackAgorot) / 100,
    })),
    { shipping: Number(process.env.SHOP_SHIPPING_ILS ?? 19) },
  )
  const utcDay = (value) => new Date(value).toISOString().slice(0, 10)
  const salesDays = [
    ...new Set([
      ...sales.orders.map((order) => utcDay(order.createdAt)),
      ...sales.counters.map((row) => row.day),
      ...sales.purchases.map((row) => row.day),
    ]),
  ].sort()
  const existingCounters = await counters.find({}).toArray()
  const existingMarks = new Set((await marks.find({}).toArray()).map((row) => row._id))
  const existingSeedRefs = new Set(
    (
      await orders
        .find({ referenceId: /^SEED-/ }, { projection: { referenceId: 1 } })
        .toArray()
    ).map((row) => row.referenceId),
  )
  const existingCounterCounts = new Map(
    existingCounters.map((doc) => [
      `${doc.day}|${doc.event}|${doc.productId ?? ''}`,
      doc.count,
    ]),
  )
  const orderOps = []
  const counterOps = []
  const purchaseOps = []
  const newMarks = []
  for (const day of salesDays) {
    const markId = `shop-demo-sales:${day}`
    if (existingMarks.has(markId)) continue
    const plannedCounters = sales.counters.filter((row) => row.day === day)
    const dayOrders = sales.orders.filter((order) => utcDay(order.createdAt) === day)
    const refPrefix = `SEED-${day.replace(/-/g, '')}-`
    const hasDemoOrders = [...existingSeedRefs].some((ref) => ref.startsWith(refPrefix))
    const hasCounters =
      plannedCounters.length > 0 &&
      plannedCounters.every(
        (row) =>
          (existingCounterCounts.get(`${row.day}|${row.event}|${row.productId ?? ''}`) ?? 0) >=
          row.count,
      )
    if (hasDemoOrders || hasCounters) {
      newMarks.push({ _id: markId, seededAt: new Date() })
      continue
    }
    for (const order of dayOrders) {
      if (existingSeedRefs.has(order.referenceId)) continue
      orderOps.push({
        updateOne: {
          filter: { referenceId: order.referenceId },
          update: { $setOnInsert: order },
          upsert: true,
        },
      })
      existingSeedRefs.add(order.referenceId)
    }
    for (const row of plannedCounters) {
      const key = `${row.day}|${row.event}|${row.productId ?? ''}`
      const had = existingCounterCounts.has(key)
      if (!had) existingCounterCounts.set(key, row.count)
      counterOps.push({
        updateOne: {
          filter: { day: row.day, event: row.event, productId: row.productId },
          update: had
            ? { $inc: { count: row.count } }
            : { $inc: { count: row.count }, $setOnInsert: { createdAt: new Date() } },
          upsert: true,
        },
      })
    }
    for (const row of sales.purchases.filter((purchase) => purchase.day === day)) {
      purchaseOps.push({
        updateOne: {
          filter: { referenceId: row.referenceId },
          update: { $setOnInsert: { day: row.day, at: row.at } },
          upsert: true,
        },
      })
    }
    newMarks.push({ _id: markId, seededAt: new Date() })
  }
  if (orderOps.length > 0) {
    const result = await orders.bulkWrite(orderOps, { ordered: false })
    seededOrders += result.upsertedCount ?? 0
  }
  if (counterOps.length > 0) await counters.bulkWrite(counterOps, { ordered: false })
  if (purchaseOps.length > 0) await purchases.bulkWrite(purchaseOps, { ordered: false })
  if (newMarks.length > 0) {
    await marks.insertMany(newMarks, { ordered: false }).catch(() => undefined)
  }

  console.log(
    `[seed] shop demo: ${discounted} product sale(s), ${reviews} new review(s) (${planned.length} planned), ${seededOrders} demo order(s).`,
  )
}

/**
 * Adds saved delivery addresses to the sample accounts (admin included), so
 * the profile address book and checkout picker have data to test with. Only
 * seeds an account that has no addresses yet, so reruns never duplicate.
 */
async function seedShopAddresses(db) {
  const addresses = db.collection('shop_addresses')
  const users = db.collection('user')
  const now = new Date()
  const plan = [
    {
      email: 'admin@makeyev.local',
      items: [
        {
          label: 'משרד',
          isDefault: true,
          fullName: 'Anatoly Admin',
          phone: '03-5551234',
          street: 'דיזנגוף 50',
          apartment: 'קומה 3',
          city: 'תל אביב',
          postalCode: '6433222',
        },
      ],
    },
    {
      email: 'client@makeyev.local',
      items: [
        {
          label: 'בית',
          isDefault: true,
          fullName: 'Noa Client',
          phone: '052-5551234',
          street: 'הרצל 12',
          apartment: 'דירה 4',
          city: 'חיפה',
          postalCode: '3312121',
        },
        {
          label: 'עבודה',
          isDefault: false,
          fullName: 'Noa Client',
          phone: '052-5551234',
          street: 'רוטשילד 22',
          apartment: '',
          city: 'תל אביב',
          postalCode: '6688122',
        },
      ],
    },
    {
      email: 'advisor@makeyev.local',
      items: [
        {
          label: 'בית',
          isDefault: true,
          fullName: 'Maya Advisor',
          phone: '054-5551234',
          street: 'ז\'בוטינסקי 7',
          apartment: '',
          city: 'רמת גן',
          postalCode: '5252007',
        },
      ],
    },
  ]

  let inserted = 0
  for (const entry of plan) {
    const user = await users.findOne({ email: entry.email })
    if (!user) continue
    const userId = user._id.toString()
    if ((await addresses.countDocuments({ userId })) > 0) continue
    for (const item of entry.items) {
      await addresses.insertOne({
        userId,
        label: item.label,
        fullName: item.fullName,
        phone: item.phone,
        street: item.street,
        apartment: item.apartment,
        city: item.city,
        postalCode: item.postalCode,
        countryCode: 'IL',
        isDefault: item.isDefault,
        createdAt: now,
        updatedAt: now,
      })
      inserted++
    }
  }
  console.log(`[seed] saved addresses: ${inserted} new address(es).`)
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Fills the rest of the shop's collections so every surface has data to test:
 * shared per-size stock, discount codes, wishlists, price-drop subscribers,
 * stock notifications and article comments. Every write is idempotent.
 */
async function seedShopExtras(db) {
  const now = new Date()
  const users = db.collection('user')
  const products = await db.collection('shop_products').find({}).sort({ order: 1, slug: 1 }).toArray()
  const productSlugs = products.map((product) => product.slug)
  const userByEmail = new Map(
    (await users.find({ email: { $in: SAMPLE_USERS.map((sample) => sample.email) } }).toArray()).map(
      (user) => [user.email, user],
    ),
  )
  const admin = userByEmail.get('admin@makeyev.local')
  const client = userByEmail.get('client@makeyev.local')
  const advisor = userByEmail.get('advisor@makeyev.local')

  // Shared per-size stock, same values as the demo catalogue fallback.
  const inventory = db.collection('shop_inventory')
  const stockPlan = { S: 12, M: 18, L: 18, XL: 12, XXL: 8 }
  let stockInserted = 0
  for (const [size, available] of Object.entries(stockPlan)) {
    const result = await inventory.updateOne(
      { _id: size },
      { $setOnInsert: { available, updatedAt: now } },
      { upsert: true },
    )
    stockInserted += result.upsertedCount
  }

  // Discount codes covering every kind and every admin state.
  const discounts = db.collection('shop_discount_codes')
  const adminEmail = admin?.email ?? null
  const discountPlan = [
    {
      code: 'WELCOME10',
      kind: 'percent',
      value: 10,
      minSubtotalAgorot: 0,
      productIds: null,
      startsAt: null,
      endsAt: null,
      maxRedemptions: null,
      perUserLimit: null,
      active: true,
      redeemedCount: 4,
    },
    {
      code: 'SAVE50',
      kind: 'fixed',
      value: 5000,
      minSubtotalAgorot: 20000,
      productIds: null,
      startsAt: null,
      endsAt: null,
      maxRedemptions: 100,
      perUserLimit: 1,
      active: true,
      redeemedCount: 1,
    },
    {
      code: 'FREESHIP',
      kind: 'free_shipping',
      value: 0,
      minSubtotalAgorot: 0,
      productIds: null,
      startsAt: new Date(now.getTime() - 7 * DAY_MS),
      endsAt: new Date(now.getTime() + 30 * DAY_MS),
      maxRedemptions: 50,
      perUserLimit: 1,
      active: true,
      redeemedCount: 0,
    },
    {
      code: 'PAUSED15',
      kind: 'percent',
      value: 15,
      minSubtotalAgorot: 0,
      productIds: null,
      startsAt: null,
      endsAt: null,
      maxRedemptions: null,
      perUserLimit: null,
      active: false,
      redeemedCount: 0,
    },
    {
      code: 'EXPIRED20',
      kind: 'percent',
      value: 20,
      minSubtotalAgorot: 0,
      productIds: null,
      startsAt: new Date(now.getTime() - 60 * DAY_MS),
      endsAt: new Date(now.getTime() - 30 * DAY_MS),
      maxRedemptions: null,
      perUserLimit: null,
      active: true,
      redeemedCount: 2,
    },
  ]
  if (productSlugs[0]) {
    discountPlan.push({
      code: 'BAGHOLDERS',
      kind: 'percent',
      value: 15,
      minSubtotalAgorot: 0,
      productIds: [productSlugs[0]],
      startsAt: null,
      endsAt: null,
      maxRedemptions: null,
      perUserLimit: null,
      active: true,
      redeemedCount: 0,
    })
  }
  let discountsInserted = 0
  for (const rule of discountPlan) {
    const result = await discounts.updateOne(
      { code: rule.code },
      { $setOnInsert: { ...rule, createdAt: now, createdBy: adminEmail } },
      { upsert: true },
    )
    discountsInserted += result.upsertedCount
  }

  // One wishlist per sample account, picking different designs.
  const wishlists = db.collection('shop_wishlists')
  const wishlistPlan = [
    { user: client, slugs: productSlugs.slice(0, 3) },
    { user: admin, slugs: productSlugs.slice(1, 2) },
    { user: advisor, slugs: productSlugs.slice(2, 4) },
  ]
  let wishlistsInserted = 0
  for (const entry of wishlistPlan) {
    if (!entry.user || entry.slugs.length === 0) continue
    const userId = entry.user._id.toString()
    if ((await wishlists.countDocuments({ userId })) > 0) continue
    await wishlists.insertOne({
      userId,
      slugs: [...new Set(entry.slugs)],
      createdAt: new Date(now.getTime() - 5 * DAY_MS),
      updatedAt: now,
    })
    wishlistsInserted += 1
  }

  // Price-drop subscribers in every status, in both locales.
  const subscribers = db.collection('shop_price_subscribers')
  const subscriberPlan = [
    { email: 'noa.price@makeyev.local', locale: 'he', status: 'active', daysAgo: 12 },
    { email: 'maya.price@makeyev.local', locale: 'en', status: 'active', daysAgo: 8 },
    { email: 'pending.price@makeyev.local', locale: 'he', status: 'pending', daysAgo: 2 },
    { email: 'left.price@makeyev.local', locale: 'en', status: 'unsubscribed', daysAgo: 20 },
  ]
  let subscribersInserted = 0
  for (const [index, entry] of subscriberPlan.entries()) {
    const createdAt = new Date(now.getTime() - entry.daysAgo * DAY_MS)
    const result = await subscribers.updateOne(
      { email: entry.email },
      {
        $setOnInsert: {
          email: entry.email,
          locale: entry.locale,
          status: entry.status,
          consentAt: createdAt,
          createdAt,
          updatedAt: createdAt,
          confirmToken: `seed-price-confirm-${index + 1}`,
          confirmTokenExpiresAt: new Date(createdAt.getTime() + 2 * DAY_MS),
          unsubscribeToken: `seed-price-unsubscribe-${index + 1}`,
          confirmedAt: entry.status === 'pending' ? null : new Date(createdAt.getTime() + 60_000),
          lastNotifiedAt: null,
          unsubscribedAt:
            entry.status === 'unsubscribed'
              ? new Date(createdAt.getTime() + 3 * DAY_MS)
              : null,
          notifyingAt: null,
          lastDropKey: null,
          lastBroadcastKey: null,
        },
      },
      { upsert: true },
    )
    subscribersInserted += result.upsertedCount
  }

  // Back-in-stock notifications for two designs, waiting and pending.
  const stockNotifications = db.collection('shop_stock_notifications')
  const stockNotifyPlan = [
    {
      email: 'noa.stock@makeyev.local',
      productId: productSlugs[0],
      size: 'M',
      locale: 'he',
      status: 'waiting',
      daysAgo: 4,
    },
    {
      email: 'maya.stock@makeyev.local',
      productId: productSlugs[1] ?? productSlugs[0],
      size: 'L',
      locale: 'en',
      status: 'pending',
      daysAgo: 1,
    },
  ]
  let stockNotificationsInserted = 0
  for (const [index, entry] of stockNotifyPlan.entries()) {
    if (!entry.productId) continue
    const createdAt = new Date(now.getTime() - entry.daysAgo * DAY_MS)
    const result = await stockNotifications.updateOne(
      { email: entry.email, productId: entry.productId, size: entry.size },
      {
        $setOnInsert: {
          email: entry.email,
          productId: entry.productId,
          size: entry.size,
          locale: entry.locale,
          status: entry.status,
          consentAt: createdAt,
          createdAt,
          updatedAt: createdAt,
          confirmToken: `seed-stock-confirm-${index + 1}`,
          confirmTokenExpiresAt: new Date(createdAt.getTime() + 2 * DAY_MS),
          unsubscribeToken: `seed-stock-unsubscribe-${index + 1}`,
          confirmedAt:
            entry.status === 'waiting' || entry.status === 'notified'
              ? new Date(createdAt.getTime() + 60_000)
              : null,
          notifiedAt: null,
          unsubscribedAt: null,
          notifyingAt: null,
        },
      },
      { upsert: true },
    )
    stockNotificationsInserted += result.upsertedCount
  }

  // Article comments: one published comment and one reply.
  const comments = db.collection('article_comments')
  let commentsInserted = 0
  const displayName = (user) => (user?.name ?? '').split(' (')[0] || 'User'
  if (client && advisor) {
    const articleSlug = 'prepayment-penalties'
    const clientId = client._id.toString()
    const advisorId = advisor._id.toString()
    const firstBody = 'ההסבר על עמלת הפירעון המוקדמת עזר לי להבין את ההבדל בין המסלולים.'
    let parent = await comments.findOne({ articleSlug, userId: clientId, body: firstBody })
    if (!parent) {
      const inserted = await comments.insertOne({
        articleSlug,
        userId: clientId,
        emailHash: null,
        userName: displayName(client),
        userImage: null,
        parentId: null,
        parentUserId: null,
        body: firstBody,
        createdAt: new Date(now.getTime() - 3 * DAY_MS),
        editedAt: null,
        deletedAt: null,
      })
      parent = { _id: inserted.insertedId }
      commentsInserted += 1
    }
    const replyBody = 'שמח שעזר! שווה לבדוק גם את המחשבון לפני שסוגרים מסלול.'
    const existingReply = await comments.findOne({ articleSlug, userId: advisorId, body: replyBody })
    if (!existingReply) {
      await comments.insertOne({
        articleSlug,
        userId: advisorId,
        emailHash: null,
        userName: displayName(advisor),
        userImage: null,
        parentId: parent._id,
        parentUserId: clientId,
        body: replyBody,
        createdAt: new Date(now.getTime() - 2 * DAY_MS),
        editedAt: null,
        deletedAt: null,
      })
      commentsInserted += 1
    }
  }

  console.log(
    `[seed] shop extras: stock ${stockInserted}, discounts ${discountsInserted}, wishlists ${wishlistsInserted}, price subscribers ${subscribersInserted}, stock notifications ${stockNotificationsInserted}, comments ${commentsInserted}.`,
  )
}

/**
 * Seeds saved calculator work (mixes, comparisons, refinances) for the sample
 * accounts. Only inserts for an account with none, so reruns never duplicate.
 */
async function seedProfileContent(db) {
  const now = new Date()
  const users = db.collection('user')
  const userByEmail = new Map(
    (await users.find({ email: { $in: SAMPLE_USERS.map((sample) => sample.email) } }).toArray()).map(
      (user) => [user.email, user],
    ),
  )
  const client = userByEmail.get('client@makeyev.local')
  const admin = userByEmail.get('admin@makeyev.local')
  const advisor = userByEmail.get('advisor@makeyev.local')

  const scenario = {
    startingAmountText: '1,200,000',
    propertyValueText: '2,400,000',
    capitalText: '800,000',
    incomeText: '28,000',
    purpose: 'first',
    realtorPercentText: '0',
    lawyerPercentText: '0.5',
    appraiserFeeText: '4,000',
    renovationAmountText: '0',
    otherExpenses: [],
    ptiThresholdPercent: 35,
    approvalDateText: '',
  }
  const mix = (label, createdAt) => ({
    label,
    termYears: 25,
    tracks: [
      {
        type: 'prime',
        resetMonths: 0,
        graceMonths: 0,
        graceMode: 'interestOnly',
        amountText: '480,000',
        yearsText: '25',
        yearsOverridden: false,
        rateText: '5.2',
        marginText: '0',
        method: 'spitzer',
      },
      {
        type: 'fixed',
        resetMonths: 0,
        graceMonths: 0,
        graceMode: 'interestOnly',
        amountText: '720,000',
        yearsText: '25',
        yearsOverridden: false,
        rateText: '4.7',
        marginText: '',
        method: 'spitzer',
      },
    ],
    scenario,
    createdAt,
    updatedAt: createdAt,
  })

  let mixes = 0
  for (const [user, label, daysAgo] of [
    [client, 'משכנתא לדירה ראשונה', 6],
    [admin, 'מחזור למסלול קבוע', 3],
  ]) {
    if (!user) continue
    const userId = user._id.toString()
    if ((await db.collection('saved_mixes').countDocuments({ userId })) > 0) continue
    const createdAt = new Date(now.getTime() - daysAgo * DAY_MS)
    await db.collection('saved_mixes').insertOne({ userId, ...mix(label, createdAt) })
    mixes += 1
  }

  const comparison = (label, createdAt) => ({
    label,
    snapshot: {
      version: 1,
      shared: {
        propertyValueText: '2,400,000',
        capitalText: '800,000',
        incomeText: '28,000',
        purpose: 'first',
        mortgageSumText: '1,200,000',
        realtorPercentText: '0',
        lawyerPercentText: '0.5',
        appraiserFeeText: '4,000',
        renovationAmountText: '0',
        otherExpenses: [],
        ptiThresholdPercent: 35,
      },
      scenarios: [
        {
          label: 'מסלול מאוזן',
          termYears: 25,
          activePreset: 'basket1',
          tracks: [
            { type: 'prime', amountText: '480,000', yearsText: '25', rateText: '5.2', resetMonths: 0, graceMonths: 0, method: 'spitzer' },
            { type: 'fixed', amountText: '480,000', yearsText: '25', rateText: '4.6', resetMonths: 0, graceMonths: 0, method: 'spitzer' },
            { type: 'variable5y', amountText: '240,000', yearsText: '25', rateText: '4.9', resetMonths: 60, graceMonths: 0, method: 'spitzer' },
          ],
        },
        {
          label: 'רוב קבוע',
          termYears: 25,
          activePreset: 'basket2',
          tracks: [
            { type: 'fixed', amountText: '840,000', yearsText: '25', rateText: '4.5', resetMonths: 0, graceMonths: 0, method: 'spitzer' },
            { type: 'prime', amountText: '360,000', yearsText: '25', rateText: '5.3', resetMonths: 0, graceMonths: 0, method: 'spitzer' },
          ],
        },
      ],
    },
    createdAt,
    updatedAt: createdAt,
  })
  let comparisons = 0
  for (const [user, label, daysAgo] of [
    [client, 'השוואת מסלולים', 4],
    [advisor, 'הצעה ללקוח', 2],
  ]) {
    if (!user) continue
    const userId = user._id.toString()
    if ((await db.collection('saved_comparisons').countDocuments({ userId })) > 0) continue
    const createdAt = new Date(now.getTime() - daysAgo * DAY_MS)
    await db.collection('saved_comparisons').insertOne({ userId, ...comparison(label, createdAt) })
    comparisons += 1
  }

  const existingTrack = {
    id: 'track-1',
    label: 'קבועה לא צמודה',
    type: 'fixed',
    linkage: 'unlinked',
    currentBalance: 780000,
    originalPrincipal: 900000,
    originalStartDate: '2022-01-01',
    originalTermMonths: 240,
    remainingMonths: 180,
    contractedAnnualRate: 4.5,
    marginPercent: null,
    rateBasis: 'annualNominal',
    method: 'spitzer',
    resetMonths: 0,
    lastRateResetDate: null,
    nextRateResetDate: null,
    historicalResets: [],
    graceMonths: 0,
    graceMode: null,
    balloonPercent: null,
    maturityDate: '2042-01-01',
    dataStatus: 'verified',
  }
  const refinance = (label, createdAt) => ({
    label,
    snapshot: {
      version: 4,
      existingTracks: [existingTrack],
      proposals: [
        {
          label: 'מחזור ופיצול',
          proposedTracks: [
            {
              type: 'fixed',
              sharePercent: 50,
              annualRatePercent: 4.3,
              termYears: 25,
              method: 'spitzer',
              resetMonths: 0,
              balloonPercent: null,
            },
            {
              type: 'prime',
              sharePercent: 50,
              annualRatePercent: 5.4,
              termYears: 25,
              method: 'spitzer',
              resetMonths: 0,
              balloonPercent: null,
            },
          ],
          feeAmount: 2500,
          feeMode: 'cash',
          disbursements: [],
        },
      ],
      existingResetStepPercent: 0,
    },
    createdAt,
    updatedAt: createdAt,
  })
  let refinances = 0
  if (client && (await db.collection('saved_refinances').countDocuments({ userId: client._id.toString() })) === 0) {
    const createdAt = new Date(now.getTime() - 5 * DAY_MS)
    await db.collection('saved_refinances').insertOne({
      userId: client._id.toString(),
      ...refinance('מחזור המשכנתא', createdAt),
    })
    refinances += 1
  }
  if (admin && (await db.collection('saved_refinances').countDocuments({ userId: admin._id.toString() })) === 0) {
    const createdAt = new Date(now.getTime() - 2 * DAY_MS)
    await db.collection('saved_refinances').insertOne({
      userId: admin._id.toString(),
      ...refinance('בדיקת מחזור', createdAt),
    })
    refinances += 1
  }

  console.log(`[seed] saved content: mixes ${mixes}, comparisons ${comparisons}, refinances ${refinances}.`)
}

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 })

try {
  await client.connect()
  const db = client.db()

  let created = 0
  let updated = 0
  let skipped = 0

  for (const sample of SAMPLE_USERS) {
    const users = db.collection('user')
    const accounts = db.collection('account')

    // Case-insensitive lookup, mirroring the adapter's email matching.
    const existing = await users.findOne({
      email: { $regex: `^${sample.email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    })

    const password = sample.password ?? samplePassword

    if (!existing) {
      const now = new Date()
      const result = await users.insertOne({
        _id: new ObjectId(),
        name: sample.name,
        email: sample.email,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
        role: sample.role,
      })
      const hash = await hashPassword(password)
      // Self-check: the hash must verify against the sample password before
      // we write the account, so a broken seed fails loudly here.
      const ok = await verifyPassword({ hash, password })
      if (!ok) throw new Error(`[seed] hash verification failed for ${sample.email}`)
      await accounts.insertOne({
        _id: new ObjectId(),
        userId: result.insertedId,
        accountId: result.insertedId.toString(),
        providerId: 'credential',
        password: hash,
        createdAt: now,
        updatedAt: now,
      })
      created++
      console.log(`[seed] created ${sample.email} (${sample.role})`)
      continue
    }

    if (force) {
      const hash = await hashPassword(password)
      await accounts.updateOne({ userId: existing._id, providerId: 'credential' }, { $set: { password: hash, updatedAt: new Date() } })
      await users.updateOne({ _id: existing._id }, { $set: { name: sample.name, role: sample.role, updatedAt: new Date() } })
      updated++
      console.log(`[seed] password reset for ${sample.email} (${sample.role})`)
    } else {
      skipped++
      console.log(`[seed] skipped ${sample.email} (already exists; use --force to reset)`)
    }
  }

  await seedShopCatalogue(db)
  await seedShopDemo(db)
  await seedShopAddresses(db)
  await seedShopExtras(db)
  await seedProfileContent(db)

  console.log(`[seed] done: ${created} created, ${updated} updated, ${skipped} skipped in db "${dbName}".`)
} catch (error) {
  console.error('[seed] failed:', error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await client.close()
}

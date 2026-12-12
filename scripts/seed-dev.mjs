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
import { planShopDemoReviews } from './shop-demo-reviews.mjs'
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
    '[seed] MONGODB_URI is not set. Add MONGODB_URI (or MONGODB_URI_LOCAL for local dev) to .env (server-only; see docs/SECURITY.md).',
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
  console.error('[seed] MONGODB_URI must include a database name (e.g. .../dev).')
  process.exit(1)
}
if (!/dev|test|local|e2e/i.test(dbName)) {
  console.error(
    `[seed] Refusing to seed database "${dbName}": this script is for dev/sample data only.` +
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
      import('../src/features/shop/product.ts'),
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

  const [{ SHOP_DESIGNS }, { he }, { en }] = catalogue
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
  const users = await db
    .collection('user')
    .find({}, { projection: { name: 1 } })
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

  let reviews = 0
  if (planned.length > 0) {
    const collection = db.collection('shop_reviews')
    // The app enforces one review per buyer and product with the same index;
    // creating it here keeps a rerun from inserting a duplicate pair.
    await collection
      .createIndex({ productId: 1, userId: 1 }, { unique: true })
      .catch(() => undefined)
    for (const review of planned) {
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
    }
  }

  // Paid orders and their counters, so the admin dashboard, the funnel and
  // the "sold nothing yet" panel have real rows to read instead of zeros.
  // Inserted only into an order-free database: real dev orders must never be
  // mixed with sample ones.
  let seededOrders = 0
  const orders = db.collection('shop_orders')
  if ((await orders.estimatedDocumentCount()) === 0) {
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
    if (sales.orders.length > 0) {
      await orders.insertMany(sales.orders, { ordered: false })
      const counters = db.collection('shop_analytics_daily')
      for (const row of sales.counters) {
        await counters.updateOne(
          { day: row.day, event: row.event, productId: row.productId },
          { $inc: { count: row.count }, $setOnInsert: { createdAt: new Date() } },
          { upsert: true },
        )
      }
      const purchases = db.collection('shop_analytics_purchases')
      for (const row of sales.purchases) {
        await purchases.updateOne(
          { referenceId: row.referenceId },
          { $setOnInsert: { day: row.day, at: row.at } },
          { upsert: true },
        )
      }
      seededOrders = sales.orders.length
    }
  }

  console.log(
    `[seed] shop demo: ${discounted} product sale(s), ${reviews} new review(s) (${planned.length} planned), ${seededOrders} demo order(s).`,
  )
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

  console.log(`[seed] done: ${created} created, ${updated} updated, ${skipped} skipped in db "${dbName}".`)
} catch (error) {
  console.error('[seed] failed:', error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await client.close()
}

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
 * Demo storefront data: a random sale on some products and a handful of
 * published reviews, so the discount and star UI has something to show in dev.
 * Both are idempotent: a product that already has a sale price is left alone,
 * and reviews are only seeded while the collection is empty.
 */
const DEMO_REVIEWS = [
  { rating: 5, title: 'איכות מעולה', body: 'החולצה מרגישה איכותית וההדפס חד. הגיעה מהר.' },
  { rating: 5, title: 'בדיוק כמו בתמונה', body: 'הצבע וההדפס תואמים לתמונות. ממליץ.' },
  { rating: 4, title: 'מגניב', body: 'עיצוב מצחיק, המידה קצת גדולה אז קחו בחשבון.' },
  { rating: 4, title: 'שווה את הכסף', body: 'בד נעים, אחרי כמה כביסות עדיין נראה טוב.' },
  { rating: 3, title: 'סבבה', body: 'ההדפס טוב אבל המשלוח לקח יותר מהצפוי.' },
  { rating: 5, title: 'קיבלתי מלא מחמאות', body: 'כולם שואלים מאיפה החולצה. אקנה עוד.' },
]

async function seedShopDemo(db) {
  const products = await db
    .collection('shop_products')
    .find({ active: true })
    .sort({ position: 1 })
    .toArray()

  if (products.length === 0) {
    console.log(
      '[seed] no shop products yet; open /shop once and rerun to add demo sales and reviews.',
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
  // deleted account. Use the seeded sample users.
  const reviewCount = await db.collection('shop_reviews').countDocuments()
  let reviews = 0
  if (reviewCount === 0) {
    const users = await db
      .collection('user')
      .find({ email: { $in: SAMPLE_USERS.map((user) => user.email) } })
      .toArray()
    if (users.length > 0) {
      const now = Date.now()
      for (const product of products) {
        if (Math.random() > 0.3) continue
        const authors = users.slice(0, 1 + Math.floor(Math.random() * users.length))
        for (const author of authors) {
          const review = DEMO_REVIEWS[Math.floor(Math.random() * DEMO_REVIEWS.length)]
          const createdAt = new Date(now - Math.floor(Math.random() * 90) * 86400000)
          await db.collection('shop_reviews').updateOne(
            { productId: product.slug, userId: author._id.toString() },
            {
              $setOnInsert: {
                productId: product.slug,
                userId: author._id.toString(),
                orderReferenceId: `seed-${product.slug}-${author._id.toString()}`,
                rating: review.rating,
                title: review.title,
                body: review.body,
                status: 'published',
                userName: author.name,
                userImage: null,
                createdAt,
                updatedAt: createdAt,
                editedAt: null,
                hiddenAt: null,
                hiddenBy: null,
                hiddenReason: null,
                deletedAt: null,
              },
            },
            { upsert: true },
          )
          reviews++
        }
      }
    }
  }

  console.log(`[seed] shop demo: ${discounted} product sale(s), ${reviews} review(s).`)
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

  await seedShopDemo(db)

  console.log(`[seed] done: ${created} created, ${updated} updated, ${skipped} skipped in db "${dbName}".`)
} catch (error) {
  console.error('[seed] failed:', error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await client.close()
}

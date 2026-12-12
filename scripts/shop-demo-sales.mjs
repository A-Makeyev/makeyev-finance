/**
 * Deterministic demo orders and analytics for the dev shop.
 *
 * Sample data for local development only, never imported by the app: it is
 * used by `scripts/seed-dev.mjs` and unit-tested on its own. The admin
 * dashboard, the purchase funnel, the top-designs list and the "sold nothing
 * yet" panel all read real rows, so an empty database shows zeros everywhere.
 * This planner fills them with numbers that agree with each other:
 *
 * - one paid order per purchase, and one purchase counter per order, so the
 *   funnel and the orders card can never disagree;
 * - order totals are the item lines plus the shop's flat shipping, in ILS;
 * - every amount is derived, nothing is typed twice;
 * - the same products and `now` always produce the same orders, so a rerun
 *   does not pile up a second history.
 *
 * A few newer designs are left without sales on purpose, so the "not sold yet"
 * panel on the products page has something true to show.
 */

const DAY_MS = 24 * 60 * 60 * 1000
const SIZES = ['S', 'M', 'L', 'XL', 'XXL']

/** Stable 32-bit hash, so a product/day pair always picks the same numbers. */
function hashString(value) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** A deterministic integer in [min, max]. */
function between(seed, min, max) {
  return min + (seed % (max - min + 1))
}

const BUYERS = [
  { name: 'Noa Levi', email: 'noa.demo@makeyev.local' },
  { name: 'Eitan Bar', email: 'eitan.demo@makeyev.local' },
  { name: 'Maya Cohen', email: 'maya.demo@makeyev.local' },
  { name: 'Yonatan Adler', email: 'yonatan.demo@makeyev.local' },
  { name: 'Shira Mizrahi', email: 'shira.demo@makeyev.local' },
]

const CITIES = [
  { city: 'Tel Aviv', postalCode: '6100000' },
  { city: 'Haifa', postalCode: '3300000' },
  { city: 'Jerusalem', postalCode: '9100000' },
  { city: 'Beer Sheva', postalCode: '8400000' },
]

const STREETS = ['Herzl 12', 'Bialik 4', 'Nordau 27', 'Ben Gurion 8', 'HaAtzmaut 31']

function utcDay(time) {
  return new Date(time).toISOString().slice(0, 10)
}

/**
 * Plans demo sales.
 *
 * @param {Array<{ slug: string, name: string, price: number }>} products
 *   Active designs with the price the shop charges today, in ILS.
 * @param {object} [options]
 * @param {number} [options.now] Epoch milliseconds; defaults to now.
 * @param {number} [options.days] Window length in days, ending today.
 * @param {number} [options.shipping] Flat shipping in ILS per order.
 * @param {number} [options.unsold] Newest designs kept without any sale.
 */
export function planShopDemoSales(products, options = {}) {
  const now = options.now ?? Date.now()
  const days = Math.max(1, Math.trunc(options.days ?? 30))
  const shipping = Number.isFinite(options.shipping) ? Math.max(0, options.shipping) : 19
  const unsold = Math.max(0, Math.trunc(options.unsold ?? 5))

  const valid = products
    .filter((product) => typeof product.slug === 'string' && product.slug)
    .filter((product) => Number.isFinite(product.price) && product.price > 0)
  const sellable = valid.slice(0, Math.max(0, valid.length - unsold))
  if (sellable.length === 0) return { orders: [], counters: [], purchases: [] }

  const today = new Date(now)
  const todayStart = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  )

  const orders = []
  const counters = new Map()
  const purchases = []

  const add = (day, event, productId, count) => {
    if (count <= 0) return
    const key = `${day}|${event}|${productId ?? ''}`
    counters.set(key, (counters.get(key) ?? 0) + count)
  }

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const dayStart = todayStart - offset * DAY_MS
    const day = utcDay(dayStart)
    const seed = hashString(day)

    // Views and bag adds per design. The newest designs get views before their
    // first sale, which is what a real shop looks like. Kept small: a demo
    // month should read like a real small shop, not a marketplace.
    let dayAdds = 0
    for (const product of products) {
      if (!product.slug) continue
      const local = hashString(`${day}|${product.slug}`)
      const sells = sellable.includes(product)
      const views = between(local, sells ? 4 : 1, sells ? 14 : 6)
      const adds = Math.round(views * (between(local >>> 3, 6, 16) / 100))
      add(day, 'product_view', product.slug, views)
      add(day, 'add_to_bag', product.slug, adds)
      dayAdds += adds
    }

    // Checkout starts are a share of that day's bag adds, so the funnel keeps
    // real proportions instead of three unrelated numbers.
    add(day, 'checkout_start', null, Math.round(dayAdds * (between(seed >>> 7, 35, 55) / 100)))

    // Two orders on most days, none on the quietest ones.
    const orderCount = between(seed, 0, 3)
    for (let index = 0; index < orderCount; index += 1) {
      const local = hashString(`${day}|order|${index}`)
      const buyer = BUYERS[local % BUYERS.length]
      const address = CITIES[(local >>> 5) % CITIES.length]
      const street = STREETS[(local >>> 9) % STREETS.length]
      const paidAt = new Date(dayStart + between(local >>> 12, 7, 20) * 3600 * 1000)

      const lineCount = between(local >>> 15, 1, 2)
      const items = []
      for (let line = 0; line < lineCount; line += 1) {
        const pick = sellable[(local + line * 7) % sellable.length]
        if (items.some((item) => item.productId === pick.slug)) continue
        const unitPrice = Math.round(pick.price * 100) / 100
        items.push({
          productId: pick.slug,
          size: SIZES[(local >>> (line * 3)) % SIZES.length],
          quantity: between(local + line * 11, 1, 2),
          unitPrice,
          name: pick.name,
        })
      }
      if (items.length === 0) continue

      const subtotal = Math.round(
        items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100,
      ) / 100
      const total = Math.round((subtotal + shipping) * 100) / 100
      const referenceId = `SEED-${day.replace(/-/g, '')}-${index}`

      orders.push({
        referenceId,
        paypalOrderId: `SEEDPAYPAL${referenceId}`,
        paypalCaptureId: `SEEDCAPTURE${referenceId}`,
        userId: null,
        items,
        subtotal,
        discount: null,
        shipping,
        total,
        currency: 'ILS',
        status: 'paid',
        stockReserved: items.reduce((sum, item) => sum + item.quantity, 0),
        holdExpiresAt: null,
        fulfillmentStatus: offset > 6 ? 'shipped' : offset > 2 ? 'packed' : 'unfulfilled',
        fulfillmentUpdatedAt: null,
        fulfillmentHistory: [],
        carrier: null,
        trackingNumber: null,
        // Marked as notified so reseeding never mails a receipt to a fake buyer
        // and a retried settlement does not send one either.
        shippedNotifiedAt: null,
        receiptNotifiedAt: paidAt,
        locale: 'he',
        // Refund fields stay absent, not null: `refundId` carries a unique
        // sparse index, and a null value would collide with every other order.
        buyerEmail: buyer.email,
        shippingAddress: {
          name: buyer.name,
          line1: street,
          line2: null,
          city: address.city,
          postalCode: address.postalCode,
          countryCode: 'IL',
          phone: null,
        },
        createdAt: paidAt,
        paidAt,
      })

      // One purchase per order, so no number can drift from the orders list.
      add(day, 'purchase', null, 1)
      purchases.push({ referenceId, day, at: paidAt })
    }

  }

  return {
    orders,
    counters: [...counters.entries()].map(([key, count]) => {
      const [day, event, productId] = key.split('|')
      return { day, event, productId: productId || null, count }
    }),
    purchases,
  }
}

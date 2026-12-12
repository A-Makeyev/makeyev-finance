import { getDb } from '../auth/mongo'

/**
 * First-party shop analytics.
 *
 * Counts only: no cookies, no visitor id, no IP, no user id. Each row is a
 * per-day counter for one event and, where it applies, one design. Purchases
 * are recorded from the server after settlement and de-duplicated by the order
 * reference, so a webhook and a browser return cannot count the same sale
 * twice. A third-party tracker and consent banner are deliberately out of
 * scope; the plan called for a first-party default.
 */

export const SHOP_ANALYTICS_EVENTS = [
  'product_view',
  'add_to_bag',
  'checkout_start',
] as const

export type ShopAnalyticsEvent = (typeof SHOP_ANALYTICS_EVENTS)[number]

const COUNTERS = 'shop_analytics_daily'
const PURCHASES = 'shop_analytics_purchases'

interface CounterDoc {
  day: string
  event: ShopAnalyticsEvent | 'purchase'
  productId: string | null
  count: number
  createdAt: Date
}

interface PurchaseDoc {
  referenceId: string
  day: string
  at: Date
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db
          .collection<CounterDoc>(COUNTERS)
          .createIndex({ day: 1, event: 1, productId: 1 }, { unique: true })
        await db
          .collection<PurchaseDoc>(PURCHASES)
          .createIndex({ referenceId: 1 }, { unique: true })
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

/** Pure: the UTC day bucket, e.g. 2026-12-01. */
export function analyticsDay(now: number = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10)
}

export function isShopAnalyticsEvent(value: unknown): value is ShopAnalyticsEvent {
  return (
    typeof value === 'string' &&
    (SHOP_ANALYTICS_EVENTS as readonly string[]).includes(value)
  )
}

export interface ShopAnalyticsSummary {
  /** The resolved window, clamped to a readable range. */
  days: number
  /** First and last UTC day included, inclusive. */
  since: string
  until: string
  totals: Record<ShopAnalyticsEvent | 'purchase', number>
  /** One row per day of the window, oldest first, so a chart can draw a line
   * per event over time. Days with no activity stay in the list as zeros. */
  daily: Array<{ day: string } & Record<ShopAnalyticsEvent | 'purchase', number>>
  topDesigns: Array<{ productId: string; views: number; addToBag: number }>
}

/** Days are clamped so a bad query string cannot scan the whole history. */
export function clampAnalyticsDays(days: number): number {
  if (!Number.isFinite(days)) return 7
  return Math.min(90, Math.max(1, Math.trunc(days)))
}

/** The admin range selector offers exactly these three windows. */
export const SHOP_ANALYTICS_RANGES = [7, 30, 90] as const
export type ShopAnalyticsRange = (typeof SHOP_ANALYTICS_RANGES)[number]

/**
 * Resolves the selector from an untrusted query string. Anything other than
 * 30 or 90 falls back to 7 rather than an arbitrary number of days.
 */
export function parseAnalyticsDays(value: unknown): ShopAnalyticsRange {
  const raw = Array.isArray(value) ? value[0] : value
  const days = typeof raw === 'string' ? Number.parseInt(raw, 10) : 7
  return days === 30 || days === 90 ? days : 7
}

/**
 * The admin summary for the last N UTC days, including today.
 *
 * It sums the existing daily counters instead of storing a second aggregate,
 * so the number an admin sees is the same number the public route wrote. Only
 * aggregate counts are returned; no visitor or order data is read.
 */
export async function getShopAnalyticsSummary(
  days: number = 7,
  now: number = Date.now(),
): Promise<ShopAnalyticsSummary> {
  await ensureIndexes()
  const resolvedDays = clampAnalyticsDays(days)
  const since = analyticsDay(now - (resolvedDays - 1) * 24 * 60 * 60 * 1000)
  const until = analyticsDay(now)
  const rows = await (await getDb())
    .collection<CounterDoc>(COUNTERS)
    .find({ day: { $gte: since, $lte: until } })
    .toArray()

  const totals: ShopAnalyticsSummary['totals'] = {
    product_view: 0,
    add_to_bag: 0,
    checkout_start: 0,
    purchase: 0,
  }
  const designs = new Map<string, { views: number; addToBag: number }>()
  const daily = new Map<string, { day: string } & ShopAnalyticsSummary['daily'][number]>()
  for (let day = since; day <= until; ) {
    daily.set(day, { day, product_view: 0, add_to_bag: 0, checkout_start: 0, purchase: 0 })
    const next = new Date(`${day}T00:00:00Z`)
    next.setUTCDate(next.getUTCDate() + 1)
    day = next.toISOString().slice(0, 10)
  }

  for (const row of rows) {
    totals[row.event] += row.count
    const bucket = daily.get(row.day)
    if (bucket) bucket[row.event] += row.count
    if (row.event !== 'product_view' && row.event !== 'add_to_bag') continue
    if (!row.productId) continue
    const current = designs.get(row.productId) ?? { views: 0, addToBag: 0 }
    if (row.event === 'product_view') current.views += row.count
    else current.addToBag += row.count
    designs.set(row.productId, current)
  }

  const topDesigns = [...designs.entries()]
    .map(([productId, counts]) => ({ productId, ...counts }))
    .sort(
      (a, b) =>
        b.views - a.views ||
        b.addToBag - a.addToBag ||
        a.productId.localeCompare(b.productId),
    )
    .slice(0, 5)

  return { days: resolvedDays, since, until, totals, daily: [...daily.values()], topDesigns }
}

/** Adds one to today's counter for an event and design. */
export async function recordShopAnalyticsEvent(
  event: ShopAnalyticsEvent,
  productId: string | null = null,
  now: number = Date.now(),
): Promise<void> {
  await ensureIndexes()
  const db = await getDb()
  const day = analyticsDay(now)
  await db.collection<CounterDoc>(COUNTERS).updateOne(
    { day, event, productId },
    {
      $inc: { count: 1 },
      $setOnInsert: { createdAt: new Date(now) },
    },
    { upsert: true },
  )
}

/**
 * Counts a paid order once. The reference is unique, so a retried settlement
 * is a no-op. Returns false when the purchase was already counted.
 */
export async function recordShopPurchase(
  referenceId: string,
  now: number = Date.now(),
): Promise<boolean> {
  await ensureIndexes()
  const db = await getDb()
  const day = analyticsDay(now)
  const inserted = await db.collection<PurchaseDoc>(PURCHASES).updateOne(
    { referenceId },
    { $setOnInsert: { day, at: new Date(now) } },
    { upsert: true },
  )
  if (inserted.upsertedCount !== 1) return false

  await db.collection<CounterDoc>(COUNTERS).updateOne(
    { day, event: 'purchase', productId: null },
    { $inc: { count: 1 }, $setOnInsert: { createdAt: new Date(now) } },
    { upsert: true },
  )
  return true
}

import type { WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { stockBySize } from '@/features/shop/order'
import { MAX_RESTOCK_QUANTITY, SHOP_SIZES, type ShopSize } from '@/features/shop/product'
import { DEMO_STOCK_BY_SIZE } from './catalog'
import { getShopDiscount, releaseShopDiscount, reserveShopDiscount } from './discounts'
import type { ShopOrderDoc } from './types'

/**
 * Per-size stock, held atomically while an order is paid.
 *
 * All designs share the per-size stock: the blank shirt is what is counted,
 * and the print on it is not a separate inventory. A size is reserved when its
 * PayPal order is created, not when payment is confirmed: two buyers can
 * otherwise both pass a "1 left" check and both pay. The reservation is
 * released if the order is cancelled, fails to capture, or expires unpaid.
 * Capture re-takes stock if the hold expired, and is refused when any size in
 * the cart has run out, so nobody is charged for a size that is gone.
 *
 * Initial counts come from the environment ONCE, when a size has no inventory
 * document yet. Later env changes do not restock a size: that would risk
 * resetting stock after sales. Restocking needs the explicit admin action.
 */

const INVENTORY_COLLECTION = 'shop_inventory'
const ORDERS_COLLECTION = 'shop_orders'

/** An unpaid PayPal approval keeps its stock for one hour. */
export const STOCK_HOLD_MS = 60 * 60 * 1000

interface InventoryDoc {
  _id: ShopSize
  available: number
  updatedAt: Date
}

const STOCK_ENV_KEYS: Record<ShopSize, string> = {
  S: 'SHOP_STOCK_S',
  M: 'SHOP_STOCK_M',
  L: 'SHOP_STOCK_L',
  XL: 'SHOP_STOCK_XL',
  XXL: 'SHOP_STOCK_XXL',
}

function parseStockCount(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === '') return null
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 0 || value > 1_000_000) return null
  return value
}

/** Every size must be declared; a missing count is not treated as zero. */
export function parseStockCounts(
  env: Record<string, string | undefined>,
): Record<ShopSize, number> | null {
  const counts = {} as Record<ShopSize, number>
  for (const size of SHOP_SIZES) {
    const value = parseStockCount(env[STOCK_ENV_KEYS[size]])
    if (value === null) return null
    counts[size] = value
  }
  return counts
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db
          .collection<InventoryDoc>(INVENTORY_COLLECTION)
          .createIndex({ available: 1 })
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

/**
 * The counts used to seed a size for the first time.
 *
 * A complete environment wins. With no stock variable set at all, development
 * and tests use the demo catalogue counts, so the shop works before real
 * inventory exists. A half-set environment is still refused rather than filled
 * in: that is a misconfiguration, not an empty shop.
 *
 * Production never falls back to demo stock. Without all five variables a real
 * buyer could otherwise pay for inventory that does not exist, so checkout is
 * closed with the existing 503 instead.
 */
function seedCounts(env: Record<string, string | undefined>): Record<ShopSize, number> | null {
  const configured = parseStockCounts(env)
  if (configured) return configured
  const declaresAny = SHOP_SIZES.some((size) => (env[STOCK_ENV_KEYS[size]] ?? '').trim() !== '')
  if (declaresAny) return null
  if (env.NODE_ENV === 'production') return null
  return { ...DEMO_STOCK_BY_SIZE }
}

/**
 * Creates the inventory documents that do not exist yet. Returns false when
 * the environment is half-configured, which closes checkout rather than
 * selling from an unknown stock.
 */
async function ensureSeeded(env: Record<string, string | undefined>): Promise<boolean> {
  const counts = seedCounts(env)
  if (!counts) return false
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<InventoryDoc>(INVENTORY_COLLECTION)
  const now = new Date()
  await Promise.all(
    SHOP_SIZES.map((size) =>
      collection.updateOne(
        { _id: size },
        { $setOnInsert: { available: counts[size], updatedAt: now } },
        { upsert: true },
      ),
    ),
  )
  return true
}

/** The current stock per size, or null when inventory is not configured. */
export async function getStockSnapshot(
  env: Record<string, string | undefined> = process.env,
): Promise<Record<ShopSize, number> | null> {
  if (!(await ensureSeeded(env))) return null
  // Reading stock is a natural place to return abandoned holds; no scheduler
  // is needed for a single small storefront.
  await releaseExpiredHolds()
  const db = await getDb()
  const docs = await db
    .collection<InventoryDoc>(INVENTORY_COLLECTION)
    .find({ _id: { $in: [...SHOP_SIZES] } })
    .toArray()
  const snapshot = {} as Record<ShopSize, number>
  for (const size of SHOP_SIZES) snapshot[size] = 0
  for (const doc of docs) snapshot[doc._id] = Math.max(0, doc.available)
  return snapshot
}

/**
 * Stock for a storefront page, where stock is decoration rather than a gate:
 * the cards show a count and checkout re-checks it server-side.
 *
 * A database outage must not put a red server error in the console on every
 * catalogue view, so the failure is reported once a minute as a warning and the
 * page is told to render without stock. Reading stock is the most frequent
 * Mongo call the storefront makes, so an unreachable database surfaces here
 * first, even though the product read has already fallen back quietly.
 */
const STOCK_FAILURE_LOG_INTERVAL_MS = 60_000
let lastStockFailureLogAt = 0

export async function getStorefrontStock(
  env: Record<string, string | undefined> = process.env,
  now: number = Date.now(),
): Promise<Record<ShopSize, number> | null> {
  try {
    return await getStockSnapshot(env)
  } catch (error) {
    if (now - lastStockFailureLogAt >= STOCK_FAILURE_LOG_INTERVAL_MS) {
      lastStockFailureLogAt = now
      console.warn(
        `[shop] stock lookup failed, rendering without stock: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      )
    }
    return null
  }
}

/** Atomically takes stock. False means the size does not have that many left. */
export async function reserveStock(
  size: ShopSize,
  quantity: number,
  env: Record<string, string | undefined> = process.env,
): Promise<boolean> {
  if (!Number.isInteger(quantity) || quantity <= 0) return false
  if (!(await ensureSeeded(env))) return false
  const db = await getDb()
  const updated = await db.collection<InventoryDoc>(INVENTORY_COLLECTION).findOneAndUpdate(
    { _id: size, available: { $gte: quantity } },
    { $inc: { available: -quantity }, $set: { updatedAt: new Date() } },
  )
  return updated !== null
}

/**
 * Adds units to a size's current stock. Returns the new count, or null when
 * inventory is not configured yet (there is nothing to add to).
 */
export async function addStock(
  size: ShopSize,
  quantity: number,
  env: Record<string, string | undefined> = process.env,
): Promise<number | null> {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_RESTOCK_QUANTITY) {
    return null
  }
  if (!(await ensureSeeded(env))) return null
  const db = await getDb()
  const updated = await db.collection<InventoryDoc>(INVENTORY_COLLECTION).findOneAndUpdate(
    { _id: size },
    { $inc: { available: quantity }, $set: { updatedAt: new Date() } },
    { returnDocument: 'after' },
  )
  return updated ? updated.available : null
}

/**
 * Removes units from a size's current stock. Returns the new count, or null
 * when inventory is not configured or the size does not have enough units.
 */
export async function removeStock(
  size: ShopSize,
  quantity: number,
  env: Record<string, string | undefined> = process.env,
): Promise<number | null> {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_RESTOCK_QUANTITY) {
    return null
  }
  if (!(await ensureSeeded(env))) return null
  const db = await getDb()
  const updated = await db.collection<InventoryDoc>(INVENTORY_COLLECTION).findOneAndUpdate(
    { _id: size, available: { $gte: quantity } },
    { $inc: { available: -quantity }, $set: { updatedAt: new Date() } },
    { returnDocument: 'after' },
  )
  return updated ? updated.available : null
}

/** Returns held or failed stock. Never used for an order that was paid. */
export async function releaseStock(size: ShopSize, quantity: number): Promise<void> {
  if (!Number.isInteger(quantity) || quantity <= 0) return
  const db = await getDb()
  await db
    .collection<InventoryDoc>(INVENTORY_COLLECTION)
    .updateOne({ _id: size }, { $inc: { available: quantity }, $set: { updatedAt: new Date() } })
}

/**
 * Reserves a whole cart, size by size, and gives back anything already taken
 * if a later size fails. All-or-nothing matters: a partly reserved cart must
 * never be sent to PayPal.
 */
export async function reserveQuantities(
  quantities: Record<ShopSize, number>,
  env: Record<string, string | undefined> = process.env,
): Promise<boolean> {
  const taken: { size: ShopSize; quantity: number }[] = []
  for (const size of SHOP_SIZES) {
    const quantity = quantities[size]
    if (quantity <= 0) continue
    if (!(await reserveStock(size, quantity, env))) {
      for (const entry of taken) await releaseStock(entry.size, entry.quantity)
      return false
    }
    taken.push({ size, quantity })
  }
  return taken.length > 0
}

/** Gives back a cart that was reserved with `reserveQuantities`. */
export async function releaseQuantities(
  quantities: Record<ShopSize, number>,
): Promise<void> {
  for (const size of SHOP_SIZES) {
    await releaseStock(size, quantities[size])
  }
}

function orderQuantities(order: ShopOrderDoc): Record<ShopSize, number> {
  return stockBySize(order.items)
}

function totalUnits(order: ShopOrderDoc): number {
  return order.items.reduce((total, item) => total + item.quantity, 0)
}

/**
 * Releases one order's hold exactly once. The status filter is the lock: only
 * the caller that moves `created` to `failed` increments stock back.
 */
async function releaseHold(order: WithId<ShopOrderDoc>): Promise<boolean> {
  if (order.status !== 'created' || (order.stockReserved ?? 0) <= 0) return false
  const db = await getDb()
  const result = await db.collection<ShopOrderDoc>(ORDERS_COLLECTION).updateOne(
    { _id: order._id, status: 'created', stockReserved: order.stockReserved },
    { $set: { status: 'failed', stockReserved: 0, holdExpiresAt: null } },
  )
  if (result.modifiedCount !== 1) return false
  await releaseQuantities(orderQuantities(order))
  // The code hold follows the stock hold. Releasing twice is harmless.
  await releaseShopDiscount(order.referenceId).catch((error: unknown) => {
    console.error(
      `[shop] releasing discount for ${order.referenceId} failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
  })
  return true
}

/** Returns expired unpaid holds to stock. Safe to call often. */
export async function releaseExpiredHolds(now: number = Date.now()): Promise<number> {
  const db = await getDb()
  const expired = await db
    .collection<ShopOrderDoc>(ORDERS_COLLECTION)
    .find({
      status: 'created',
      stockReserved: { $gt: 0 },
      holdExpiresAt: { $lte: new Date(now) },
    })
    .limit(100)
    .toArray()

  let released = 0
  for (const order of expired) {
    if (await releaseHold(order)) released += 1
  }
  return released
}

/**
 * Returns an in-flight capture to `created` after a network failure. The hold
 * restarts from now; the expiry sweep or a webhook retry can then settle it.
 * Used only when PayPal did not confirm a capture.
 */
export async function abandonCapture(referenceId: string): Promise<void> {
  const db = await getDb()
  await db.collection<ShopOrderDoc>(ORDERS_COLLECTION).updateOne(
    { referenceId, status: 'capturing' },
    {
      $set: {
        status: 'created',
        holdExpiresAt: new Date(Date.now() + STOCK_HOLD_MS),
      },
    },
  )
}

/** Cancels an unpaid order and returns its stock (PayPal cancel redirect). */
export async function releaseOrderHold(referenceId: string): Promise<boolean> {
  const db = await getDb()
  const order = await db
    .collection<ShopOrderDoc>(ORDERS_COLLECTION)
    .findOne({ referenceId })
  if (!order) return false
  return releaseHold(order)
}

export type BeginCaptureResult =
  | { ok: true; order: WithId<ShopOrderDoc>; alreadyPaid: boolean }
  | { ok: false; reason: 'not_found' | 'sold_out' | 'discount_unavailable' }

/**
 * Locks an order for capture, re-taking stock if its hold expired.
 *
 * The order moves to `capturing` before PayPal is called, so the expiry sweep
 * can no longer release its stock underneath an in-flight capture. If the
 * hold was already released and any size is now sold out, capture never runs.
 */
export async function beginCapture(
  paypalOrderId: string,
  env: Record<string, string | undefined> = process.env,
): Promise<BeginCaptureResult> {
  const db = await getDb()
  const collection = db.collection<ShopOrderDoc>(ORDERS_COLLECTION)
  const order = await collection.findOne({ paypalOrderId })
  if (!order) return { ok: false, reason: 'not_found' }
  if (order.status === 'paid') return { ok: true, order, alreadyPaid: true }

  if (order.status === 'created' && (order.stockReserved ?? 0) <= 0) {
    // An order stored without a reservation has nothing to capture against;
    // move it to the re-reserve path rather than selling from nothing.
    await collection.updateOne(
      { _id: order._id, status: 'created' },
      { $set: { status: 'failed', stockReserved: 0, holdExpiresAt: null } },
    )
  }
  const expiredHold =
    order.status === 'created' &&
    (order.stockReserved ?? 0) > 0 &&
    (order.holdExpiresAt === null || order.holdExpiresAt.getTime() <= Date.now())
  if (expiredHold) await releaseHold(order)

  const current = (await collection.findOne({ _id: order._id })) ?? order
  if (current.status === 'failed') {
    // The hold expired or was released; take fresh stock before charging.
    const quantities = orderQuantities(current)
    if (!(await reserveQuantities(quantities, env))) {
      return { ok: false, reason: 'sold_out' }
    }
    if (current.discount) {
      // The code hold was returned with the stock. Re-take it before charging,
      // because the code may have expired or hit its limit in the meantime.
      const doc = await getShopDiscount(current.discount.code).catch(() => null)
      const subtotal =
        current.subtotal ??
        current.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
      const reserved =
        doc === null
          ? 'not_found'
          : await reserveShopDiscount({
              doc,
              orderId: current.referenceId,
              userId: current.userId,
              subtotal,
            })
      if (reserved !== 'reserved') {
        await releaseQuantities(quantities)
        return { ok: false, reason: 'discount_unavailable' }
      }
    }
    const locked = await collection.findOneAndUpdate(
      { _id: current._id, status: 'failed' },
      {
        $set: {
          status: 'capturing',
          stockReserved: totalUnits(current),
          holdExpiresAt: new Date(Date.now() + STOCK_HOLD_MS),
        },
      },
      { returnDocument: 'after' },
    )
    if (!locked) {
      // Another request changed the order between the read and the lock.
      await releaseQuantities(quantities)
      const latest = await collection.findOne({ _id: current._id })
      if (latest?.status === 'paid') return { ok: true, order: latest, alreadyPaid: true }
      if (latest?.status === 'capturing') return { ok: true, order: latest, alreadyPaid: false }
      return { ok: false, reason: 'not_found' }
    }
    return { ok: true, order: locked, alreadyPaid: false }
  }

  if (current.status === 'created') {
    const locked = await collection.findOneAndUpdate(
      { _id: current._id, status: 'created' },
      { $set: { status: 'capturing' } },
      { returnDocument: 'after' },
    )
    if (locked) return { ok: true, order: locked, alreadyPaid: false }
    const latest = await collection.findOne({ _id: current._id })
    if (latest?.status === 'paid') return { ok: true, order: latest, alreadyPaid: true }
    if (latest?.status === 'capturing') return { ok: true, order: latest, alreadyPaid: false }
    if (latest?.status === 'failed') return { ok: false, reason: 'sold_out' }
    return { ok: false, reason: 'not_found' }
  }

  // Already capturing: a retried return or webhook may join the same capture.
  if (current.status === 'capturing') return { ok: true, order: current, alreadyPaid: false }
  return { ok: false, reason: 'not_found' }
}

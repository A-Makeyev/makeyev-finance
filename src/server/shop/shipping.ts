import { ObjectId, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { isShopCountryCode } from '@/features/shop/countries'
import { ilsFromAgorot } from '@/features/shop/pricing'
import {
  activeShippingRates,
  resolveShopShippingRate,
  SHOP_DOMESTIC_COUNTRY,
  type ShopShippingRate,
} from '@/features/shop/shipping'
import { getShopPricing } from './config'
import type { ShopShippingRateDoc } from './types'

/**
 * Per-country international shipping rates.
 *
 * Israel is reserved for the domestic env rate and never stored here. The
 * checkout resolver returns null for an unconfigured destination; nothing in
 * this module falls back to a guessed rate.
 */

export const SHOP_SHIPPING_RATES_COLLECTION = 'shop_shipping_rates'

const MAX_LISTED_RATES = 500

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db
          .collection<ShopShippingRateDoc>(SHOP_SHIPPING_RATES_COLLECTION)
          .createIndex({ countryCode: 1 }, { unique: true })
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

/** Every configured international rate for the admin list. */
export async function listShopShippingRates(): Promise<WithId<ShopShippingRateDoc>[]> {
  await ensureIndexes()
  return (await getDb())
    .collection<ShopShippingRateDoc>(SHOP_SHIPPING_RATES_COLLECTION)
    .find({})
    .sort({ countryCode: 1 })
    .limit(MAX_LISTED_RATES)
    .toArray()
}

/** Active international rates in ILS, ready for the storefront pricing store. */
export async function listActiveShopShippingRates(): Promise<ShopShippingRate[]> {
  await ensureIndexes()
  const docs = await (await getDb())
    .collection<ShopShippingRateDoc>(SHOP_SHIPPING_RATES_COLLECTION)
    .find({ active: true })
    .sort({ countryCode: 1 })
    .limit(MAX_LISTED_RATES)
    .toArray()
  return activeShippingRates(docs, ilsFromAgorot)
}

/**
 * Resolves one destination's flat shipping in ILS. Israel uses the env
 * domestic rate; any other valid country needs an active stored rate.
 */
export async function resolveShopDestinationShipping(
  countryCode: string,
): Promise<number | null> {
  if (!isShopCountryCode(countryCode)) return null
  if (countryCode === SHOP_DOMESTIC_COUNTRY) {
    return resolveShopShippingRate(countryCode, getShopPricing()?.shipping ?? null, [])
  }
  const rates = await listActiveShopShippingRates()
  return resolveShopShippingRate(countryCode, null, rates)
}

export async function createShopShippingRate(input: {
  countryCode: string
  rateAgorot: number
  updatedBy: string | null
}): Promise<WithId<ShopShippingRateDoc>> {
  if (!isShopCountryCode(input.countryCode) || input.countryCode === SHOP_DOMESTIC_COUNTRY) {
    throw new Error('invalid_country')
  }
  await ensureIndexes()
  const now = new Date()
  const doc: ShopShippingRateDoc = {
    countryCode: input.countryCode,
    rateAgorot: input.rateAgorot,
    active: true,
    createdAt: now,
    updatedAt: now,
    updatedBy: input.updatedBy,
  }
  const result = await (await getDb())
    .collection<ShopShippingRateDoc>(SHOP_SHIPPING_RATES_COLLECTION)
    .insertOne(doc)
  return { ...doc, _id: result.insertedId }
}

/** Updates only the rate; the country a row was created for stays fixed. */
export async function updateShopShippingRate(
  id: string,
  input: { rateAgorot: number; updatedBy: string | null },
): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const result = await (await getDb())
    .collection<ShopShippingRateDoc>(SHOP_SHIPPING_RATES_COLLECTION)
    .updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          rateAgorot: input.rateAgorot,
          updatedAt: new Date(),
          updatedBy: input.updatedBy,
        },
      },
    )
  return result.matchedCount > 0
}

export async function setShopShippingRateActive(id: string, active: boolean): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const result = await (await getDb())
    .collection<ShopShippingRateDoc>(SHOP_SHIPPING_RATES_COLLECTION)
    .updateOne({ _id: new ObjectId(id) }, { $set: { active, updatedAt: new Date() } })
  return result.matchedCount > 0
}

export async function deleteShopShippingRate(id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const result = await (await getDb())
    .collection<ShopShippingRateDoc>(SHOP_SHIPPING_RATES_COLLECTION)
    .deleteOne({ _id: new ObjectId(id) })
  return result.deletedCount > 0
}

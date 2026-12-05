import { ObjectId, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import type { ShopCheckoutAddress } from '@/features/shop/address'

/**
 * Saved delivery addresses, one document per address, always scoped by user.
 *
 * Every read and write takes the session's user id as an explicit argument and
 * puts it in the query filter. There is no lookup by address id alone, so a
 * guessed id cannot return or change another buyer's address.
 */

export const SHOP_ADDRESSES_COLLECTION = 'shop_addresses'

export interface ShopAddressDoc extends ShopCheckoutAddress {
  userId: string
  label: string
  isDefault: boolean
  createdAt: Date
  updatedAt: Date
}

const MAX_ADDRESSES = 10

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        const collection = db.collection<ShopAddressDoc>(SHOP_ADDRESSES_COLLECTION)
        await collection.createIndex({ userId: 1, isDefault: -1 })
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

/** The user's addresses, default first, newest last. */
export async function listShopAddresses(userId: string): Promise<WithId<ShopAddressDoc>[]> {
  await ensureIndexes()
  return (await getDb())
    .collection<ShopAddressDoc>(SHOP_ADDRESSES_COLLECTION)
    .find({ userId })
    .sort({ isDefault: -1, createdAt: -1 })
    .limit(MAX_ADDRESSES)
    .toArray()
}

export async function getDefaultShopAddress(
  userId: string,
): Promise<WithId<ShopAddressDoc> | null> {
  await ensureIndexes()
  return (await getDb())
    .collection<ShopAddressDoc>(SHOP_ADDRESSES_COLLECTION)
    .findOne({ userId, isDefault: true })
}

async function clearOtherDefaults(userId: string, keepId: ObjectId | null): Promise<void> {
  const filter: Record<string, unknown> = { userId, isDefault: true }
  if (keepId) filter._id = { $ne: keepId }
  await (await getDb())
    .collection<ShopAddressDoc>(SHOP_ADDRESSES_COLLECTION)
    .updateMany(filter, { $set: { isDefault: false, updatedAt: new Date() } })
}

export type SaveShopAddressResult =
  | { ok: true; id: string }
  | { ok: false; reason: 'limit' | 'not_found' }

/**
 * Creates or updates one of the user's addresses. A `default` save clears the
 * previous default in the same request. The first address is always default,
 * so checkout has one to prefill.
 */
export async function saveShopAddress(
  userId: string,
  input: ShopCheckoutAddress & { label: string; isDefault: boolean },
  id?: string,
): Promise<SaveShopAddressResult> {
  await ensureIndexes()
  const collection = (await getDb()).collection<ShopAddressDoc>(SHOP_ADDRESSES_COLLECTION)
  const now = new Date()

  if (id !== undefined) {
    if (!ObjectId.isValid(id)) return { ok: false, reason: 'not_found' }
    const _id = new ObjectId(id)
    const existing = await collection.findOne({ _id, userId })
    if (!existing) return { ok: false, reason: 'not_found' }
    const isDefault = input.isDefault || existing.isDefault
    if (isDefault) await clearOtherDefaults(userId, _id)
    await collection.updateOne(
      { _id, userId },
      {
        $set: {
          label: input.label,
          fullName: input.fullName,
          phone: input.phone,
          street: input.street,
          apartment: input.apartment,
          city: input.city,
          postalCode: input.postalCode,
          countryCode: input.countryCode,
          isDefault,
          updatedAt: now,
        },
      },
    )
    return { ok: true, id }
  }

  const count = await collection.countDocuments({ userId })
  if (count >= MAX_ADDRESSES) return { ok: false, reason: 'limit' }
  const isDefault = count === 0 || input.isDefault
  if (isDefault) await clearOtherDefaults(userId, null)
  const result = await collection.insertOne({
    userId,
    label: input.label,
    fullName: input.fullName,
    phone: input.phone,
    street: input.street,
    apartment: input.apartment,
    city: input.city,
    postalCode: input.postalCode,
    countryCode: input.countryCode,
    isDefault,
    createdAt: now,
    updatedAt: now,
  })
  return { ok: true, id: result.insertedId.toHexString() }
}

/** Deletes only an address that belongs to this user. */
export async function deleteShopAddress(userId: string, id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const result = await (await getDb())
    .collection<ShopAddressDoc>(SHOP_ADDRESSES_COLLECTION)
    .deleteOne({ _id: new ObjectId(id), userId })
  return result.deletedCount === 1
}

/** Makes one of the user's addresses the default. */
export async function setDefaultShopAddress(userId: string, id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const collection = (await getDb()).collection<ShopAddressDoc>(SHOP_ADDRESSES_COLLECTION)
  const target = await collection.findOne({ _id: new ObjectId(id), userId })
  if (!target) return false
  await clearOtherDefaults(userId, target._id)
  await collection.updateOne(
    { _id: target._id, userId },
    { $set: { isDefault: true, updatedAt: new Date() } },
  )
  return true
}

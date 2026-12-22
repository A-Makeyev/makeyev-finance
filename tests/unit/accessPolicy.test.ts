import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { redactEmail } from '@/lib/redact'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  createSavedMix,
  deleteSavedMix,
  findSavedMix,
  listSavedMixes,
  updateSavedMix,
} from '@/server/mixes/repo'
import {
  createSavedComparison,
  deleteSavedComparison,
  listSavedComparisons,
  updateSavedComparison,
} from '@/server/comparisons/repo'
import {
  deleteRefinanceDocument,
  getRefinanceDocument,
  saveRefinanceDocument,
} from '@/server/refinances/documents'
import {
  deleteShopAddress,
  listShopAddresses,
  saveShopAddress,
  setDefaultShopAddress,
} from '@/server/shop/addresses'
import {
  addShopWishlistItem,
  listShopWishlist,
  removeShopWishlistItem,
} from '@/server/shop/wishlists'
import {
  createSupportTicket,
  markSupportTicketDelivered,
} from '@/server/cases/tickets'
import { deleteShopReview, updateShopReview } from '@/server/shop/reviews'
import { editComment, softDeleteComment } from '@/server/comments/repo'
import { purgeUserData } from '@/server/auth/deleteAccount'
import {
  AUDIT_COLLECTION,
  auditActor,
  recordAuditEvent,
  sanitizeAuditMetadata,
} from '@/server/audit/log'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('access-policy-test')
}, 120_000)

beforeEach(async () => {
  const names = await database.db!.listCollections().toArray()
  for (const info of names) await database.db!.collection(info.name).deleteMany({})
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

const MIX = {
  label: 'First home',
  termYears: 20,
  tracks: [
    {
      type: 'fixed' as const,
      amountText: '1,000,000',
      yearsText: '20',
      rateText: '4',
      method: 'spitzer' as const,
    },
  ],
  scenario: {
    startingAmountText: '1,000,000',
    propertyValueText: '1,500,000',
    capitalText: '500,000',
    incomeText: '20,000',
    purpose: 'first' as const,
    realtorPercentText: '2',
    lawyerPercentText: '0.5',
    appraiserFeeText: '0',
    renovationAmountText: '0',
    otherExpenses: [],
    ptiThresholdPercent: 33,
  },
}

const COMPARISON = {
  label: 'Two options',
  snapshot: {
    version: 1 as const,
    shared: {
      propertyValueText: '2,000,000',
      capitalText: '500,000',
      incomeText: '25,000',
      purpose: 'first' as const,
      mortgageSumText: '1,500,000',
      realtorPercentText: '0',
      lawyerPercentText: '0',
      appraiserFeeText: '0',
      renovationAmountText: '0',
      otherExpenses: [],
      ptiThresholdPercent: 33,
    },
    scenarios: [
      {
        label: 'Fixed',
        termYears: 20,
        activePreset: null,
        tracks: [
          {
            type: 'fixed' as const,
            amountText: '1,500,000',
            yearsText: '20',
            rateText: '4',
            method: 'spitzer' as const,
          },
        ],
      },
      {
        label: 'Variable',
        termYears: 20,
        activePreset: null,
        tracks: [
          {
            type: 'variable' as const,
            amountText: '1,500,000',
            yearsText: '20',
            rateText: '3.2',
            method: 'spitzer' as const,
          },
        ],
      },
    ],
  },
}

describe('owner-scoped financial records', () => {
  it('refuses another user every read, update and delete on saved mixes', async () => {
    const created = await createSavedMix('alice', MIX)
    if (!created.ok) throw new Error('mix save failed')
    const id = created.mix.id

    expect(await listSavedMixes('bob')).toEqual([])
    expect(await findSavedMix('bob', id)).toBeNull()
    expect(await findSavedMix('bob', 'not-an-object-id')).toBeNull()
    expect(await updateSavedMix('bob', id, { ...MIX, label: 'Hijacked' })).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await deleteSavedMix('bob', id)).toBe(false)
    expect((await findSavedMix('alice', id))?.label).toBe('First home')
  })

  it('refuses another user every read, update and delete on saved comparisons', async () => {
    const created = await createSavedComparison('alice', COMPARISON)
    if (!created.ok) throw new Error('comparison save failed')
    const id = created.comparison.id

    expect(await listSavedComparisons('bob')).toEqual([])
    expect(await updateSavedComparison('bob', id, { ...COMPARISON, label: 'Hijacked' })).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await deleteSavedComparison('bob', id)).toBe(false)
    expect((await listSavedComparisons('alice')).map((row) => row.label)).toEqual(['Two options'])
  })

  it('keeps private refinance documents readable only by their owner', async () => {
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34])
    const saved = await saveRefinanceDocument('alice', new File([pdf], 'payoff.pdf'))
    if (!saved.ok) throw new Error('document save failed')

    expect(await getRefinanceDocument('bob', saved.document.id)).toBeNull()
    expect(await deleteRefinanceDocument('bob', saved.document.id)).toBe(false)
    expect((await getRefinanceDocument('alice', saved.document.id))?.filename).toBe('payoff.pdf')
    expect(await deleteRefinanceDocument('alice', saved.document.id)).toBe(true)
    expect(await getRefinanceDocument('alice', saved.document.id)).toBeNull()
  })

  it('scopes saved addresses and default selection to the session user', async () => {
    const address = {
      fullName: 'Dana Levi',
      phone: '050-123-4567',
      street: 'Herzl 1',
      apartment: '',
      city: 'Tel Aviv',
      postalCode: '6100000',
      countryCode: 'IL' as const,
      label: 'Home',
    }
    const saved = await saveShopAddress('alice', { ...address, isDefault: true })
    if (!saved.ok) throw new Error('address save failed')

    expect(await listShopAddresses('bob')).toEqual([])
    expect(await saveShopAddress('bob', { ...address, label: 'Hijack', isDefault: true }, saved.id)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await deleteShopAddress('bob', saved.id)).toBe(false)
    expect(await setDefaultShopAddress('bob', saved.id)).toBe(false)
    expect(await listShopAddresses('alice')).toHaveLength(1)
  })

  it('scopes wish lists to the session user', async () => {
    expect(await addShopWishlistItem('alice', 'stonks-only-go-up')).toBe(true)
    expect(await listShopWishlist('bob')).toEqual([])
    expect(await removeShopWishlistItem('bob', 'stonks-only-go-up')).toBe(false)
    expect(await listShopWishlist('alice')).toEqual(['stonks-only-go-up'])
  })

  it('refuses another user on a support ticket update', async () => {
    const ticket = await createSupportTicket('alice', {
      subject: 'Help',
      body: 'Question',
      sharedCase: null,
      sourceMixId: null,
    })
    expect(await markSupportTicketDelivered('bob', ticket.id)).toBe(false)
    expect(await markSupportTicketDelivered('alice', ticket.id)).toBe(true)
  })
})

describe('owner-scoped public content', () => {
  it('edits and deletes a shop review only for its owner', async () => {
    const id = new ObjectId()
    const now = new Date()
    await database.db!.collection('shop_reviews').insertOne({
      _id: id,
      productId: 'stonks-only-go-up',
      userId: 'alice',
      orderReferenceId: 'order-1',
      rating: 5,
      title: 'Great',
      body: 'Worth it',
      photos: [],
      status: 'published',
      userName: 'Dana',
      userImage: null,
      createdAt: now,
      updatedAt: now,
      editedAt: null,
      hiddenAt: null,
      hiddenBy: null,
      hiddenReason: null,
      deletedAt: null,
      likes: 0,
      dislikes: 0,
    })

    const edit = { rating: 4, title: 'Changed', body: 'Not mine to edit', photos: [] }
    expect(await updateShopReview(id.toHexString(), 'bob', edit)).toBe(false)
    expect(await deleteShopReview(id.toHexString(), 'bob')).toBe(false)
    expect(await updateShopReview(id.toHexString(), 'alice', edit)).toBe(true)
    expect(await deleteShopReview(id.toHexString(), 'alice')).toBe(true)
  })

  it('allows an owner or an admin to soft-delete a comment, never another reader', async () => {
    const id = new ObjectId()
    await database.db!.collection('article_comments').insertOne({
      _id: id,
      articleSlug: 'track-types',
      userId: 'alice',
      emailHash: null,
      userName: 'Dana',
      userImage: null,
      parentId: null,
      parentUserId: null,
      body: 'Original words',
      createdAt: new Date(),
      editedAt: null,
      deletedAt: null,
    })

    expect(await editComment(id.toHexString(), 'bob', 'Tampered')).toBe(false)
    expect(
      await softDeleteComment(id.toHexString(), { userId: 'bob', isAdmin: false }),
    ).toBe(false)
    expect(
      await database.db!.collection('article_comments').findOne({ _id: id }),
    ).toMatchObject({ body: 'Original words', deletedAt: null })

    expect(
      await softDeleteComment(id.toHexString(), { userId: 'admin-1', isAdmin: true }),
    ).toBe(true)
    expect(
      await database.db!.collection('article_comments').findOne({ _id: id }),
    ).toMatchObject({ body: '', deletedAt: expect.any(Date) })
  })
})

describe('account deletion coverage', () => {
  it('removes personal shop rows and signed-in votes without touching orders, reviews or other users', async () => {
    const db = database.db!
    await db.collection('shop_addresses').insertMany([
      { userId: 'purge-me', label: 'Home' },
      { userId: 'other', label: 'Home' },
    ])
    await db.collection('shop_wishlists').insertMany([
      { userId: 'purge-me', slugs: ['stonks-only-go-up'] },
      { userId: 'other', slugs: ['bear-annihilator'] },
    ])
    await db.collection('shop_discount_user_counts').insertMany([
      { codeId: new ObjectId(), userId: 'purge-me', count: 1 },
      { codeId: new ObjectId(), userId: 'other', count: 1 },
    ])
    await db.collection('shop_review_votes').insertMany([
      { reviewId: new ObjectId().toHexString(), voterKey: 'user:purge-me', value: 1 },
      { reviewId: new ObjectId().toHexString(), voterKey: 'user:other', value: -1 },
      { reviewId: new ObjectId().toHexString(), voterKey: 'anon:browser-1', value: 1 },
    ])
    await db.collection('shop_orders').insertOne({ referenceId: 'keep-order', userId: 'purge-me' })
    await db.collection('shop_reviews').insertOne({ productId: 'stonks-only-go-up', userId: 'purge-me' })
    await db.collection('article_comments').insertOne({ userId: 'purge-me', body: 'public' })

    const removed = await purgeUserData('purge-me')
    expect(removed).toBe(4)

    expect(await db.collection('shop_addresses').find({}).toArray()).toHaveLength(1)
    expect(await db.collection('shop_addresses').countDocuments({ userId: 'purge-me' })).toBe(0)
    expect(await db.collection('shop_wishlists').countDocuments({ userId: 'purge-me' })).toBe(0)
    expect(await db.collection('shop_discount_user_counts').countDocuments({ userId: 'purge-me' })).toBe(0)
    expect(await db.collection('shop_review_votes').find({}).toArray()).toHaveLength(2)
    expect(await db.collection('shop_review_votes').countDocuments({ voterKey: 'user:purge-me' })).toBe(0)
    expect(await db.collection('shop_orders').countDocuments({ userId: 'purge-me' })).toBe(1)
    expect(await db.collection('shop_reviews').countDocuments({ userId: 'purge-me' })).toBe(1)
    expect(await db.collection('article_comments').countDocuments({ userId: 'purge-me' })).toBe(1)
  })
})

describe('audit records and log redaction', () => {
  it('masks an email before logging it', () => {
    expect(redactEmail('alice@example.com')).toBe('a***@example.com')
    expect(redactEmail('not-an-email')).toBe('[redacted]')
    expect(redactEmail('@example.com')).toBe('[redacted]')
  })

  it('drops sensitive metadata keys and truncates long values', () => {
    const clean = sanitizeAuditMetadata({
      status: 'shipped',
      email: 'alice@example.com',
      token: 'secret',
      body: 'private note',
      long: 'x'.repeat(300),
      count: 2,
      nested: { a: 1 },
    })
    expect(clean).toEqual({ status: 'shipped', long: 'x'.repeat(120), count: 2 })
  })

  it('normalizes a missing or forged actor role to least privilege', () => {
    expect(auditActor(null)).toEqual({ actorId: null, actorRole: null })
    expect(auditActor({ id: 'user-1', role: 'superuser' })).toEqual({
      actorId: 'user-1',
      actorRole: 'client',
    })
    expect(auditActor({ id: 'admin-1', role: 'admin' })).toEqual({
      actorId: 'admin-1',
      actorRole: 'admin',
    })
  })

  it('writes a sanitized record to audit_logs', async () => {
    const metadata = {
      flagged: true,
      email: 'admin@example.com',
      note: 'private',
    }
    await recordAuditEvent({
      actorId: 'admin-1',
      actorRole: 'admin',
      action: 'shop.review.hide',
      targetType: 'shop_review',
      targetId: 'review-1',
      metadata,
    })

    const rows = await database.db!.collection(AUDIT_COLLECTION).find({}).toArray()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      actorId: 'admin-1',
      actorRole: 'admin',
      action: 'shop.review.hide',
      targetType: 'shop_review',
      targetId: 'review-1',
      metadata: { flagged: true },
    })
    expect(JSON.stringify(rows)).not.toContain('admin@example.com')
    expect(rows[0]).not.toHaveProperty('password')
  })
})

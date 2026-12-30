import { randomUUID } from 'node:crypto'
import type { BrowserContext } from '@playwright/test'
import { MongoClient, ObjectId, type Db } from 'mongodb'

/**
 * Test-only signed-in account helper.
 *
 * The suite has no app backdoor: this fixture creates a throwaway account
 * through the public sign-up endpoint and keeps the session cookie in the
 * Playwright context, exactly as a real browser would. Optional role changes
 * and seeded shop rows write directly to the e2e Mongo database only, guarded
 * so it must be a database whose name ends with `_e2e` unless
 * `E2E_SEED_DB=1` is set. Every created row is removed after the test.
 *
 * This file runs in the Playwright test process only; it is never imported by
 * the app.
 */

export type SeededRole = 'client' | 'advisor' | 'admin'

export type SeedDbStatus =
  | { ok: true; uri: string; dbName: string }
  | { ok: false; reason: string }

/** Pure guard for the database the fixture may write to. */
export function e2eSeedDbStatus(
  env: Record<string, string | undefined> = process.env,
): SeedDbStatus {
  const uri = env.MONGODB_URI?.trim()
  if (!uri) return { ok: false, reason: 'MONGODB_URI is not set' }
  let dbName = ''
  try {
    dbName = new URL(uri).pathname.replace(/^\//, '')
  } catch {
    return { ok: false, reason: 'MONGODB_URI is not a valid URI' }
  }
  if (!dbName) return { ok: false, reason: 'MONGODB_URI has no database name' }
  if (!dbName.endsWith('_e2e') && env.E2E_SEED_DB !== '1') {
    return {
      ok: false,
      reason: `refusing to write to database "${dbName}": its name must end with _e2e (or set E2E_SEED_DB=1)`,
    }
  }
  return { ok: true, uri, dbName }
}

let cachedClient: Promise<MongoClient> | null = null

async function seedDb(status: SeedDbStatus): Promise<Db> {
  if (!status.ok) throw new Error(`e2e seed database unavailable: ${status.reason}`)
  if (!cachedClient) {
    cachedClient = new MongoClient(status.uri, { serverSelectionTimeoutMS: 5000 })
      .connect()
      .catch((error) => {
        cachedClient = null
        throw error
      })
  }
  const client = await cachedClient
  return client.db(status.dbName)
}

export interface SeedShopOrderOptions {
  referenceId?: string
  productId?: string
  productName?: string
  size?: 'S' | 'M' | 'L' | 'XL' | 'XXL'
  quantity?: number
  unitPrice?: number
  compareAtPrice?: number | null
}

export interface SeedMarketingConsentOptions {
  status: 'active' | 'pending' | 'withdrawn'
  locale?: 'he' | 'en'
}

export interface SeedCaseOptions {
  mixId: string
  clientUserId?: string
  assignedAdvisorId?: string | null
  status?: 'active' | 'pending' | 'revoked'
}

export interface SignedInAccount {
  id: string
  email: string
  name: string
  role: SeededRole
  /** Inserts one paid, shipped, partly refunded order for this account. */
  seedOrder(options?: SeedShopOrderOptions): Promise<{ referenceId: string }>
  /** Inserts one saved delivery address for this account. */
  seedAddress(): Promise<{ id: string }>
  /** Inserts one marketing consent row for the admin subscribers view. */
  seedMarketingConsent(options: SeedMarketingConsentOptions): Promise<{ email: string }>
  /** Inserts one saved mix for this account. */
  seedMix(options?: { label?: string }): Promise<{ id: string; label: string }>
  /** Inserts one advisor case linking a saved mix to a client account. */
  seedCase(options: SeedCaseOptions): Promise<{ id: string }>
  cleanup(): Promise<void>
}

const ADMIN_SECRET_EMAIL = 'e2e-admin-secret@example.test'
const SECRET_BUYER_NAME = 'Secret Notice Name'
const SECRET_ID_NUMBER = '987654321'

function accountEmail(): string {
  return `e2e-${randomUUID()}@example.test`
}

export type CreateAccountResult =
  | { ok: true; id: string; email: string; name: string; password: string }
  | { ok: false; reason: string }

/**
 * Creates a throwaway account through the public sign-up endpoint. When the
 * deployment requires email verification (mail is configured) sign-up returns
 * no session, so the caller skips with a clear reason instead of faking one.
 */
export async function createThrowawayAccount(
  context: BrowserContext,
  baseURL: string,
): Promise<CreateAccountResult> {
  const email = accountEmail()
  const password = `E2e!Pass-${randomUUID()}`
  const name = 'E2E Buyer'

  // Better Auth limits sign-ups to 5 per minute per IP. A short suite or a CI
  // retry can reach that, so wait for the advertised window once and retry
  // instead of failing a real test on a rate-limit flake.
  let response = await context.request.post(`${baseURL}/api/auth/sign-up/email`, {
    data: { name, email, password },
  })
  if (response.status() === 429) {
    const retryAfter = Number(response.headers()['x-retry-after'])
    if (Number.isFinite(retryAfter) && retryAfter > 0 && retryAfter <= 75) {
      await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000 + 500))
      response = await context.request.post(`${baseURL}/api/auth/sign-up/email`, {
        data: { name, email, password },
      })
    }
  }
  if (!response.ok()) {
    throw new Error(
      `e2e sign-up failed with HTTP ${response.status()}: ${await response.text()}`,
    )
  }

  const sessionResponse = await context.request.get(`${baseURL}/api/auth/get-session`)
  const session = sessionResponse.ok()
    ? ((await sessionResponse.json()) as { user?: { id?: string } } | null)
    : null
  if (!session?.user?.id) {
    return {
      ok: false,
      reason:
        'sign-up returned no session (mail is configured, so the app requires email verification)',
    }
  }
  return { ok: true, id: session.user.id, email, name, password }
}

export type SignedInAccountResult =
  | { ok: true; account: SignedInAccount }
  | { ok: false; reason: string }

export async function createSignedInAccount(
  context: BrowserContext,
  baseURL: string,
  role: SeededRole,
): Promise<SignedInAccountResult> {
  const status = e2eSeedDbStatus()
  if (role !== 'client' && !status.ok) {
    return { ok: false, reason: status.reason }
  }
  const created = await createThrowawayAccount(context, baseURL)
  if (!created.ok) return { ok: false, reason: created.reason }

  const seededOrderIds: string[] = []
  const seededAddressIds: string[] = []
  const seededMarketingIds: ObjectId[] = []
  const seededMixIds: ObjectId[] = []
  const seededCaseIds: ObjectId[] = []
  let db: Db | null = null

  async function database(): Promise<Db> {
    if (!db) {
      const current = e2eSeedDbStatus()
      if (!current.ok) throw new Error(current.reason)
      db = await seedDb(current)
    }
    return db
  }

  if (role !== 'client') {
    const conn = await database()
    const updated = await conn
      .collection('user')
      .updateOne({ _id: new ObjectId(created.id) }, { $set: { role } })
    if (updated.matchedCount !== 1) {
      throw new Error('e2e fixture could not find the new account to set its role')
    }
  }

  const account: SignedInAccount = {
    id: created.id,
    email: created.email,
    name: created.name,
    role,
    async seedOrder(options: SeedShopOrderOptions = {}) {
      const conn = await database()
      const referenceId = options.referenceId ?? randomUUID()
      const paidAt = new Date('2026-11-20T10:00:00.000Z')
      const packedAt = new Date('2026-11-21T09:00:00.000Z')
      const shippedAt = new Date('2026-11-22T08:30:00.000Z')
      const refundedAt = new Date('2026-11-25T12:00:00.000Z')
      const noticeAt = new Date('2026-11-26T15:00:00.000Z')
      const unitPrice = options.unitPrice ?? 89
      const quantity = options.quantity ?? 2
      const compareAtPrice = options.compareAtPrice === undefined ? 129 : options.compareAtPrice
      const subtotal = unitPrice * quantity
      const discountAmount = 17.8
      const shipping = 15
      const total = subtotal - discountAmount + shipping
      await conn.collection('shop_orders').insertOne({
        referenceId,
        paypalOrderId: `E2E-ORDER-${referenceId}`,
        paypalCaptureId: `E2E-CAPTURE-${referenceId}`,
        userId: created.id,
        items: [
          {
            productId: options.productId ?? 'stonks-only-go-up',
            name: options.productName ?? 'E2E Test Shirt',
            size: options.size ?? 'M',
            quantity,
            unitPrice,
            compareAtPrice,
          },
        ],
        subtotal,
        discount: {
          code: 'E2E10',
          kind: 'percent',
          amount: discountAmount,
          codeId: 'e2e-discount',
        },
        shipping,
        total,
        currency: 'ILS',
        status: 'paid',
        stockReserved: quantity,
        holdExpiresAt: null,
        fulfillmentStatus: 'shipped',
        fulfillmentUpdatedAt: shippedAt,
        fulfillmentHistory: [
          { status: 'packed', at: packedAt, byEmail: ADMIN_SECRET_EMAIL },
          { status: 'shipped', at: shippedAt, byEmail: ADMIN_SECRET_EMAIL },
        ],
        carrier: 'E2E Carrier',
        trackingNumber: 'E2E-TRACK-123456',
        refunds: [
          {
            refundId: `E2E-REFUND-${referenceId}`,
            status: 'COMPLETED',
            amount: 10,
            currency: 'ILS',
            requestId: `refund-e2e-${referenceId}`,
            refundedAt,
            byEmail: ADMIN_SECRET_EMAIL,
          },
        ],
        cancellationRequests: [
          {
            receivedAt: noticeAt,
            name: SECRET_BUYER_NAME,
            idNumber: SECRET_ID_NUMBER,
            reason: 'E2E notice reason',
            locale: 'he',
          },
        ],
        buyerEmail: created.email,
        shippingAddress: null,
        locale: 'he',
        createdAt: new Date('2026-11-20T09:55:00.000Z'),
        paidAt,
      })
      seededOrderIds.push(referenceId)
      return { referenceId }
    },
    async seedAddress() {
      const conn = await database()
      const now = new Date()
      const result = await conn.collection('shop_addresses').insertOne({
        userId: created.id,
        label: 'E2E Home',
        fullName: 'E2E Buyer',
        phone: '050-0000000',
        street: 'E2E Street 1',
        apartment: '4',
        city: 'Tel Aviv',
        postalCode: '6100000',
        countryCode: 'IL',
        isDefault: true,
        createdAt: now,
        updatedAt: now,
      })
      const id = result.insertedId.toString()
      seededAddressIds.push(id)
      return { id }
    },
    async seedMarketingConsent(options) {
      const conn = await database()
      const now = new Date()
      const email = `e2e-marketing-${randomUUID()}@example.test`
      const result = await conn.collection('shop_marketing_consents').insertOne({
        email,
        locale: options.locale ?? 'he',
        status: options.status,
        consentAt: now,
        confirmedAt: options.status === 'active' ? now : null,
        withdrawnAt: options.status === 'withdrawn' ? now : null,
        policyVersion: 'shop-marketing-v1',
        confirmToken: randomUUID(),
        confirmTokenExpiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
        unsubscribeToken: randomUUID(),
        lastBroadcastKey: null,
        broadcastClaimAt: null,
        createdAt: now,
        updatedAt: now,
      })
      seededMarketingIds.push(result.insertedId)
      return { email }
    },
    async seedMix(options = {}) {
      const conn = await database()
      const now = new Date()
      const label = options.label ?? 'E2E Plan'
      const result = await conn.collection('saved_mixes').insertOne({
        userId: created.id,
        label,
        tracks: [
          {
            type: 'fixed',
            amountText: '750,000',
            yearsText: '25',
            rateText: '4.8',
            method: 'spitzer',
          },
        ],
        termYears: 25,
        scenario: {
          startingAmountText: '750,000',
          propertyValueText: '2,000,000',
          capitalText: '500,000',
          incomeText: '25,000',
          purpose: 'first',
          realtorPercentText: '',
          lawyerPercentText: '',
          appraiserFeeText: '',
          renovationAmountText: '',
          otherExpenses: [],
          ptiThresholdPercent: 33,
          approvalDateText: '',
        },
        createdAt: now,
        updatedAt: now,
      })
      seededMixIds.push(result.insertedId)
      return { id: result.insertedId.toHexString(), label }
    },
    async seedCase(options) {
      const conn = await database()
      const now = new Date()
      const status = options.status ?? 'active'
      const result = await conn.collection('advisor_cases').insertOne({
        clientUserId: options.clientUserId ?? created.id,
        mixId: options.mixId,
        assignedAdvisorId: options.assignedAdvisorId ?? null,
        status,
        stageId: 'new',
        nextAction: 'E2E next action',
        collaborators: [],
        createdBy: options.assignedAdvisorId ?? created.id,
        createdAt: now,
        updatedAt: now,
        acceptedAt: status === 'pending' ? null : now,
        history: [
          { action: 'created', actorId: created.id, actorRole: role, at: now, detail: null },
        ],
      })
      seededCaseIds.push(result.insertedId)
      return { id: result.insertedId.toHexString() }
    },
    async cleanup() {
      if (!db) return
      try {
        if (seededOrderIds.length > 0) {
          await db
            .collection('shop_orders')
            .deleteMany({ referenceId: { $in: seededOrderIds } })
        }
        if (seededAddressIds.length > 0) {
          await db.collection('shop_addresses').deleteMany({
            _id: { $in: seededAddressIds.map((id) => new ObjectId(id)) },
          })
        }
        await db.collection('shop_addresses').deleteMany({ userId: created.id })
        if (seededMarketingIds.length > 0) {
          await db
            .collection('shop_marketing_consents')
            .deleteMany({ _id: { $in: seededMarketingIds } })
        }
        // Clean both seeded cases and cases created through the UI with this
        // account as client or assigned advisor.
        const caseIds = new Set(seededCaseIds.map((id) => id.toHexString()))
        const participantCases = await db
          .collection('advisor_cases')
          .find(
            { $or: [{ clientUserId: created.id }, { assignedAdvisorId: created.id }] },
            { projection: { _id: 1 } },
          )
          .toArray()
        for (const row of participantCases) caseIds.add(String(row._id))
        if (caseIds.size > 0) {
          const ids = [...caseIds]
          const objectIds = ids
            .filter((id) => /^[0-9a-f]{24}$/i.test(id))
            .map((id) => new ObjectId(id))
          await db.collection('advisor_tasks').deleteMany({ caseId: { $in: ids } })
          await db
            .collection('case_document_checklist')
            .deleteMany({ caseId: { $in: ids } })
          await db.collection('case_document_files').deleteMany({ caseId: { $in: ids } })
          await db.collection('case_bank_letters').deleteMany({ caseId: { $in: ids } })
          await db.collection('case_submission_events').deleteMany({ caseId: { $in: ids } })
          await db.collection('case_surveys').deleteMany({ caseId: { $in: ids } })
          await db.collection('case_survey_responses').deleteMany({ caseId: { $in: ids } })
          await db.collection('advisor_cases').deleteMany({
            $or: [
              ...(objectIds.length > 0 ? [{ _id: { $in: objectIds } }] : []),
              { clientUserId: created.id },
              { assignedAdvisorId: created.id },
            ],
          })
        }
        if (seededMixIds.length > 0) {
          await db.collection('saved_mixes').deleteMany({ _id: { $in: seededMixIds } })
        }
        await db.collection('refinance_documents').deleteMany({ userId: created.id })
        await db.collection('saved_refinances').deleteMany({ userId: created.id })
        await db.collection('partner_referrals').deleteMany({ userId: created.id })
        await db.collection('case_notes').deleteMany({ userId: created.id })
        await db.collection('rate_subscriptions').deleteMany({ userId: created.id })
        await db.collection('alert_preferences').deleteMany({ userId: created.id })
        const apiCredentials = await db
          .collection('api_credentials')
          .find({ userId: created.id }, { projection: { _id: 1 } })
          .toArray()
        if (apiCredentials.length > 0) {
          await db.collection('api_idempotency_keys').deleteMany({
            credentialId: { $in: apiCredentials.map((doc) => String(doc._id)) },
          })
        }
        await db.collection('api_credentials').deleteMany({ userId: created.id })
        const userId = new ObjectId(created.id)
        await db.collection('session').deleteMany({ userId })
        await db.collection('account').deleteMany({ userId })
        await db.collection('user').deleteOne({ _id: userId })
      } catch (error) {
        console.warn(
          `[e2e] account cleanup failed: ${error instanceof Error ? error.message : 'unknown error'}`,
        )
      }
    },
  }
  return { ok: true, account }
}

/** Values the profile spec asserts must never appear in the buyer view. */
export const E2E_SECRETS = {
  adminEmail: ADMIN_SECRET_EMAIL,
  buyerName: SECRET_BUYER_NAME,
  idNumber: SECRET_ID_NUMBER,
} as const

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import type { SharedCaseSnapshot } from '@/features/advisor/dealOverview'
import {
  SUPPORT_TICKET_RATE_LIMIT,
  caseNoteInputSchema,
  resolveTicketShare,
  supportTicketInputSchema,
} from '@/server/cases/schema'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  createSupportTicket,
  listSupportTickets,
  markSupportTicketDelivered,
} from '@/server/cases/tickets'
import { purgeUserData } from '@/server/auth/deleteAccount'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('support-tickets-test')
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

const SHARED: SharedCaseSnapshot = {
  label: 'First home',
  propertyValue: 2_000_000,
  equity: 500_000,
  equitySource: 'entered',
  income: 25_000,
  requestedLoan: 1_500_000,
  monthlyPayment: 9_200,
  purpose: 'first',
  tracks: [
    { type: 'fixed', amount: 1_500_000, annualRatePercent: 4, years: 20 },
  ],
}

describe('case validation schemas', () => {
  it('trims and bounds a note body, and rejects unknown keys', () => {
    expect(caseNoteInputSchema.safeParse({ body: '  hello  ' }).success).toBe(true)
    expect(caseNoteInputSchema.safeParse({ body: '   ' }).success).toBe(false)
    expect(caseNoteInputSchema.safeParse({ body: 'x'.repeat(2001) }).success).toBe(false)
    expect(caseNoteInputSchema.safeParse({ body: 'x'.repeat(2000) }).success).toBe(true)
    expect(caseNoteInputSchema.safeParse({ body: 'hi', userId: 'other' }).success).toBe(false)
  })

  it('resolves ticket sharing only with a mix id and explicit consent', () => {
    const base = { subject: 'Help', body: 'Question' }
    expect(resolveTicketShare(supportTicketInputSchema.parse(base))).toEqual({
      ok: true,
      mixId: null,
    })

    expect(
      resolveTicketShare(
        supportTicketInputSchema.parse({ ...base, includeCase: true, mixId: 'mix-1' }),
      ),
    ).toEqual({ ok: false, reason: 'consent_required' })

    expect(
      resolveTicketShare(
        supportTicketInputSchema.parse({
          ...base,
          includeCase: true,
          mixId: 'mix-1',
          consent: true,
        }),
      ),
    ).toEqual({ ok: true, mixId: 'mix-1' })

    expect(
      resolveTicketShare(
        supportTicketInputSchema.parse({ ...base, includeCase: true, consent: true }),
      ),
    ).toEqual({ ok: false, reason: 'invalid' })

    // A stray mix id or consent on a ticket that does not include the case is inert.
    expect(
      resolveTicketShare(
        supportTicketInputSchema.parse({
          ...base,
          includeCase: false,
          mixId: 'mix-1',
          consent: true,
        }),
      ),
    ).toEqual({ ok: true, mixId: null })
  })

  it('rejects a client-supplied shared case snapshot and bad bounds', () => {
    const base = { subject: 'Help', body: 'Question' }
    expect(
      supportTicketInputSchema.safeParse({ ...base, sharedCase: SHARED }).success,
    ).toBe(false)
    expect(supportTicketInputSchema.safeParse({ ...base, subject: '   ' }).success).toBe(false)
    expect(
      supportTicketInputSchema.safeParse({ ...base, subject: 'x'.repeat(151) }).success,
    ).toBe(false)
    expect(supportTicketInputSchema.safeParse({ ...base, body: 'x'.repeat(3001) }).success).toBe(
      false,
    )
    expect(SUPPORT_TICKET_RATE_LIMIT.max).toBe(5)
  })
})

describe('support ticket repository', () => {
  it('stores and lists only the owner tickets, newest first, with the snapshot intact', async () => {
    const first = await createSupportTicket('alice', {
      subject: 'First',
      body: 'Body one',
      sharedCase: SHARED,
      sourceMixId: 'mix-1',
    })
    const second = await createSupportTicket('alice', {
      subject: 'Second',
      body: 'Body two',
      sharedCase: null,
      sourceMixId: null,
    })
    await createSupportTicket('bob', {
      subject: 'Bob only',
      body: 'Private',
      sharedCase: null,
      sourceMixId: null,
    })

    const aliceTickets = await listSupportTickets('alice')
    expect(aliceTickets.map((ticket) => ticket.id)).toEqual([second.id, first.id])
    expect(aliceTickets[1].sharedCase).toEqual(SHARED)
    expect(aliceTickets[1].deliveredAt).toBeNull()
    expect(aliceTickets[0].sharedCase).toBeNull()
    expect((await listSupportTickets('bob')).map((ticket) => ticket.subject)).toEqual([
      'Bob only',
    ])
  })

  it('marks delivery once and only for the owner', async () => {
    const ticket = await createSupportTicket('marker', {
      subject: 'Mark',
      body: 'Body',
      sharedCase: null,
      sourceMixId: null,
    })

    expect(await markSupportTicketDelivered('someone-else', ticket.id)).toBe(false)
    expect(await markSupportTicketDelivered('marker', ticket.id)).toBe(true)
    // A second stamp attempt is a no-op; the first delivery time stays.
    expect(await markSupportTicketDelivered('marker', ticket.id)).toBe(false)
    expect((await listSupportTickets('marker'))[0].deliveredAt).not.toBeNull()
    expect(await markSupportTicketDelivered('marker', 'bad-id')).toBe(false)
  })

  it('purges the account tickets on account deletion and keeps other accounts', async () => {
    await createSupportTicket('purge-a', {
      subject: 'Delete me',
      body: 'Body',
      sharedCase: null,
      sourceMixId: null,
    })
    await createSupportTicket('purge-b', {
      subject: 'Keep me',
      body: 'Body',
      sharedCase: null,
      sourceMixId: null,
    })

    await purgeUserData('purge-a')

    expect(await listSupportTickets('purge-a')).toEqual([])
    expect((await listSupportTickets('purge-b')).map((ticket) => ticket.subject)).toEqual([
      'Keep me',
    ])
  })
})

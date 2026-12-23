import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const mixes = vi.hoisted(() => ({ findSavedMix: vi.fn() }))
const notes = vi.hoisted(() => ({
  listCaseNotes: vi.fn(),
  createCaseNote: vi.fn(),
  updateCaseNote: vi.fn(),
  deleteCaseNote: vi.fn(),
}))
const tickets = vi.hoisted(() => ({
  listSupportTickets: vi.fn(),
  createSupportTicket: vi.fn(),
}))
const notify = vi.hoisted(() => ({ notifySupportTicket: vi.fn() }))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/mixes/repo', () => mixes)
vi.mock('@/server/cases/notes', () => notes)
vi.mock('@/server/cases/tickets', () => tickets)
vi.mock('@/server/cases/notify', () => notify)

import { GET as getNotes, POST as postNote } from '@/app/api/cases/[id]/notes/route'
import {
  DELETE as deleteNote,
  PATCH as patchNote,
} from '@/app/api/case-notes/[id]/route'
import { GET as getTickets, POST as postTicket } from '@/app/api/support-tickets/route'
import { dealOverviewFromSavedMix, toSharedCaseSnapshot } from '@/features/advisor/dealOverview'

const USER = { id: 'user-1', name: 'Dana', email: 'dana@example.test' }
const mixIdParams = (id: string) => ({ params: Promise.resolve({ id }) })

const MIX = {
  id: 'mix-1',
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
  createdAt: new Date(),
  updatedAt: new Date(),
}

const NOTE = {
  id: 'note-1',
  mixId: 'mix-1',
  body: 'A note',
  authorId: 'user-1',
  createdAt: new Date('2026-12-21T09:00:00Z'),
  updatedAt: new Date('2026-12-21T09:00:00Z'),
}

function jsonRequest(url: string, body: unknown, method = 'POST') {
  return new NextRequest(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  session.getServerSession.mockResolvedValue(null)
  rate.consumeRateLimit.mockResolvedValue(true)
  mixes.findSavedMix.mockResolvedValue(MIX)
  notes.listCaseNotes.mockResolvedValue([])
  notes.createCaseNote.mockResolvedValue({ ok: true, note: NOTE })
  notes.updateCaseNote.mockResolvedValue(NOTE)
  notes.deleteCaseNote.mockResolvedValue(true)
  tickets.listSupportTickets.mockResolvedValue([])
  tickets.createSupportTicket.mockResolvedValue({
    id: 'ticket-1',
    subject: 'Help',
    body: 'Question',
    sharedCase: null,
    createdAt: new Date('2026-12-21T10:00:00Z'),
    deliveredAt: null,
  })
  notify.notifySupportTicket.mockResolvedValue(false)
})

describe('GET and POST /api/cases/[id]/notes', () => {
  it('requires a session for both methods', async () => {
    expect(
      (await getNotes(new NextRequest('https://app.test/api/cases/mix-1/notes'), mixIdParams('mix-1')))
        .status,
    ).toBe(401)
    expect(
      (
        await postNote(
          jsonRequest('https://app.test/api/cases/mix-1/notes', { body: 'Hi' }),
          mixIdParams('mix-1'),
        )
      ).status,
    ).toBe(401)
    expect(notes.listCaseNotes).not.toHaveBeenCalled()
    expect(notes.createCaseNote).not.toHaveBeenCalled()
  })

  it('lists the caller notes for an owned mix and sends no-store', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    notes.listCaseNotes.mockResolvedValue([NOTE])

    const response = await getNotes(
      new NextRequest('https://app.test/api/cases/mix-1/notes'),
      mixIdParams('mix-1'),
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    await expect(response.json()).resolves.toMatchObject({ notes: [{ id: 'note-1' }] })
    expect(notes.listCaseNotes).toHaveBeenCalledWith('user-1', 'mix-1')
  })

  it('marks another author note as read-only while the caller own note stays editable', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    notes.listCaseNotes.mockResolvedValue([
      NOTE,
      { ...NOTE, id: 'note-2', body: 'Advisor note', authorId: 'advisor-1' },
    ])

    const response = await getNotes(
      new NextRequest('https://app.test/api/cases/mix-1/notes'),
      mixIdParams('mix-1'),
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      notes: [
        { id: 'note-1', canEdit: true },
        { id: 'note-2', canEdit: false },
      ],
    })
  })

  it('404s a mix that is missing or not owned', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    notes.listCaseNotes.mockResolvedValue(null)

    const response = await getNotes(
      new NextRequest('https://app.test/api/cases/foreign/notes'),
      mixIdParams('foreign'),
    )

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: 'not_found' })
  })

  it('rate-limits note creation before reading the body', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    rate.consumeRateLimit.mockResolvedValue(false)

    const response = await postNote(
      jsonRequest('https://app.test/api/cases/mix-1/notes', { body: 'Hi' }),
      mixIdParams('mix-1'),
    )

    expect(response.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'case-notes',
      key: 'user-1',
      windowSeconds: 60,
      max: 30,
    })
    expect(notes.createCaseNote).not.toHaveBeenCalled()
  })

  it('rejects malformed JSON, an empty body and unknown keys', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    for (const body of [{}, { body: '   ' }, { body: 'Hi', userId: 'other' }]) {
      const response = await postNote(
        jsonRequest('https://app.test/api/cases/mix-1/notes', body),
        mixIdParams('mix-1'),
      )
      expect(response.status, JSON.stringify(body)).toBe(400)
    }
    const raw = new NextRequest('https://app.test/api/cases/mix-1/notes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{',
    })
    expect((await postNote(raw, mixIdParams('mix-1'))).status).toBe(400)
    expect(notes.createCaseNote).not.toHaveBeenCalled()
  })

  it('creates the note under the session user and returns 404 for a foreign mix', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const created = await postNote(
      jsonRequest('https://app.test/api/cases/mix-1/notes', { body: '  A note  ' }),
      mixIdParams('mix-1'),
    )
    expect(created.status).toBe(201)
    await expect(created.json()).resolves.toMatchObject({ note: { canEdit: true } })
    expect(notes.createCaseNote).toHaveBeenCalledWith('user-1', 'mix-1', 'A note')

    notes.createCaseNote.mockResolvedValue({
      ok: true,
      note: { ...NOTE, authorId: 'advisor-1' },
    })
    const delegated = await postNote(
      jsonRequest('https://app.test/api/cases/mix-1/notes', { body: 'Advisor note' }),
      mixIdParams('mix-1'),
    )
    expect(delegated.status).toBe(201)
    await expect(delegated.json()).resolves.toMatchObject({ note: { canEdit: false } })

    notes.createCaseNote.mockResolvedValue({ ok: false, reason: 'not_found' })
    const foreign = await postNote(
      jsonRequest('https://app.test/api/cases/foreign/notes', { body: 'A note' }),
      mixIdParams('foreign'),
    )
    expect(foreign.status).toBe(404)
  })
})

describe('PATCH and DELETE /api/case-notes/[id]', () => {
  it('requires a session', async () => {
    expect(
      (
        await patchNote(
          jsonRequest('https://app.test/api/case-notes/note-1', { body: 'Edit' }, 'PATCH'),
          mixIdParams('note-1'),
        )
      ).status,
    ).toBe(401)
    expect(
      (
        await deleteNote(
          new NextRequest('https://app.test/api/case-notes/note-1', { method: 'DELETE' }),
          mixIdParams('note-1'),
        )
      ).status,
    ).toBe(401)
  })

  it('edits only through the session owner and validates the body', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const empty = await patchNote(
      jsonRequest('https://app.test/api/case-notes/note-1', { body: '  ' }, 'PATCH'),
      mixIdParams('note-1'),
    )
    expect(empty.status).toBe(400)

    const ok = await patchNote(
      jsonRequest('https://app.test/api/case-notes/note-1', { body: '  Edited  ' }, 'PATCH'),
      mixIdParams('note-1'),
    )
    expect(ok.status).toBe(200)
    expect(notes.updateCaseNote).toHaveBeenCalledWith('user-1', 'note-1', 'Edited')

    notes.updateCaseNote.mockResolvedValue(null)
    const missing = await patchNote(
      jsonRequest('https://app.test/api/case-notes/foreign', { body: 'Edited' }, 'PATCH'),
      mixIdParams('foreign'),
    )
    expect(missing.status).toBe(404)
  })

  it('deletes only the caller own note', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const ok = await deleteNote(
      new NextRequest('https://app.test/api/case-notes/note-1', { method: 'DELETE' }),
      mixIdParams('note-1'),
    )
    expect(ok.status).toBe(200)
    expect(notes.deleteCaseNote).toHaveBeenCalledWith('user-1', 'note-1')

    notes.deleteCaseNote.mockResolvedValue(false)
    const missing = await deleteNote(
      new NextRequest('https://app.test/api/case-notes/foreign', { method: 'DELETE' }),
      mixIdParams('foreign'),
    )
    expect(missing.status).toBe(404)
  })

  it('rate-limits note editing and deletion before touching storage', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    rate.consumeRateLimit.mockResolvedValue(false)

    const patched = await patchNote(
      jsonRequest('https://app.test/api/case-notes/note-1', { body: 'Edited' }, 'PATCH'),
      mixIdParams('note-1'),
    )
    const deleted = await deleteNote(
      new NextRequest('https://app.test/api/case-notes/note-1', { method: 'DELETE' }),
      mixIdParams('note-1'),
    )

    expect(patched.status).toBe(429)
    expect(deleted.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'case-notes',
      key: 'user-1',
      windowSeconds: 60,
      max: 30,
    })
    expect(notes.updateCaseNote).not.toHaveBeenCalled()
    expect(notes.deleteCaseNote).not.toHaveBeenCalled()
  })
})

describe('GET and POST /api/support-tickets', () => {
  it('lists only the session user own tickets', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    tickets.listSupportTickets.mockResolvedValue([{ id: 'ticket-1', subject: 'Help' }])

    const response = await getTickets()

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    await expect(response.json()).resolves.toMatchObject({ tickets: [{ id: 'ticket-1' }] })
    expect(tickets.listSupportTickets).toHaveBeenCalledWith('user-1')
  })

  it('requires a session and rate-limits ticket creation', async () => {
    expect(
      (await postTicket(jsonRequest('https://app.test/api/support-tickets', {}))).status,
    ).toBe(401)

    session.getServerSession.mockResolvedValue({ user: USER })
    rate.consumeRateLimit.mockResolvedValue(false)
    const response = await postTicket(
      jsonRequest('https://app.test/api/support-tickets', {
        subject: 'Help',
        body: 'Question',
      }),
    )
    expect(response.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'support-tickets',
      key: 'user-1',
      windowSeconds: 3600,
      max: 5,
    })
    expect(tickets.createSupportTicket).not.toHaveBeenCalled()
  })

  it('refuses to share case data without explicit consent', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const response = await postTicket(
      jsonRequest('https://app.test/api/support-tickets', {
        subject: 'Help',
        body: 'Question',
        includeCase: true,
        mixId: 'mix-1',
        consent: false,
      }),
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: 'consent_required' })
    expect(mixes.findSavedMix).not.toHaveBeenCalled()
    expect(tickets.createSupportTicket).not.toHaveBeenCalled()
  })

  it('rejects a client-supplied shared snapshot outright', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const response = await postTicket(
      jsonRequest('https://app.test/api/support-tickets', {
        subject: 'Help',
        body: 'Question',
        includeCase: true,
        mixId: 'mix-1',
        consent: true,
        sharedCase: { label: 'Forged', requestedLoan: 1 },
      }),
    )

    expect(response.status).toBe(400)
    expect(tickets.createSupportTicket).not.toHaveBeenCalled()
  })

  it('re-checks ownership of the shared mix and answers 404 for a foreign one', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    mixes.findSavedMix.mockResolvedValue(null)

    const response = await postTicket(
      jsonRequest('https://app.test/api/support-tickets', {
        subject: 'Help',
        body: 'Question',
        includeCase: true,
        mixId: 'foreign',
        consent: true,
      }),
    )

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: 'not_found' })
    expect(tickets.createSupportTicket).not.toHaveBeenCalled()
  })

  it('rejects a shared case whose saved mix no longer computes', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    mixes.findSavedMix.mockResolvedValue({
      ...MIX,
      tracks: [
        {
          type: 'fixed',
          amountText: '0',
          yearsText: 'x',
          rateText: 'nope',
          method: 'spitzer',
        },
      ],
    })

    const response = await postTicket(
      jsonRequest('https://app.test/api/support-tickets', {
        subject: 'Help',
        body: 'Question',
        includeCase: true,
        mixId: 'mix-1',
        consent: true,
      }),
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: 'case_invalid' })
    expect(tickets.createSupportTicket).not.toHaveBeenCalled()
  })

  it('creates a general ticket with no case snapshot', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    notify.notifySupportTicket.mockResolvedValue(true)

    const response = await postTicket(
      jsonRequest('https://app.test/api/support-tickets', {
        subject: '  General  ',
        body: '  Hello  ',
        includeCase: false,
      }),
    )

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toMatchObject({ notified: true })
    expect(tickets.createSupportTicket).toHaveBeenCalledWith('user-1', {
      subject: 'General',
      body: 'Hello',
      sharedCase: null,
      sourceMixId: null,
    })
    expect(notify.notifySupportTicket).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ id: 'ticket-1' }),
      { name: 'Dana', email: 'dana@example.test' },
    )
  })

  it('builds the shared snapshot from the owned mix and reports mail delivery', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const response = await postTicket(
      jsonRequest('https://app.test/api/support-tickets', {
        subject: 'Help',
        body: 'Question',
        includeCase: true,
        mixId: 'mix-1',
        consent: true,
      }),
    )

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toMatchObject({ notified: false })
    const expected = toSharedCaseSnapshot(
      dealOverviewFromSavedMix({
        id: MIX.id,
        label: MIX.label,
        tracks: MIX.tracks,
        scenario: MIX.scenario,
      }),
    )
    expect(tickets.createSupportTicket).toHaveBeenCalledWith('user-1', {
      subject: 'Help',
      body: 'Question',
      sharedCase: expected,
      sourceMixId: 'mix-1',
    })

    // Mail not configured must not turn the stored ticket into a failure.
    notify.notifySupportTicket.mockResolvedValue(false)
    const savedOnly = await postTicket(
      jsonRequest('https://app.test/api/support-tickets', {
        subject: 'Help again',
        body: 'Question',
        includeCase: false,
      }),
    )
    expect(savedOnly.status).toBe(201)
    await expect(savedOnly.json()).resolves.toMatchObject({ notified: false })
  })
})

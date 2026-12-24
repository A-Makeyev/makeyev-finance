import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const repo = vi.hoisted(() => ({
  getFinancialProfile: vi.fn(),
  saveFinancialProfile: vi.fn(),
  deleteFinancialProfile: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))
const partnersRepo = vi.hoisted(() => ({
  syncInsuranceReminders: vi.fn(),
  clearInsuranceReminders: vi.fn(),
}))
const mortgageRepo = vi.hoisted(() => ({
  syncMortgageResetReminders: vi.fn(),
  clearMortgageResetReminders: vi.fn(),
}))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/profile/repo', () => repo)
vi.mock('@/server/partners/repo', () => partnersRepo)
vi.mock('@/server/alerts/mortgageRepo', () => mortgageRepo)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))

import {
  DELETE as deleteProfile,
  GET as getProfile,
  PUT as putProfile,
} from '@/app/api/financial-profile/route'
import { GET as exportProfile } from '@/app/api/financial-profile/export/route'

const USER = { id: 'user-1', name: 'Dana', email: 'dana@example.test', role: 'client' }

const ID = '33333333-3333-4333-8333-333333333333'

const INPUT = {
  mortgages: [
    {
      id: ID,
      label: 'Home mortgage',
      lender: 'Bank',
      trackType: 'fixed',
      balance: 900000,
      annualRatePercent: 4.5,
      monthlyPayment: 4500,
      resetDate: null,
      endDate: null,
      provenance: { asOfDate: '2026-12-01', lastVerifiedAt: null },
    },
  ],
  otherLoans: [],
  pensions: [],
  insurances: [],
  properties: [],
  incomes: [],
}

const SAVED = {
  ...INPUT,
  mortgages: [
    {
      ...INPUT.mortgages[0],
      provenance: { source: 'manual', asOfDate: '2026-12-01', lastVerifiedAt: null },
    },
  ],
  updatedAt: new Date('2026-12-22T10:00:00Z'),
}

function putRequest(body: unknown) {
  return new NextRequest('http://localhost/api/financial-profile', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  session.getServerSession.mockResolvedValue(null)
  rate.consumeRateLimit.mockResolvedValue(true)
  repo.getFinancialProfile.mockResolvedValue(null)
  repo.saveFinancialProfile.mockResolvedValue(SAVED)
  repo.deleteFinancialProfile.mockResolvedValue(true)
  partnersRepo.syncInsuranceReminders.mockResolvedValue(undefined)
  partnersRepo.clearInsuranceReminders.mockResolvedValue(0)
  mortgageRepo.syncMortgageResetReminders.mockResolvedValue(undefined)
  mortgageRepo.clearMortgageResetReminders.mockResolvedValue(0)
  audit.recordAuditEvent.mockResolvedValue(undefined)
})

describe('GET /api/financial-profile', () => {
  it('requires a session and never reads the repo when signed out', async () => {
    const response = await getProfile()
    expect(response.status).toBe(401)
    expect(repo.getFinancialProfile).not.toHaveBeenCalled()
  })

  it('returns the session user own profile with no-store caching', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    repo.getFinancialProfile.mockResolvedValue(SAVED)

    const response = await getProfile()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(repo.getFinancialProfile).toHaveBeenCalledWith('user-1')
    const body = await response.json()
    expect(body.profile.mortgages[0].label).toBe('Home mortgage')
  })

  it('returns a null profile when nothing was saved yet', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    const response = await getProfile()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ profile: null })
  })
})

describe('PUT /api/financial-profile', () => {
  it('requires a session', async () => {
    const response = await putProfile(putRequest(INPUT))
    expect(response.status).toBe(401)
    expect(repo.saveFinancialProfile).not.toHaveBeenCalled()
  })

  it('rejects invalid input without saving or auditing', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    const bad = { ...INPUT, mortgages: [{ ...INPUT.mortgages[0], balance: -5 }] }
    const response = await putProfile(putRequest(bad))
    expect(response.status).toBe(400)
    expect(repo.saveFinancialProfile).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
  })

  it('rejects a malformed JSON body', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    const response = await putProfile(
      new NextRequest('http://localhost/api/financial-profile', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: '{not-json',
      }),
    )
    expect(response.status).toBe(400)
    expect(repo.saveFinancialProfile).not.toHaveBeenCalled()
  })

  it('rate-limits saves per user', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    rate.consumeRateLimit.mockResolvedValue(false)
    const response = await putProfile(putRequest(INPUT))
    expect(response.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith(
      expect.objectContaining({ bucket: 'financial-profile', key: 'user-1' }),
    )
    expect(repo.saveFinancialProfile).not.toHaveBeenCalled()
  })

  it('saves under the session user id and audits counts without personal values', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    const response = await putProfile(putRequest(INPUT))
    expect(response.status).toBe(200)
    expect(repo.saveFinancialProfile).toHaveBeenCalledWith('user-1', expect.any(Object))
    expect(partnersRepo.syncInsuranceReminders).toHaveBeenCalledWith('user-1', SAVED.insurances)
    expect(mortgageRepo.syncMortgageResetReminders).toHaveBeenCalledWith(
      'user-1',
      SAVED.mortgages,
    )
    expect(repo.saveFinancialProfile.mock.calls[0][1].mortgages[0]).not.toHaveProperty(
      'provenance.source',
    )
    const body = await response.json()
    expect(body.profile.mortgages[0].provenance.source).toBe('manual')

    expect(audit.recordAuditEvent).toHaveBeenCalledTimes(1)
    const record = audit.recordAuditEvent.mock.calls[0][0]
    expect(record).toMatchObject({
      actorId: 'user-1',
      actorRole: 'client',
      action: 'profile.update',
      targetType: 'financial_profile',
      targetId: 'user-1',
      metadata: {
        mortgages: 1,
        otherLoans: 0,
        pensions: 0,
        insurances: 0,
        properties: 0,
        incomes: 0,
      },
    })
    expect(JSON.stringify(record.metadata)).not.toContain('Home mortgage')
    expect(JSON.stringify(record.metadata)).not.toContain('900000')
  })

  it('keeps the saved profile when the reminder sync fails and logs only the error name', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    partnersRepo.syncInsuranceReminders.mockRejectedValueOnce(
      new Error('sync failed for owner@example.test'),
    )
    mortgageRepo.syncMortgageResetReminders.mockRejectedValueOnce(
      new Error('mortgage sync failed for owner@example.test'),
    )
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const response = await putProfile(putRequest(INPUT))
      expect(response.status).toBe(200)
      expect(audit.recordAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'profile.update' }),
      )
      expect(mortgageRepo.syncMortgageResetReminders).toHaveBeenCalledWith(
        'user-1',
        SAVED.mortgages,
      )
      expect(errorLog.mock.calls.flat().join(' ')).not.toContain('owner@example.test')
    } finally {
      errorLog.mockRestore()
    }
  })
})

describe('DELETE /api/financial-profile', () => {
  it('requires a session', async () => {
    const response = await deleteProfile()
    expect(response.status).toBe(401)
    expect(repo.deleteFinancialProfile).not.toHaveBeenCalled()
  })

  it('deletes the session user profile and audits only when something was removed', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    let response = await deleteProfile()
    expect(response.status).toBe(200)
    expect(repo.deleteFinancialProfile).toHaveBeenCalledWith('user-1')
    expect(partnersRepo.clearInsuranceReminders).toHaveBeenCalledWith('user-1')
    expect(mortgageRepo.clearMortgageResetReminders).toHaveBeenCalledWith('user-1')
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'profile.delete', targetId: 'user-1' }),
    )

    audit.recordAuditEvent.mockClear()
    partnersRepo.clearInsuranceReminders.mockClear()
    mortgageRepo.clearMortgageResetReminders.mockClear()
    repo.deleteFinancialProfile.mockResolvedValue(false)
    response = await deleteProfile()
    expect(response.status).toBe(200)
    expect(partnersRepo.clearInsuranceReminders).not.toHaveBeenCalled()
    expect(mortgageRepo.clearMortgageResetReminders).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
  })
})

describe('GET /api/financial-profile/export', () => {
  it('requires a session', async () => {
    const response = await exportProfile()
    expect(response.status).toBe(401)
    expect(repo.getFinancialProfile).not.toHaveBeenCalled()
  })

  it('answers 404 when the caller has no profile', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    const response = await exportProfile()
    expect(response.status).toBe(404)
  })

  it('returns only the caller profile as a no-store JSON attachment', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    repo.getFinancialProfile.mockResolvedValue(SAVED)
    const response = await exportProfile()
    expect(response.status).toBe(200)
    expect(repo.getFinancialProfile).toHaveBeenCalledWith('user-1')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('content-disposition')).toContain('attachment')
    expect(response.headers.get('content-disposition')).toContain('financial-profile.json')
    const body = await response.json()
    expect(body.exportedAt).toEqual(expect.any(String))
    expect(body.profile.mortgages).toHaveLength(1)
    expect(body.profile.mortgages[0].provenance.source).toBe('manual')
  })
})

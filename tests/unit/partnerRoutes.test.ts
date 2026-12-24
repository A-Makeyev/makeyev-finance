import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const repo = vi.hoisted(() => ({
  listEnabledPartners: vi.fn(),
  listAllPartners: vi.fn(),
  getPartner: vi.fn(),
  createPartner: vi.fn(),
  updatePartner: vi.fn(),
  deletePartner: vi.fn(),
  createReferral: vi.fn(),
  listReferralsForUser: vi.fn(),
  listAllReferrals: vi.fn(),
  getReferral: vi.fn(),
  updateReferralStatus: vi.fn(),
  withdrawReferral: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/partners/repo', () => repo)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))

import { GET as getPartners, POST as createPartnerRoute } from '@/app/api/partners/route'
import { GET as getAdminPartners } from '@/app/api/partners/admin/route'
import {
  DELETE as deletePartnerRoute,
  PATCH as patchPartnerRoute,
} from '@/app/api/partners/[id]/route'
import {
  GET as getReferrals,
  POST as createReferralRoute,
} from '@/app/api/partner-referrals/route'
import {
  DELETE as withdrawReferralRoute,
  GET as getReferralRoute,
  PATCH as patchReferralRoute,
} from '@/app/api/partner-referrals/[id]/route'

const CLIENT = { id: 'client-1', name: 'Dana', email: 'dana@example.test', role: 'client' }
const OTHER_CLIENT = { id: 'client-2', name: 'Other', email: 'other@example.test', role: 'client' }
const ADVISOR = { id: 'advisor-1', name: 'Avi', email: 'avi@example.test', role: 'advisor' }
const ADMIN = { id: 'admin-1', name: 'Admin', email: 'admin@example.test', role: 'admin' }

const PARTNER_ID = '11111111-1111-4111-8111-111111111111'
const MISSING_ID = '22222222-2222-4222-8222-222222222222'
const REFERRAL_ID = '33333333-3333-4333-8333-333333333333'

function jsonRequest(url: string, body: unknown, method = 'POST') {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const idParams = (id: string) => ({ params: Promise.resolve({ id }) })

const PARTNER = {
  id: PARTNER_ID,
  name: 'Dana Law',
  category: 'mortgage_lawyer',
  serviceRegion: 'Tel Aviv',
  specialty: 'Mortgage refinancing',
  contactEmail: 'office@example.test',
  phone: '+972 3 123 4567',
  website: 'https://example.test',
  affiliate: true,
  affiliateTerms: 'Referral fee of 1% paid by the provider.',
  internalNotes: 'Private admin note',
  enabled: true,
  createdAt: new Date('2026-12-01T10:00:00.000Z'),
  updatedAt: new Date('2026-12-02T10:00:00.000Z'),
}

const PARTNER_INPUT = {
  name: 'Dana Law',
  category: 'mortgage_lawyer',
  serviceRegion: 'Tel Aviv',
  specialty: 'Mortgage refinancing',
  contactEmail: 'office@example.test',
  phone: '+972 3 123 4567',
  website: 'https://example.test',
  affiliate: true,
  affiliateTerms: 'Referral fee of 1% paid by the provider.',
  internalNotes: 'Private admin note',
  enabled: true,
}

const REFERRAL = {
  id: REFERRAL_ID,
  userId: CLIENT.id,
  partnerId: PARTNER_ID,
  partnerName: PARTNER.name,
  partnerCategory: PARTNER.category,
  partnerAffiliate: PARTNER.affiliate,
  partnerAffiliateTerms: PARTNER.affiliateTerms,
  contactEmail: 'client@example.test',
  phone: '+972 50 123 4567',
  note: 'Please call in the morning',
  consentAt: new Date('2026-12-10T10:00:00.000Z'),
  status: 'requested',
  withdrawnAt: null,
  history: [{ status: 'requested', at: new Date('2026-12-10T10:00:00.000Z'), by: 'client' }],
  createdAt: new Date('2026-12-10T10:00:00.000Z'),
  updatedAt: new Date('2026-12-10T10:00:00.000Z'),
}

beforeEach(() => {
  vi.clearAllMocks()
  session.getServerSession.mockResolvedValue(null)
  rate.consumeRateLimit.mockResolvedValue(true)
  audit.recordAuditEvent.mockResolvedValue(undefined)
  repo.listEnabledPartners.mockResolvedValue([PARTNER])
  repo.listAllPartners.mockResolvedValue([PARTNER])
  repo.getPartner.mockResolvedValue(PARTNER)
  repo.createPartner.mockResolvedValue(PARTNER)
  repo.updatePartner.mockResolvedValue({ ok: true, partner: PARTNER })
  repo.deletePartner.mockResolvedValue(true)
  repo.createReferral.mockResolvedValue({ ok: true, referral: REFERRAL })
  repo.listReferralsForUser.mockResolvedValue([REFERRAL])
  repo.listAllReferrals.mockResolvedValue([REFERRAL])
  repo.getReferral.mockResolvedValue(REFERRAL)
  repo.updateReferralStatus.mockResolvedValue({ ok: true, referral: REFERRAL })
  repo.withdrawReferral.mockResolvedValue({ ok: true, referral: REFERRAL, changed: true })
})

describe('signed-out requests', () => {
  it('rejects every partner and referral endpoint without touching the repo', async () => {
    const getReq = () => new Request('http://localhost/api/partners')
    const postReq = () => jsonRequest('http://localhost/api/partners', PARTNER_INPUT)
    const patchReq = () => jsonRequest('http://localhost/api/x', { name: 'X' }, 'PATCH')
    const deleteReq = () => new Request('http://localhost/api/x', { method: 'DELETE' })

    expect((await getPartners()).status).toBe(401)
    expect((await createPartnerRoute(postReq())).status).toBe(401)
    expect((await getAdminPartners()).status).toBe(401)
    expect((await patchPartnerRoute(patchReq(), idParams(PARTNER_ID))).status).toBe(401)
    expect((await deletePartnerRoute(deleteReq(), idParams(PARTNER_ID))).status).toBe(401)
    expect((await getReferrals(getReq())).status).toBe(401)
    expect(
      (await createReferralRoute(jsonRequest('http://localhost/api/partner-referrals', {}))).status,
    ).toBe(401)
    expect((await getReferralRoute(getReq(), idParams(REFERRAL_ID))).status).toBe(401)
    expect((await patchReferralRoute(patchReq(), idParams(REFERRAL_ID))).status).toBe(401)
    expect((await withdrawReferralRoute(deleteReq(), idParams(REFERRAL_ID))).status).toBe(401)

    expect(repo.listEnabledPartners).not.toHaveBeenCalled()
    expect(repo.createPartner).not.toHaveBeenCalled()
    expect(repo.createReferral).not.toHaveBeenCalled()
    expect(repo.withdrawReferral).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
  })
})

describe('partner directory routes', () => {
  it('lets any signed-in role list enabled partners without internal notes or timestamps', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    const response = await getPartners()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const body = await response.json()
    expect(body.partners).toHaveLength(1)
    expect(body.partners[0]).toMatchObject({
      id: PARTNER_ID,
      name: 'Dana Law',
      affiliate: true,
      affiliateTerms: PARTNER.affiliateTerms,
      enabled: true,
    })
    expect(body.partners[0]).not.toHaveProperty('internalNotes')
    expect(body.partners[0]).not.toHaveProperty('createdAt')
    expect(body.partners[0]).not.toHaveProperty('updatedAt')
    expect(JSON.stringify(body)).not.toContain('Private admin note')
    expect(JSON.stringify(body)).not.toContain('commission')
  })

  it('blocks non-admins from reading the admin list and writing records', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    expect((await getAdminPartners()).status).toBe(403)

    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    expect(
      (
        await createPartnerRoute(
          jsonRequest('http://localhost/api/partners', PARTNER_INPUT),
        )
      ).status,
    ).toBe(403)
    expect(
      (await patchPartnerRoute(jsonRequest('http://localhost/x', { name: 'X' }, 'PATCH'), idParams(PARTNER_ID)))
        .status,
    ).toBe(403)
    expect(
      (await deletePartnerRoute(new Request('http://localhost/x', { method: 'DELETE' }), idParams(PARTNER_ID)))
        .status,
    ).toBe(403)
    expect(repo.createPartner).not.toHaveBeenCalled()
    expect(repo.listAllPartners).not.toHaveBeenCalled()
  })

  it('lets an admin read the full directory including internal notes', async () => {
    session.getServerSession.mockResolvedValue({ user: ADMIN })
    const response = await getAdminPartners()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const body = await response.json()
    expect(body.partners[0].internalNotes).toBe('Private admin note')
    expect(body.partners[0].createdAt).toBe(PARTNER.createdAt.toISOString())
  })

  it('creates a partner for an admin, audits only safe flags, and rejects bad input', async () => {
    session.getServerSession.mockResolvedValue({ user: ADMIN })

    const bad = await createPartnerRoute(
      jsonRequest('http://localhost/api/partners', { ...PARTNER_INPUT, commissionPercent: 10 }),
    )
    expect(bad.status).toBe(400)
    expect(repo.createPartner).not.toHaveBeenCalled()

    const noTerms = await createPartnerRoute(
      jsonRequest('http://localhost/api/partners', { ...PARTNER_INPUT, affiliateTerms: '' }),
    )
    expect(noTerms.status).toBe(400)
    expect(repo.createPartner).not.toHaveBeenCalled()

    const response = await createPartnerRoute(
      jsonRequest('http://localhost/api/partners', PARTNER_INPUT),
    )
    expect(response.status).toBe(201)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(repo.createPartner).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Dana Law',
        category: 'mortgage_lawyer',
        contactEmail: 'office@example.test',
        affiliate: true,
      }),
    )

    expect(audit.recordAuditEvent).toHaveBeenCalledTimes(1)
    const record = audit.recordAuditEvent.mock.calls[0][0]
    expect(record).toMatchObject({
      actorId: ADMIN.id,
      actorRole: 'admin',
      action: 'partner.create',
      targetType: 'partner',
      targetId: PARTNER_ID,
      metadata: { category: 'mortgage_lawyer', affiliate: true, enabled: true },
    })
    const serialized = JSON.stringify(record)
    expect(serialized).not.toContain('Dana Law')
    expect(serialized).not.toContain('office@example.test')
    expect(serialized).not.toContain('+972')
    expect(serialized).not.toContain('Referral fee')
    expect(serialized).not.toContain('Private admin note')
  })

  it('rate-limits partner writes per admin', async () => {
    session.getServerSession.mockResolvedValue({ user: ADMIN })
    rate.consumeRateLimit.mockResolvedValue(false)
    const response = await createPartnerRoute(
      jsonRequest('http://localhost/api/partners', PARTNER_INPUT),
    )
    expect(response.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith(
      expect.objectContaining({ bucket: 'partners-admin', key: ADMIN.id }),
    )
    expect(repo.createPartner).not.toHaveBeenCalled()
  })

  it('validates id and body on partner updates and maps repo outcomes', async () => {
    session.getServerSession.mockResolvedValue({ user: ADMIN })

    expect(
      (await patchPartnerRoute(jsonRequest('http://localhost/x', { name: 'X' }, 'PATCH'), idParams('not-a-uuid')))
        .status,
    ).toBe(404)

    const empty = await patchPartnerRoute(
      jsonRequest('http://localhost/x', {}, 'PATCH'),
      idParams(PARTNER_ID),
    )
    expect(empty.status).toBe(400)

    repo.updatePartner.mockResolvedValueOnce({ ok: false, reason: 'not_found' })
    expect(
      (await patchPartnerRoute(jsonRequest('http://localhost/x', { name: 'X' }, 'PATCH'), idParams(PARTNER_ID)))
        .status,
    ).toBe(404)

    repo.updatePartner.mockResolvedValueOnce({ ok: false, reason: 'invalid' })
    expect(
      (await patchPartnerRoute(jsonRequest('http://localhost/x', { affiliateTerms: null }, 'PATCH'), idParams(PARTNER_ID)))
        .status,
    ).toBe(400)
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()

    const response = await patchPartnerRoute(
      jsonRequest('http://localhost/x', { enabled: false }, 'PATCH'),
      idParams(PARTNER_ID),
    )
    expect(response.status).toBe(200)
    expect(repo.updatePartner).toHaveBeenLastCalledWith(PARTNER_ID, { enabled: false })
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'partner.update',
        targetId: PARTNER_ID,
        metadata: { category: 'mortgage_lawyer', affiliate: true, enabled: true },
      }),
    )
  })

  it('deletes partner records only when they exist and validates the id', async () => {
    session.getServerSession.mockResolvedValue({ user: ADMIN })
    const del = () => new Request('http://localhost/x', { method: 'DELETE' })

    expect((await deletePartnerRoute(del(), idParams('bad-id'))).status).toBe(404)

    repo.getPartner.mockResolvedValueOnce(null)
    expect((await deletePartnerRoute(del(), idParams(MISSING_ID))).status).toBe(404)
    expect(repo.deletePartner).not.toHaveBeenCalled()

    repo.deletePartner.mockResolvedValueOnce(false)
    expect((await deletePartnerRoute(del(), idParams(PARTNER_ID))).status).toBe(404)
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()

    const response = await deletePartnerRoute(del(), idParams(PARTNER_ID))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'partner.delete',
        targetId: PARTNER_ID,
        metadata: { category: 'mortgage_lawyer', affiliate: true },
      }),
    )
  })
})

describe('partner referral routes', () => {
  it('creates a referral only with explicit consent and audits no personal fields', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    const input = {
      partnerId: PARTNER_ID,
      consent: true,
      contactEmail: 'client@example.test',
      phone: '+972 50 123 4567',
      note: 'Please call in the morning',
    }

    const noConsent = await createReferralRoute(
      jsonRequest('http://localhost/api/partner-referrals', { ...input, consent: false }),
    )
    expect(noConsent.status).toBe(400)
    expect(await noConsent.json()).toEqual({ error: 'consent_required' })
    expect(repo.createReferral).not.toHaveBeenCalled()

    const invalid = await createReferralRoute(
      jsonRequest('http://localhost/api/partner-referrals', { ...input, partnerId: 'nope' }),
    )
    expect(invalid.status).toBe(400)

    const response = await createReferralRoute(
      jsonRequest('http://localhost/api/partner-referrals', input),
    )
    expect(response.status).toBe(201)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(repo.createReferral).toHaveBeenCalledWith(CLIENT.id, {
      partnerId: PARTNER_ID,
      contactEmail: 'client@example.test',
      phone: '+972 50 123 4567',
      note: 'Please call in the morning',
    })

    expect(audit.recordAuditEvent).toHaveBeenCalledTimes(1)
    const record = audit.recordAuditEvent.mock.calls[0][0]
    expect(record).toMatchObject({
      actorId: CLIENT.id,
      action: 'partner.referral.create',
      targetType: 'partner_referral',
      targetId: REFERRAL_ID,
      metadata: {
        partnerId: PARTNER_ID,
        category: 'mortgage_lawyer',
        affiliate: true,
        status: 'requested',
      },
    })
    const serialized = JSON.stringify(record)
    expect(serialized).not.toContain('client@example.test')
    expect(serialized).not.toContain('+972')
    expect(serialized).not.toContain('Please call')
    expect(serialized).not.toContain('Dana Law')
  })

  it('returns 404 when the requested partner is not available and rate-limits requests', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    const input = {
      partnerId: PARTNER_ID,
      consent: true,
      contactEmail: 'client@example.test',
    }

    repo.createReferral.mockResolvedValueOnce({ ok: false, reason: 'partner_not_found' })
    const missing = await createReferralRoute(
      jsonRequest('http://localhost/api/partner-referrals', input),
    )
    expect(missing.status).toBe(404)
    expect(await missing.json()).toEqual({ error: 'partner_not_found' })
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()

    rate.consumeRateLimit.mockResolvedValueOnce(false)
    const limited = await createReferralRoute(
      jsonRequest('http://localhost/api/partner-referrals', input),
    )
    expect(limited.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith(
      expect.objectContaining({ bucket: 'partner-referrals', key: CLIENT.id }),
    )
  })

  it('lists only the caller own referrals unless an admin asks for the full queue', async () => {
    const clientReq = () => new Request('http://localhost/api/partner-referrals?scope=all')

    session.getServerSession.mockResolvedValue({ user: CLIENT })
    let response = await getReferrals(clientReq())
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(repo.listReferralsForUser).toHaveBeenCalledWith(CLIENT.id)
    expect(repo.listAllReferrals).not.toHaveBeenCalled()

    session.getServerSession.mockResolvedValue({ user: ADMIN })
    repo.listReferralsForUser.mockClear()
    repo.listAllReferrals.mockClear()

    response = await getReferrals(clientReq())
    expect(response.status).toBe(200)
    expect(repo.listAllReferrals).toHaveBeenCalledTimes(1)
    expect(repo.listReferralsForUser).not.toHaveBeenCalled()

    response = await getReferrals(new Request('http://localhost/api/partner-referrals'))
    expect(response.status).toBe(200)
    expect(repo.listReferralsForUser).toHaveBeenCalledWith(ADMIN.id)
  })

  it('returns a referral only to its owner or an admin, with 404 for foreign ids', async () => {
    const getReq = () => new Request('http://localhost/api/partner-referrals/x')

    session.getServerSession.mockResolvedValue({ user: CLIENT })
    expect((await getReferralRoute(getReq(), idParams('bad-id'))).status).toBe(404)

    expect((await getReferralRoute(getReq(), idParams(REFERRAL_ID))).status).toBe(200)

    repo.getReferral.mockResolvedValueOnce(null)
    expect((await getReferralRoute(getReq(), idParams(MISSING_ID))).status).toBe(404)

    session.getServerSession.mockResolvedValue({ user: OTHER_CLIENT })
    expect((await getReferralRoute(getReq(), idParams(REFERRAL_ID))).status).toBe(404)

    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    expect((await getReferralRoute(getReq(), idParams(REFERRAL_ID))).status).toBe(404)

    session.getServerSession.mockResolvedValue({ user: ADMIN })
    expect((await getReferralRoute(getReq(), idParams(REFERRAL_ID))).status).toBe(200)
  })

  it('lets only admins move referral status and maps withdrawn or conflict outcomes', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    expect(
      (
        await patchReferralRoute(
          jsonRequest('http://localhost/x', { status: 'contacted' }, 'PATCH'),
          idParams(REFERRAL_ID),
        )
      ).status,
    ).toBe(403)

    session.getServerSession.mockResolvedValue({ user: ADMIN })
    expect(
      (
        await patchReferralRoute(
          jsonRequest('http://localhost/x', { status: 'contacted' }, 'PATCH'),
          idParams('bad-id'),
        )
      ).status,
    ).toBe(404)
    expect(
      (
        await patchReferralRoute(
          jsonRequest('http://localhost/x', { status: 'withdrawn' }, 'PATCH'),
          idParams(REFERRAL_ID),
        )
      ).status,
    ).toBe(400)

    repo.updateReferralStatus.mockResolvedValueOnce({ ok: false, reason: 'not_found' })
    expect(
      (
        await patchReferralRoute(
          jsonRequest('http://localhost/x', { status: 'contacted' }, 'PATCH'),
          idParams(REFERRAL_ID),
        )
      ).status,
    ).toBe(404)

    repo.updateReferralStatus.mockResolvedValueOnce({ ok: false, reason: 'withdrawn' })
    expect(
      (
        await patchReferralRoute(
          jsonRequest('http://localhost/x', { status: 'closed' }, 'PATCH'),
          idParams(REFERRAL_ID),
        )
      ).status,
    ).toBe(409)

    repo.updateReferralStatus.mockResolvedValueOnce({ ok: false, reason: 'conflict' })
    expect(
      (
        await patchReferralRoute(
          jsonRequest('http://localhost/x', { status: 'closed' }, 'PATCH'),
          idParams(REFERRAL_ID),
        )
      ).status,
    ).toBe(409)
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()

    const response = await patchReferralRoute(
      jsonRequest('http://localhost/x', { status: 'contacted' }, 'PATCH'),
      idParams(REFERRAL_ID),
    )
    expect(response.status).toBe(200)
    expect(repo.updateReferralStatus).toHaveBeenLastCalledWith(REFERRAL_ID, 'contacted')
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'partner.referral.update',
        targetId: REFERRAL_ID,
        metadata: { status: 'requested', partnerId: PARTNER_ID },
      }),
    )
  })

  it('lets the owner withdraw consent, skips audit when unchanged, and rate-limits', async () => {
    const del = () => new Request('http://localhost/x', { method: 'DELETE' })

    session.getServerSession.mockResolvedValue({ user: CLIENT })
    expect((await withdrawReferralRoute(del(), idParams('bad-id'))).status).toBe(404)

    repo.withdrawReferral.mockResolvedValueOnce({ ok: false, reason: 'not_found' })
    expect((await withdrawReferralRoute(del(), idParams(MISSING_ID))).status).toBe(404)
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()

    const response = await withdrawReferralRoute(del(), idParams(REFERRAL_ID))
    expect(response.status).toBe(200)
    expect(repo.withdrawReferral).toHaveBeenLastCalledWith(CLIENT.id, REFERRAL_ID)
    expect(await response.json()).toEqual({
      referral: JSON.parse(JSON.stringify(REFERRAL)),
      changed: true,
    })
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'partner.referral.withdraw',
        targetType: 'partner_referral',
        targetId: REFERRAL_ID,
        metadata: { status: 'requested' },
      }),
    )
    const serialized = JSON.stringify(audit.recordAuditEvent.mock.calls[0][0])
    expect(serialized).not.toContain('client@example.test')
    expect(serialized).not.toContain('Please call')

    audit.recordAuditEvent.mockClear()
    repo.withdrawReferral.mockResolvedValueOnce({ ok: true, referral: REFERRAL, changed: false })
    expect((await withdrawReferralRoute(del(), idParams(REFERRAL_ID))).status).toBe(200)
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()

    rate.consumeRateLimit.mockResolvedValueOnce(false)
    expect((await withdrawReferralRoute(del(), idParams(REFERRAL_ID))).status).toBe(429)
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const repo = vi.hoisted(() => ({
  listRateSubscriptions: vi.fn(),
  subscribeToRateAlerts: vi.fn(),
  unsubscribeRateSubscription: vi.fn(),
  unsubscribeRateSubscriptionByToken: vi.fn(),
  getOrCreateAlertPreference: vi.fn(),
  updateAlertPreference: vi.fn(),
  unsubscribeOfferExpiryByToken: vi.fn(),
  unsubscribeMortgageResetReminderByToken: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))
const notifications = vi.hoisted(() => ({
  notifyRateSubscriptions: vi.fn(),
  notifyMortgageResetReminders: vi.fn(),
}))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/alerts/repo', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...repo,
}))
vi.mock('@/server/alerts/mortgageRepo', () => ({
  unsubscribeMortgageResetReminderByToken: repo.unsubscribeMortgageResetReminderByToken,
}))
vi.mock('@/server/notifications/rateSubscriptions', () => ({
  notifyRateSubscriptions: notifications.notifyRateSubscriptions,
}))
vi.mock('@/server/notifications/mortgageReminders', () => ({
  notifyMortgageResetReminders: notifications.notifyMortgageResetReminders,
}))
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))

import {
  GET as getSubscriptions,
  POST as postSubscription,
} from '@/app/api/rate-subscriptions/route'
import { DELETE as deleteSubscription } from '@/app/api/rate-subscriptions/[id]/route'
import { GET as unsubscribeRate } from '@/app/api/rate-subscriptions/unsubscribe/route'
import {
  GET as getPreferences,
  PUT as putPreferences,
} from '@/app/api/alert-preferences/route'
import { GET as unsubscribeOffer } from '@/app/api/rate-alerts/unsubscribe/route'
import { GET as unsubscribeMortgage } from '@/app/api/mortgage-reminders/unsubscribe/route'
import {
  POST as cronRateSubscriptions,
} from '@/app/api/cron/rate-subscriptions/route'
import {
  POST as cronMortgageReminders,
} from '@/app/api/cron/mortgage-reminders/route'

const USER = { id: 'user-1', name: 'Dana', email: 'dana@example.test', role: 'client' }
const SUB_ID = '11111111-1111-4111-8111-111111111111'

const SUBSCRIPTION = {
  id: SUB_ID,
  userId: USER.id,
  watchKey: 'average_indexed:over25',
  source: 'average_indexed',
  bucket: 'over25',
  thresholdPp: 0.25,
  frequency: 'immediate',
  locale: 'en',
  status: 'active',
  consentAt: new Date('2026-12-01T10:00:00.000Z'),
  unsubscribeToken: 'secret-token',
  unsubscribedAt: null,
  lastDigestDate: null,
  createdAt: new Date('2026-12-01T10:00:00.000Z'),
  updatedAt: new Date('2026-12-01T10:00:00.000Z'),
}

const PREFERENCE = {
  userId: USER.id,
  offerExpiryEmails: true,
  locale: 'en',
  unsubscribeToken: 'pref-token',
  unsubscribedAt: null,
  createdAt: new Date('2026-12-01T10:00:00.000Z'),
  updatedAt: new Date('2026-12-01T10:00:00.000Z'),
}

const INPUT = {
  source: 'average_indexed',
  bucket: 'over25',
  thresholdPp: 0.25,
  frequency: 'immediate',
  locale: 'en',
  consent: true,
}

function jsonRequest(url: string, body: unknown, method = 'POST') {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const idParams = (id: string) => ({ params: Promise.resolve({ id }) })

function getRequest(url: string) {
  return new NextRequest(url)
}

beforeEach(() => {
  vi.clearAllMocks()
  session.getServerSession.mockResolvedValue(null)
  rate.consumeRateLimit.mockResolvedValue(true)
  audit.recordAuditEvent.mockResolvedValue(undefined)
  repo.listRateSubscriptions.mockResolvedValue([SUBSCRIPTION])
  repo.subscribeToRateAlerts.mockResolvedValue({
    ok: true,
    subscription: SUBSCRIPTION,
    created: true,
  })
  repo.unsubscribeRateSubscription.mockResolvedValue({
    subscription: { ...SUBSCRIPTION, status: 'unsubscribed' },
    changed: true,
  })
  repo.unsubscribeRateSubscriptionByToken.mockResolvedValue({
    locale: 'en',
    changed: true,
    id: SUB_ID,
    userId: USER.id,
  })
  repo.getOrCreateAlertPreference.mockResolvedValue(PREFERENCE)
  repo.updateAlertPreference.mockResolvedValue(PREFERENCE)
  repo.unsubscribeOfferExpiryByToken.mockResolvedValue({
    locale: 'en',
    changed: true,
    id: USER.id,
    userId: USER.id,
  })
  repo.unsubscribeMortgageResetReminderByToken.mockResolvedValue({
    locale: 'he',
    changed: true,
    id: 'reminder-1',
  })
  notifications.notifyRateSubscriptions.mockResolvedValue({
    detected: 1,
    alerts: 2,
    sent: 2,
    failed: 0,
    skipped: 0,
    messages: 1,
  })
  notifications.notifyMortgageResetReminders.mockResolvedValue({
    reminders: 1,
    sent: 1,
    failed: 0,
    skipped: 0,
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('signed-out alert requests', () => {
  it('rejects subscription and preference endpoints without touching the repo', async () => {
    expect((await getSubscriptions()).status).toBe(401)
    expect(
      (await postSubscription(jsonRequest('http://localhost/api/rate-subscriptions', INPUT))).status,
    ).toBe(401)
    expect(
      (await deleteSubscription(
        new Request('http://localhost/api/x', { method: 'DELETE' }),
        idParams(SUB_ID),
      )).status,
    ).toBe(401)
    expect((await getPreferences()).status).toBe(401)
    expect(
      (await putPreferences(
        jsonRequest('http://localhost/api/alert-preferences', { offerExpiryEmails: false }, 'PUT'),
      )).status,
    ).toBe(401)

    expect(repo.listRateSubscriptions).not.toHaveBeenCalled()
    expect(repo.subscribeToRateAlerts).not.toHaveBeenCalled()
    expect(repo.unsubscribeRateSubscription).not.toHaveBeenCalled()
    expect(repo.getOrCreateAlertPreference).not.toHaveBeenCalled()
    expect(repo.updateAlertPreference).not.toHaveBeenCalled()
  })
})

describe('rate subscription routes', () => {
  it('lists only public subscription fields for the session user', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    const response = await getSubscriptions()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(repo.listRateSubscriptions).toHaveBeenCalledWith(USER.id)
    const body = (await response.json()) as { subscriptions: Array<Record<string, unknown>> }
    expect(body.subscriptions).toHaveLength(1)
    expect(body.subscriptions[0]).toMatchObject({
      id: SUB_ID,
      source: 'average_indexed',
      bucket: 'over25',
      thresholdPp: 0.25,
      status: 'active',
    })
    expect(body.subscriptions[0]).not.toHaveProperty('userId')
    expect(body.subscriptions[0]).not.toHaveProperty('unsubscribeToken')
  })

  it('requires explicit consent, rejects invalid input and tells the truth about limits', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const noConsent = await postSubscription(
      jsonRequest('http://localhost/api/rate-subscriptions', { ...INPUT, consent: false }),
    )
    expect(noConsent.status).toBe(400)
    expect(await noConsent.json()).toEqual({ error: 'consent_required' })

    for (const invalid of [
      { ...INPUT, source: 'unknown' },
      { ...INPUT, source: 'prime', bucket: 'over25' },
      { ...INPUT, source: 'average_indexed', bucket: 'upTo1' },
      { ...INPUT, thresholdPp: 21 },
      { ...INPUT, thresholdPp: 0.001 },
      { ...INPUT, frequency: 'weekly' },
      { ...INPUT, locale: 'fr' },
      { ...INPUT, extra: true },
    ]) {
      const response = await postSubscription(
        jsonRequest('http://localhost/api/rate-subscriptions', invalid),
      )
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ error: 'invalid' })
    }
    expect(repo.subscribeToRateAlerts).not.toHaveBeenCalled()

    rate.consumeRateLimit.mockResolvedValueOnce(false)
    const limited = await postSubscription(
      jsonRequest('http://localhost/api/rate-subscriptions', INPUT),
    )
    expect(limited.status).toBe(429)
    expect(await limited.json()).toEqual({ error: 'rate_limited' })

    repo.subscribeToRateAlerts.mockResolvedValueOnce({ ok: false, reason: 'limit' })
    const capped = await postSubscription(
      jsonRequest('http://localhost/api/rate-subscriptions', INPUT),
    )
    expect(capped.status).toBe(409)
    expect(await capped.json()).toEqual({ error: 'limit_reached' })
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
  })

  it('subscribes under the session user, audits ids only and returns 201 for a new row', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    const response = await postSubscription(
      jsonRequest('http://localhost/api/rate-subscriptions', INPUT),
    )
    expect(response.status).toBe(201)
    expect(repo.subscribeToRateAlerts).toHaveBeenCalledWith(USER.id, INPUT)
    const record = audit.recordAuditEvent.mock.calls[0][0] as {
      action: string
      targetId: string
      metadata: Record<string, unknown>
    }
    expect(record.action).toBe('alerts.subscription.subscribe')
    expect(record.targetId).toBe(SUB_ID)
    expect(record.metadata).toEqual({
      source: 'average_indexed',
      bucket: 'over25',
      frequency: 'immediate',
      thresholdPp: 0.25,
      status: 'active',
    })
    expect(JSON.stringify(record)).not.toContain('secret-token')
    expect(JSON.stringify(record)).not.toContain('dana@example.test')

    repo.subscribeToRateAlerts.mockResolvedValueOnce({
      ok: true,
      subscription: SUBSCRIPTION,
      created: false,
    })
    const repeat = await postSubscription(
      jsonRequest('http://localhost/api/rate-subscriptions', INPUT),
    )
    expect(repeat.status).toBe(200)
  })

  it('unsubscribes only the caller own row and never another account id', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    const badId = await deleteSubscription(
      new Request('http://localhost/api/x', { method: 'DELETE' }),
      idParams('not-a-uuid'),
    )
    expect(badId.status).toBe(404)

    repo.unsubscribeRateSubscription.mockResolvedValueOnce(null)
    const missing = await deleteSubscription(
      new Request('http://localhost/api/x', { method: 'DELETE' }),
      idParams(SUB_ID),
    )
    expect(missing.status).toBe(404)

    const response = await deleteSubscription(
      new Request('http://localhost/api/x', { method: 'DELETE' }),
      idParams(SUB_ID),
    )
    expect(response.status).toBe(200)
    expect(repo.unsubscribeRateSubscription).toHaveBeenCalledWith(USER.id, SUB_ID)
    const body = (await response.json()) as { subscription: Record<string, unknown> }
    expect(body.subscription.status).toBe('unsubscribed')
    expect(body.subscription).not.toHaveProperty('unsubscribeToken')
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'alerts.subscription.unsubscribe',
        targetId: SUB_ID,
        metadata: { status: 'unsubscribed' },
      }),
    )
  })
})

describe('alert preference routes', () => {
  it('reads and updates the session user preference without exposing its token', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const get = await getPreferences()
    expect(get.status).toBe(200)
    expect(repo.getOrCreateAlertPreference).toHaveBeenCalledWith(USER.id)
    const getBody = (await get.json()) as { preferences: Record<string, unknown> }
    expect(getBody.preferences).toEqual({
      offerExpiryEmails: true,
      updatedAt: '2026-12-01T10:00:00.000Z',
    })
    expect(getBody.preferences).not.toHaveProperty('unsubscribeToken')

    const bad = await putPreferences(
      jsonRequest('http://localhost/api/alert-preferences', { offerExpiryEmails: 'yes' }, 'PUT'),
    )
    expect(bad.status).toBe(400)
    const unknownKey = await putPreferences(
      jsonRequest(
        'http://localhost/api/alert-preferences',
        { offerExpiryEmails: false, extra: 1 },
        'PUT',
      ),
    )
    expect(unknownKey.status).toBe(400)

    rate.consumeRateLimit.mockResolvedValueOnce(false)
    expect(
      (
        await putPreferences(
          jsonRequest('http://localhost/api/alert-preferences', { offerExpiryEmails: false }, 'PUT'),
        )
      ).status,
    ).toBe(429)

    repo.updateAlertPreference.mockResolvedValueOnce({
      ...PREFERENCE,
      offerExpiryEmails: false,
      unsubscribedAt: new Date('2026-12-02T10:00:00.000Z'),
    })
    const put = await putPreferences(
      jsonRequest('http://localhost/api/alert-preferences', { offerExpiryEmails: false }, 'PUT'),
    )
    expect(put.status).toBe(200)
    expect(repo.updateAlertPreference).toHaveBeenCalledWith(USER.id, false)
    expect(await put.json()).toMatchObject({
      preferences: { offerExpiryEmails: false },
    })
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'alerts.preferences.update',
        metadata: { offerExpiryEnabled: false },
      }),
    )
  })
})

describe('one-click unsubscribe links', () => {
  it('redirects rate subscription tokens to the profile in the subscription locale', async () => {
    const response = await unsubscribeRate(
      getRequest(`http://localhost/api/rate-subscriptions/unsubscribe?token=t1`),
    )
    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe(
      'http://localhost/en/profile?alerts=rate-unsubscribed#profile-alerts',
    )
    expect(repo.unsubscribeRateSubscriptionByToken).toHaveBeenCalledWith('t1')
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'alerts.subscription.unsubscribe',
        actorId: null,
        metadata: { status: 'unsubscribed', via: 'email_link' },
      }),
    )

    repo.unsubscribeRateSubscriptionByToken.mockResolvedValueOnce({
      locale: 'he',
      changed: false,
      id: SUB_ID,
      userId: USER.id,
    })
    const repeat = await unsubscribeRate(
      getRequest('http://localhost/api/rate-subscriptions/unsubscribe?token=t1'),
    )
    expect(repeat.headers.get('location')).toBe(
      'http://localhost/profile?alerts=rate-already#profile-alerts',
    )

    repo.unsubscribeRateSubscriptionByToken.mockResolvedValueOnce(null)
    const invalid = await unsubscribeRate(
      getRequest('http://localhost/api/rate-subscriptions/unsubscribe?token=nope'),
    )
    expect(invalid.headers.get('location')).toBe(
      'http://localhost/profile?alerts=invalid#profile-alerts',
    )
  })

  it('redirects saved-offer and mortgage reminder tokens with their own status codes', async () => {
    const offer = await unsubscribeOffer(
      getRequest('http://localhost/api/rate-alerts/unsubscribe?token=p1'),
    )
    expect(offer.status).toBe(303)
    expect(offer.headers.get('location')).toBe(
      'http://localhost/en/profile?alerts=offer-unsubscribed#profile-alerts',
    )
    expect(repo.unsubscribeOfferExpiryByToken).toHaveBeenCalledWith('p1')

    repo.unsubscribeOfferExpiryByToken.mockResolvedValueOnce({
      locale: 'he',
      changed: false,
      id: USER.id,
      userId: USER.id,
    })
    const offerRepeat = await unsubscribeOffer(
      getRequest('http://localhost/api/rate-alerts/unsubscribe?token=p1'),
    )
    expect(offerRepeat.headers.get('location')).toBe(
      'http://localhost/profile?alerts=offer-already#profile-alerts',
    )

    repo.unsubscribeOfferExpiryByToken.mockRejectedValueOnce(new Error('database password leak'))
    const offerFailed = await unsubscribeOffer(
      getRequest('http://localhost/api/rate-alerts/unsubscribe?token=bad'),
    )
    expect(offerFailed.headers.get('location')).toBe(
      'http://localhost/profile?alerts=invalid#profile-alerts',
    )

    const mortgage = await unsubscribeMortgage(
      getRequest('http://localhost/api/mortgage-reminders/unsubscribe?token=m1'),
    )
    expect(mortgage.status).toBe(303)
    expect(mortgage.headers.get('location')).toBe(
      'http://localhost/profile?alerts=mortgage-unsubscribed#profile-alerts',
    )
    expect(repo.unsubscribeMortgageResetReminderByToken).toHaveBeenCalledWith('m1')
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'alerts.mortgage_reminder.unsubscribe',
        actorId: null,
        metadata: { status: 'cancelled', via: 'email_link' },
      }),
    )

    repo.unsubscribeMortgageResetReminderByToken.mockResolvedValueOnce(null)
    const mortgageInvalid = await unsubscribeMortgage(
      getRequest('http://localhost/api/mortgage-reminders/unsubscribe?token=bad'),
    )
    expect(mortgageInvalid.headers.get('location')).toBe(
      'http://localhost/profile?alerts=invalid#profile-alerts',
    )
  })
})

describe('alert cron routes', () => {
  const routes = [
    {
      name: 'rate-subscriptions',
      path: '/api/cron/rate-subscriptions',
      post: cronRateSubscriptions,
      notify: notifications.notifyRateSubscriptions,
      summary: { detected: 1, alerts: 2, sent: 2, failed: 0, skipped: 0, messages: 1 },
    },
    {
      name: 'mortgage-reminders',
      path: '/api/cron/mortgage-reminders',
      post: cronMortgageReminders,
      notify: notifications.notifyMortgageResetReminders,
      summary: { reminders: 1, sent: 1, failed: 0, skipped: 0 },
    },
  ]

  function cronRequest(path: string, authorization?: string) {
    return new Request(`http://localhost${path}`, {
      method: 'POST',
      headers: authorization ? { Authorization: authorization } : {},
    })
  }

  for (const route of routes) {
    it(`${route.name} closes without CRON_SECRET and refuses a wrong bearer`, async () => {
      vi.stubEnv('CRON_SECRET', '')
      const closed = await route.post(cronRequest(route.path, 'Bearer anything'))
      expect(closed.status).toBe(503)
      expect(closed.headers.get('cache-control')).toBe('no-store')
      expect(route.notify).not.toHaveBeenCalled()

      vi.stubEnv('CRON_SECRET', 'the-real-secret')
      expect((await route.post(cronRequest(route.path))).status).toBe(401)
      expect((await route.post(cronRequest(route.path, 'Bearer wrong'))).status).toBe(401)
      expect(
        (await route.post(cronRequest(route.path, 'Bearer the-real-secret-extra'))).status,
      ).toBe(401)
      expect(route.notify).not.toHaveBeenCalled()
    })

    it(`${route.name} returns counts only and a generic failure`, async () => {
      vi.stubEnv('CRON_SECRET', 'the-real-secret')
      const response = await route.post(
        cronRequest(route.path, 'Bearer the-real-secret'),
      )
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(await response.json()).toEqual({ ok: true, ...route.summary })
      expect(route.notify).toHaveBeenCalledTimes(1)

      route.notify.mockRejectedValueOnce(new Error('owner@example.test database details'))
      const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      try {
        const failed = await route.post(
          cronRequest(route.path, 'Bearer the-real-secret'),
        )
        expect(failed.status).toBe(500)
        expect(await failed.json()).toEqual({ ok: false, error: 'failed' })
        expect(errorLog.mock.calls.flat().join(' ')).not.toContain('owner@example.test')
      } finally {
        errorLog.mockRestore()
      }
    })
  }
})

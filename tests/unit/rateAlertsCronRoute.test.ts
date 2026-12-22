import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const notify = vi.hoisted(() => vi.fn())
vi.mock('@/server/notifications/rateAlerts', () => ({ notifyRateExpiryAlerts: notify }))

import { POST } from '@/app/api/cron/rate-alerts/route'

const summary = { alerts: 3, sent: 2, failed: 1, skipped: 0 }

function request(authorization?: string) {
  return new Request('http://localhost/api/cron/rate-alerts', {
    method: 'POST',
    headers: authorization ? { Authorization: authorization } : {},
  })
}

beforeEach(() => {
  notify.mockReset()
  notify.mockResolvedValue(summary)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('rate-alerts cron route', () => {
  it('closes when CRON_SECRET is not configured', async () => {
    vi.stubEnv('CRON_SECRET', '')
    const response = await POST(request('Bearer anything'))
    expect(response.status).toBe(503)
    expect(notify).not.toHaveBeenCalled()
  })

  it('refuses a missing or wrong bearer secret', async () => {
    vi.stubEnv('CRON_SECRET', 'the-real-secret')
    expect((await POST(request())).status).toBe(401)
    expect((await POST(request('Bearer wrong'))).status).toBe(401)
    expect((await POST(request('the-real-secret'))).status).toBe(401)
    expect(notify).not.toHaveBeenCalled()
  })

  it('runs the sweep with the right secret and returns only counts', async () => {
    vi.stubEnv('CRON_SECRET', 'the-real-secret')
    const response = await POST(request('Bearer the-real-secret'))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, ...summary })
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(notify).toHaveBeenCalledTimes(1)
  })

  it('returns a generic failure without details when the sweep throws', async () => {
    vi.stubEnv('CRON_SECRET', 'the-real-secret')
    notify.mockRejectedValueOnce(new Error('owner@example.test database details'))
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const response = await POST(request('Bearer the-real-secret'))
      expect(response.status).toBe(500)
      expect(await response.json()).toEqual({ ok: false, error: 'failed' })
      expect(errorLog.mock.calls.flat().join(' ')).not.toContain('owner@example.test')
    } finally {
      errorLog.mockRestore()
    }
  })
})

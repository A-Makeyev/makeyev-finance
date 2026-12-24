import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const notify = vi.hoisted(() => vi.fn())
vi.mock('@/server/notifications/taskReminders', () => ({ notifyTaskReminders: notify }))

import { POST } from '@/app/api/cron/task-reminders/route'

const summary = { reminders: 4, sent: 3, failed: 1, skipped: 2 }

function request(authorization?: string) {
  return new Request('http://localhost/api/cron/task-reminders', {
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

describe('task-reminders cron route', () => {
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

  it('is wired as a third step in the existing hourly workflow', () => {
    const workflow = readFileSync(
      resolve(process.cwd(), '.github/workflows/shop-reconcile.yml'),
      'utf8',
    )
    expect(workflow).toContain('/api/cron/shop-reconcile')
    expect(workflow).toContain('/api/cron/rate-alerts')
    expect(workflow).toContain('/api/cron/task-reminders')
    const taskStep = workflow.slice(workflow.indexOf('Send advisor task reminders'))
    expect(taskStep).toContain('if: always()')
    expect(taskStep).toContain('/api/cron/task-reminders')
    const insuranceStep = workflow.slice(workflow.indexOf('Send insurance renewal reminders'))
    expect(insuranceStep).toContain('if: always()')
    expect(insuranceStep).toContain('/api/cron/insurance-reminders')
    const rateStep = workflow.slice(workflow.indexOf('Send verified rate-change alerts'))
    expect(rateStep).toContain('if: always()')
    expect(rateStep).toContain('/api/cron/rate-subscriptions')
    const mortgageStep = workflow.slice(workflow.indexOf('Send mortgage reset reminders'))
    expect(mortgageStep).toContain('if: always()')
    expect(mortgageStep).toContain('/api/cron/mortgage-reminders')
  })
})

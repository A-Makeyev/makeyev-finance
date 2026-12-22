import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({ requireAdminSession: vi.fn() }))
const mailConfig = vi.hoisted(() => ({ canSendMail: vi.fn() }))
const alerts = vi.hoisted(() => ({ getPriceSubscriberCounts: vi.fn() }))
const broadcast = vi.hoisted(() => ({ sendPriceBroadcast: vi.fn() }))

const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))
vi.mock('@/server/auth/admin', () => auth)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))
vi.mock('@/server/mail/config', () => mailConfig)
vi.mock('@/server/shop/priceAlerts', () => alerts)
vi.mock('@/server/shop/priceBroadcast', () => broadcast)
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

import { sendSubscribersEmailAction } from '@/server/shop/subscriberActions'
import { EMPTY_SUBSCRIBER_ACTION_STATE } from '@/features/shop/subscriberForm'

function form(fields: Record<string, string> = {}): FormData {
  const data = new FormData()
  data.set('subject', 'Sale this week')
  data.set('message', 'Everything is 20 percent off.')
  data.set('confirm', 'yes')
  for (const [key, value] of Object.entries(fields)) data.set(key, value)
  return data
}

beforeEach(() => {
  auth.requireAdminSession.mockReset()
  mailConfig.canSendMail.mockReset()
  alerts.getPriceSubscriberCounts.mockReset()
  broadcast.sendPriceBroadcast.mockReset()

  auth.requireAdminSession.mockResolvedValue({
    ok: true,
    session: { user: { id: 'admin-1', role: 'admin' } },
  })
  mailConfig.canSendMail.mockReturnValue(true)
  alerts.getPriceSubscriberCounts.mockResolvedValue({
    active: 12,
    pending: 2,
    unsubscribed: 1,
  })
  broadcast.sendPriceBroadcast.mockResolvedValue({ claimed: 12, sent: 12, failed: 0 })
})

describe('sendSubscribersEmailAction', () => {
  it('refuses anybody who is not an admin', async () => {
    auth.requireAdminSession.mockResolvedValue({ ok: false })

    const state = await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form())

    expect(state.message).toBe('forbidden')
    expect(broadcast.sendPriceBroadcast).not.toHaveBeenCalled()
  })

  it('rejects a subject or a message that is out of bounds', async () => {
    expect(
      (await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form({ subject: 'a' })))
        .message,
    ).toBe('invalid_subject')
    expect(
      (
        await sendSubscribersEmailAction(
          EMPTY_SUBSCRIBER_ACTION_STATE,
          form({ subject: 'x'.repeat(121) }),
        )
      ).message,
    ).toBe('invalid_subject')
    expect(
      (await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form({ message: 'hi' })))
        .message,
    ).toBe('invalid_message')
    expect(broadcast.sendPriceBroadcast).not.toHaveBeenCalled()
  })

  it('requires the confirmation box', async () => {
    const state = await sendSubscribersEmailAction(
      EMPTY_SUBSCRIBER_ACTION_STATE,
      form({ confirm: 'no' }),
    )

    expect(state.ok).toBe(false)
    expect(broadcast.sendPriceBroadcast).not.toHaveBeenCalled()
  })

  it('reports mail that is not configured', async () => {
    mailConfig.canSendMail.mockReturnValue(false)

    expect(
      (await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form())).message,
    ).toBe('unconfigured')
    expect(broadcast.sendPriceBroadcast).not.toHaveBeenCalled()
  })

  it('reports an empty list without sending', async () => {
    alerts.getPriceSubscriberCounts.mockResolvedValue({
      active: 0,
      pending: 3,
      unsubscribed: 0,
    })

    expect(
      (await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form())).message,
    ).toBe('empty')
    expect(broadcast.sendPriceBroadcast).not.toHaveBeenCalled()
  })

  it('sends the trimmed message and reports the count', async () => {
    const state = await sendSubscribersEmailAction(
      EMPTY_SUBSCRIBER_ACTION_STATE,
      form({ subject: '  Sale this week  ' }),
    )

    expect(broadcast.sendPriceBroadcast).toHaveBeenCalledWith(
      'Sale this week',
      'Everything is 20 percent off.',
    )
    expect(state).toEqual({ ok: true, message: 'sent', sent: 12, failed: 0 })
  })

  it('does not report success when every send failed', async () => {
    broadcast.sendPriceBroadcast.mockResolvedValue({ claimed: 12, sent: 0, failed: 12 })

    const state = await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form())

    expect(state).toEqual({ ok: false, message: 'failed', sent: 0, failed: 12 })
  })
})

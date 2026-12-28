import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({ requireAdminSession: vi.fn() }))
const mailConfig = vi.hoisted(() => ({ canSendMail: vi.fn() }))
const alerts = vi.hoisted(() => ({ getMarketingConsentCounts: vi.fn() }))
const broadcast = vi.hoisted(() => ({ sendMarketingBroadcast: vi.fn() }))

const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))
vi.mock('@/server/auth/admin', () => auth)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))
vi.mock('@/server/mail/config', () => mailConfig)
vi.mock('@/server/shop/marketing', () => alerts)
vi.mock('@/server/shop/marketingBroadcast', () => broadcast)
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
  alerts.getMarketingConsentCounts.mockReset()
  broadcast.sendMarketingBroadcast.mockReset()

  auth.requireAdminSession.mockResolvedValue({
    ok: true,
    session: { user: { id: 'admin-1', role: 'admin' } },
  })
  mailConfig.canSendMail.mockReturnValue(true)
  alerts.getMarketingConsentCounts.mockResolvedValue({
    active: 12,
    pending: 2,
    withdrawn: 1,
  })
  broadcast.sendMarketingBroadcast.mockResolvedValue({ claimed: 12, sent: 12, failed: 0 })
})

describe('sendSubscribersEmailAction', () => {
  it('refuses anybody who is not an admin', async () => {
    auth.requireAdminSession.mockResolvedValue({ ok: false })

    const state = await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form())

    expect(state.message).toBe('forbidden')
    expect(broadcast.sendMarketingBroadcast).not.toHaveBeenCalled()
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
    expect(broadcast.sendMarketingBroadcast).not.toHaveBeenCalled()
  })

  it('requires the confirmation box', async () => {
    const state = await sendSubscribersEmailAction(
      EMPTY_SUBSCRIBER_ACTION_STATE,
      form({ confirm: 'no' }),
    )

    expect(state.ok).toBe(false)
    expect(broadcast.sendMarketingBroadcast).not.toHaveBeenCalled()
  })

  it('reports mail that is not configured', async () => {
    mailConfig.canSendMail.mockReturnValue(false)

    expect(
      (await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form())).message,
    ).toBe('unconfigured')
    expect(broadcast.sendMarketingBroadcast).not.toHaveBeenCalled()
  })

  it('reports an empty list without sending', async () => {
    alerts.getMarketingConsentCounts.mockResolvedValue({
      active: 0,
      pending: 3,
      withdrawn: 0,
    })

    expect(
      (await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form())).message,
    ).toBe('empty')
    expect(broadcast.sendMarketingBroadcast).not.toHaveBeenCalled()
  })

  it('sends the trimmed message and reports the count', async () => {
    const state = await sendSubscribersEmailAction(
      EMPTY_SUBSCRIBER_ACTION_STATE,
      form({ subject: '  Sale this week  ' }),
    )

    expect(broadcast.sendMarketingBroadcast).toHaveBeenCalledWith(
      'Sale this week',
      'Everything is 20 percent off.',
    )
    expect(state).toEqual({ ok: true, message: 'sent', sent: 12, failed: 0 })
  })

  it('records an audit event with counts only', async () => {
    await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form())

    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'shop.marketing.broadcast',
        targetType: 'shop_marketing_consents',
        metadata: { claimed: 12, sent: 12, failed: 0 },
      }),
    )
  })

  it('does not report success when every send failed', async () => {
    broadcast.sendMarketingBroadcast.mockResolvedValue({ claimed: 12, sent: 0, failed: 12 })

    const state = await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form())

    expect(state).toEqual({ ok: false, message: 'failed', sent: 0, failed: 12 })
  })

  it('reports a neutral busy result when another send holds every row', async () => {
    broadcast.sendMarketingBroadcast.mockResolvedValue({ claimed: 0, sent: 0, failed: 0 })

    const state = await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form())

    expect(state).toEqual({ ok: true, message: 'busy', sent: 0, failed: 0 })
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'shop.marketing.broadcast',
        metadata: { claimed: 0, sent: 0, failed: 0 },
      }),
    )
  })

  it('reports partial failure with the real counts', async () => {
    broadcast.sendMarketingBroadcast.mockResolvedValue({ claimed: 5, sent: 3, failed: 2 })

    const state = await sendSubscribersEmailAction(EMPTY_SUBSCRIBER_ACTION_STATE, form())

    expect(state).toEqual({ ok: false, message: 'failed', sent: 3, failed: 2 })
  })
})

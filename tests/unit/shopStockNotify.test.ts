import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
const mail = vi.hoisted(() => ({
  sendMail: vi.fn(),
  canSendMail: vi.fn(),
}))
const stock = vi.hoisted(() => ({ getStockSnapshot: vi.fn() }))

vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))
vi.mock('@/server/mail/config', () => ({ canSendMail: mail.canSendMail }))
vi.mock('@/server/mail/client', () => ({ sendMail: mail.sendMail }))
vi.mock('@/server/shop/stock', () => stock)

import {
  confirmStockNotification,
  subscribeToStockNotifications,
  unsubscribeStockNotifications,
} from '@/server/shop/stockNotifications'
import {
  notifyStockWatchers,
  notifyWaitingStockWatchers,
} from '@/server/shop/stockNotify'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-stock-notify-test')
})

beforeEach(async () => {
  await database.db!.collection('shop_stock_notifications').deleteMany({})
  mail.sendMail.mockReset()
  mail.canSendMail.mockReset()
  stock.getStockSnapshot.mockReset()
  mail.sendMail.mockResolvedValue(undefined)
  mail.canSendMail.mockReturnValue(true)
  stock.getStockSnapshot.mockResolvedValue({ S: 0, M: 5, L: 5, XL: 5, XXL: 5 })
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

const base = {
  productId: 'stonks-only-go-up',
  size: 'M' as const,
}

async function waiting(email: string, locale: 'he' | 'en' = 'en') {
  const subscription = await subscribeToStockNotifications({
    ...base,
    email,
    locale,
  })
  await confirmStockNotification(subscription.confirmToken)
  return subscription
}

async function status(email: string, size: 'M' | 'L' = 'M') {
  return (
    await database.db!
      .collection('shop_stock_notifications')
      .findOne({ email, productId: base.productId, size })
  )?.status
}

describe('notifyStockWatchers', () => {
  it('emails only confirmed watchers of the restocked size, once', async () => {
    await waiting('one@example.com', 'en')
    await waiting('two@example.com', 'he')
    await subscribeToStockNotifications({
      ...base,
      email: 'pending@example.com',
      locale: 'en',
    })

    const l = await subscribeToStockNotifications({
      ...base,
      size: 'L',
      email: 'large@example.com',
      locale: 'en',
    })
    await confirmStockNotification(l.confirmToken)

    const result = await notifyStockWatchers('M', { origin: 'https://shop.test/' })

    expect(result).toEqual({ claimed: 2, sent: 2, failed: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(2)

    const messages = mail.sendMail.mock.calls.map(([message]) => message)
    expect(messages.map((message) => message.to).sort()).toEqual([
      'one@example.com',
      'two@example.com',
    ])
    const english = messages.find((message) => message.to === 'one@example.com')!
    expect(english.subject).toContain('back in stock')
    expect(english.html).toContain(
      'https://shop.test/en/shop/products/stonks-only-go-up',
    )
    expect(english.html).toContain('unsubscribe?token=')
    expect(english.text).toContain('Stock is limited')

    const hebrew = messages.find((message) => message.to === 'two@example.com')!
    expect(hebrew.subject).toContain('חזר למלאי')
    expect(hebrew.html).toContain('dir="rtl"')
    expect(hebrew.html).toContain(
      'https://shop.test/shop/products/stonks-only-go-up',
    )

    expect(await status('one@example.com')).toBe('notified')
    expect(await status('two@example.com')).toBe('notified')
    expect(await status('pending@example.com')).toBe('pending')
    expect(await status('large@example.com', 'L')).toBe('waiting')

    // A second restock cannot email anyone twice.
    expect(await notifyStockWatchers('M', { origin: 'https://shop.test' })).toEqual({
      claimed: 0,
      sent: 0,
      failed: 0,
    })
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
  })

  it('is a no-op when mail is not configured', async () => {
    await waiting('one@example.com')
    mail.canSendMail.mockReturnValue(false)

    expect(await notifyStockWatchers('M')).toEqual({ claimed: 0, sent: 0, failed: 0 })
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(await status('one@example.com')).toBe('waiting')
  })

  it('returns a failed send to the waiting pool for the next restock', async () => {
    await waiting('one@example.com')
    await waiting('two@example.com')
    mail.sendMail.mockRejectedValueOnce(new Error('mail down')).mockResolvedValue(undefined)

    expect(await notifyStockWatchers('M', { origin: 'https://shop.test' })).toEqual({
      claimed: 2,
      sent: 1,
      failed: 1,
    })

    const waitingEmail = mail.sendMail.mock.calls[0][0].to
    const sentEmail = mail.sendMail.mock.calls[1][0].to
    expect(await status(waitingEmail)).toBe('waiting')
    expect(await status(sentEmail)).toBe('notified')

    expect(await notifyStockWatchers('M', { origin: 'https://shop.test' })).toEqual({
      claimed: 1,
      sent: 1,
      failed: 0,
    })
    expect(await status(waitingEmail)).toBe('notified')
    expect(await status(sentEmail)).toBe('notified')
  })

  it('sweeps only sizes that are actually back in stock', async () => {
    await waiting('one@example.com')
    const l = await subscribeToStockNotifications({
      ...base,
      size: 'L',
      email: 'large@example.com',
      locale: 'en',
    })
    await confirmStockNotification(l.confirmToken)
    stock.getStockSnapshot.mockResolvedValue({ S: 0, M: 3, L: 0, XL: 0, XXL: 0 })

    expect(
      await notifyWaitingStockWatchers({ origin: 'https://shop.test' }),
    ).toEqual({ sizes: 2, claimed: 1, sent: 1, failed: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    expect(mail.sendMail.mock.calls[0][0].to).toBe('one@example.com')
    expect(await status('one@example.com')).toBe('notified')
    expect(await status('large@example.com', 'L')).toBe('waiting')

    // The next sweep has nothing left to send for M and still skips L.
    expect(
      await notifyWaitingStockWatchers({ origin: 'https://shop.test' }),
    ).toEqual({ sizes: 1, claimed: 0, sent: 0, failed: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
  })

  it('caps a sweep so one busy size cannot use the whole cron budget', async () => {
    await waiting('one@example.com')
    const l = await subscribeToStockNotifications({
      ...base,
      size: 'L',
      email: 'large@example.com',
      locale: 'en',
    })
    await confirmStockNotification(l.confirmToken)

    expect(
      await notifyWaitingStockWatchers({ origin: 'https://shop.test', limit: 1 }),
    ).toEqual({ sizes: 2, claimed: 1, sent: 1, failed: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)

    // The next run picks up the size that did not fit in this budget.
    expect(
      await notifyWaitingStockWatchers({ origin: 'https://shop.test', limit: 1 }),
    ).toEqual({ sizes: 1, claimed: 1, sent: 1, failed: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
  })

  it('does not read stock when mail is not configured', async () => {
    await waiting('one@example.com')
    mail.canSendMail.mockReturnValue(false)

    expect(await notifyWaitingStockWatchers()).toEqual({
      sizes: 0,
      claimed: 0,
      sent: 0,
      failed: 0,
    })
    expect(stock.getStockSnapshot).not.toHaveBeenCalled()
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('does not email unsubscribed rows and retires an alert for a missing design', async () => {
    const gone = await subscribeToStockNotifications({
      email: 'gone@example.com',
      productId: 'removed-design',
      size: 'M',
      locale: 'en',
    })
    await confirmStockNotification(gone.confirmToken)
    const unsubscribed = await waitForUnsubscribe('off@example.com')

    expect(
      await notifyStockWatchers('M', { origin: 'https://shop.test' }),
    ).toEqual({ claimed: 1, sent: 0, failed: 0 })
    expect(mail.sendMail).not.toHaveBeenCalled()

    const rows = await database.db!
      .collection('shop_stock_notifications')
      .find({ email: { $in: ['gone@example.com', 'off@example.com'] } })
      .toArray()
    expect(rows.find((row) => row.email === 'gone@example.com')?.status).toBe(
      'unsubscribed',
    )
    expect(rows.find((row) => row.email === 'off@example.com')?.status).toBe(
      'unsubscribed',
    )
    expect(unsubscribed).toBe('off@example.com')
  })
})

async function waitForUnsubscribe(email: string) {
  const subscription = await waiting(email)
  await unsubscribeStockNotifications(subscription.unsubscribeToken)
  return email
}

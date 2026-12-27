import { describe, expect, it } from 'vitest'
import type { WithId } from 'mongodb'
import type { ShopOrderDoc } from '@/server/shop/types'
import { toPurchaseHistoryOrders } from '@/features/profile/purchaseHistoryView'

const baseOrder = (overrides: Partial<ShopOrderDoc> = {}): WithId<ShopOrderDoc> =>
  ({
    _id: { toHexString: () => 'order-id' },
    referenceId: 'REF-1',
    status: 'paid',
    locale: 'he',
    items: [
      {
        productId: 'my-shirt',
        name: 'My Shirt',
        size: 'M',
        quantity: 2,
        unitPrice: 100,
      },
      {
        productId: 'other-shirt',
        name: 'Other Shirt',
        size: 'L',
        quantity: 1,
        unitPrice: 60,
      },
    ],
    shipping: 25,
    total: 285,
    paidAt: new Date('2026-01-02T00:00:00Z'),
    createdAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  }) as unknown as WithId<ShopOrderDoc>

describe('purchase history view', () => {
  it('uses the live catalogue photo and groups lines under one order', () => {
    const images = { 'my-shirt': '/api/shop/images/abc123' }
    const orders = toPurchaseHistoryOrders([baseOrder()], images)
    expect(orders).toHaveLength(1)
    expect(orders[0].referenceId).toBe('REF-1')
    expect(orders[0].lines).toHaveLength(2)
    expect(orders[0].lines[0]).toMatchObject({
      productId: 'my-shirt',
      name: 'My Shirt',
      image: '/api/shop/images/abc123',
      size: 'M',
      quantity: 2,
      unitPrice: 100,
      lineTotal: 200,
      compareAtPrice: null,
    })
    expect(orders[0].lines[1]).toMatchObject({
      productId: 'other-shirt',
      image: null,
      lineTotal: 60,
    })
  })

  it('keeps the struck-through base price only when it is above the charged price', () => {
    const orders = toPurchaseHistoryOrders([
      baseOrder({
        items: [
          {
            productId: 'sale',
            name: 'Sale Shirt',
            size: 'M',
            quantity: 1,
            unitPrice: 80,
            compareAtPrice: 120,
          },
          {
            productId: 'odd',
            name: 'Odd Shirt',
            size: 'L',
            quantity: 1,
            unitPrice: 90,
            compareAtPrice: 90,
          },
        ],
      }),
    ])
    expect(orders[0].lines[0].compareAtPrice).toBe(120)
    expect(orders[0].lines[1].compareAtPrice).toBeNull()
  })

  it('sums stored line prices as the subtotal for a legacy order without one', () => {
    const [order] = toPurchaseHistoryOrders([baseOrder()])
    expect(order.subtotal).toBe(260)
    expect(order.shipping).toBe(25)
    expect(order.total).toBe(285)
    expect(order.discount).toBeNull()
  })

  it('uses the stored subtotal and discount when present', () => {
    const [order] = toPurchaseHistoryOrders([
      baseOrder({
        subtotal: 260,
        discount: { code: 'SAVE10', kind: 'percent', amount: 26, codeId: 'd1' },
        total: 259,
      }),
    ])
    expect(order.subtotal).toBe(260)
    expect(order.discount).toEqual({ code: 'SAVE10', amount: 26 })
  })

  it('falls back to unfulfilled and one status row for a legacy order', () => {
    const [order] = toPurchaseHistoryOrders([baseOrder()])
    expect(order.fulfillmentStatus).toBe('unfulfilled')
    expect(order.statusHistory).toEqual([])
  })

  it('keeps status history dates and strips the admin email', () => {
    const [order] = toPurchaseHistoryOrders([
      baseOrder({
        fulfillmentStatus: 'shipped',
        fulfillmentUpdatedAt: new Date('2026-01-04T00:00:00Z'),
        fulfillmentHistory: [
          { status: 'packed', at: new Date('2026-01-03T00:00:00Z'), byEmail: 'admin@example.com' },
          { status: 'shipped', at: new Date('2026-01-04T00:00:00Z'), byEmail: 'admin@example.com' },
        ],
      }),
    ])
    expect(order.fulfillmentStatus).toBe('shipped')
    expect(order.statusHistory).toEqual([
      { status: 'packed', at: '2026-01-03T00:00:00.000Z' },
      { status: 'shipped', at: '2026-01-04T00:00:00.000Z' },
    ])
    expect(JSON.stringify(order)).not.toContain('admin@example.com')
  })

  it('shows carrier and tracking as plain trimmed text', () => {
    const [order] = toPurchaseHistoryOrders([
      baseOrder({ carrier: ' Israel Post ', trackingNumber: ' IL123456789 ' }),
    ])
    expect(order.carrier).toBe('Israel Post')
    expect(order.trackingNumber).toBe('IL123456789')

    const [blank] = toPurchaseHistoryOrders([baseOrder({ carrier: '  ', trackingNumber: '' })])
    expect(blank.carrier).toBeNull()
    expect(blank.trackingNumber).toBeNull()
  })

  it('normalizes partial refunds and totals without admin emails', () => {
    const [order] = toPurchaseHistoryOrders([
      baseOrder({
        refunds: [
          {
            refundId: 'r1',
            status: 'COMPLETED',
            amount: 100,
            currency: 'ILS',
            requestId: 'refund-1',
            refundedAt: new Date('2026-01-05T00:00:00Z'),
            byEmail: 'admin@example.com',
          },
          {
            refundId: 'r2',
            status: 'COMPLETED',
            amount: 50.5,
            currency: 'ILS',
            requestId: 'refund-2',
            refundedAt: new Date('2026-01-06T00:00:00Z'),
            byEmail: null,
          },
        ],
      }),
    ])
    expect(order.refunds).toEqual([
      { amount: 100, currency: 'ILS', refundedAt: '2026-01-05T00:00:00.000Z' },
      { amount: 50.5, currency: 'ILS', refundedAt: '2026-01-06T00:00:00.000Z' },
    ])
    expect(order.refundedTotal).toBe(150.5)
    expect(order.remainingRefundable).toBe(134.5)
    expect(order.fullyRefunded).toBe(false)
    expect(JSON.stringify(order)).not.toContain('admin@example.com')
  })

  it('marks a legacy whole-order refund as fully refunded with one history row', () => {
    const [order] = toPurchaseHistoryOrders([
      baseOrder({
        refundId: 'r-legacy',
        refundStatus: 'COMPLETED',
        refundAmount: 285,
        refundCurrency: 'ILS',
        refundedAt: new Date('2026-01-07T00:00:00Z'),
        refundedBy: 'admin@example.com',
      }),
    ])
    expect(order.refunds).toEqual([
      { amount: 285, currency: 'ILS', refundedAt: '2026-01-07T00:00:00.000Z' },
    ])
    expect(order.refundedTotal).toBe(285)
    expect(order.remainingRefundable).toBe(0)
    expect(order.fullyRefunded).toBe(true)
    expect(JSON.stringify(order)).not.toContain('admin@example.com')
  })

  it('keeps only the cancellation notice count and latest date, never name or ID number', () => {
    const [order] = toPurchaseHistoryOrders([
      baseOrder({
        cancellationRequests: [
          {
            receivedAt: new Date('2026-01-08T00:00:00Z'),
            name: 'Secret Buyer',
            idNumber: '123456789',
            reason: 'changed mind',
            locale: 'he',
          },
          {
            receivedAt: new Date('2026-01-09T00:00:00Z'),
            name: 'Secret Buyer',
            idNumber: '123456789',
            reason: null,
            locale: 'he',
          },
        ],
      }),
    ])
    expect(order.cancellationNoticeCount).toBe(2)
    expect(order.latestCancellationNoticeAt).toBe('2026-01-09T00:00:00.000Z')
    const text = JSON.stringify(order)
    expect(text).not.toContain('Secret Buyer')
    expect(text).not.toContain('123456789')
    expect(text).not.toContain('changed mind')
  })

  it('returns no notice date when there is no cancellation notice', () => {
    const [order] = toPurchaseHistoryOrders([baseOrder()])
    expect(order.cancellationNoticeCount).toBe(0)
    expect(order.latestCancellationNoticeAt).toBeNull()
  })
})

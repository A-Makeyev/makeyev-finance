import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FULFILLMENT_STATUS,
  MAX_CARRIER_LENGTH,
  MAX_TRACKING_NUMBER_LENGTH,
  SHOP_FULFILLMENT_STATUSES,
  isShopFulfillmentStatus,
  parseShopTracking,
} from '@/features/shop/fulfillment'
import {
  formatShippingAddress,
  toAdminOrderView,
} from '@/features/shop/adminOrder'
import type { ShopOrderDoc } from '@/server/shop/types'

function order(overrides: Partial<ShopOrderDoc> = {}): ShopOrderDoc {
  return {
    referenceId: 'ref-1',
    paypalOrderId: 'ORDER-1',
    paypalCaptureId: 'CAPTURE-1',
    userId: null,
    items: [
      {
        productId: 'stonks-only-go-up',
        name: 'Stonks Only Go Up',
        size: 'M',
        quantity: 2,
        unitPrice: 89,
      },
    ],
    shipping: 15,
    total: 193,
    currency: 'ILS',
    status: 'paid',
    stockReserved: 2,
    holdExpiresAt: null,
    buyerEmail: 'buyer@example.com',
    shippingAddress: null,
    createdAt: new Date('2026-11-01T08:00:00Z'),
    paidAt: new Date('2026-11-02T10:30:00Z'),
    ...overrides,
  }
}

describe('fulfilment status', () => {
  it('accepts exactly the three supported values', () => {
    expect(SHOP_FULFILLMENT_STATUSES).toEqual(['unfulfilled', 'packed', 'shipped'])
    for (const status of SHOP_FULFILLMENT_STATUSES) {
      expect(isShopFulfillmentStatus(status)).toBe(true)
    }
    for (const value of ['', 'Shipped', 'delivered', null, undefined, 1]) {
      expect(isShopFulfillmentStatus(value)).toBe(false)
    }
  })

  it('treats an order stored before fulfilment existed as unfulfilled', () => {
    expect(DEFAULT_FULFILLMENT_STATUS).toBe('unfulfilled')
    expect(toAdminOrderView(order()).fulfillmentStatus).toBe('unfulfilled')
    expect(toAdminOrderView(order({ fulfillmentStatus: 'packed' })).fulfillmentStatus).toBe(
      'packed',
    )
  })
})

describe('parseShopTracking', () => {
  it('treats missing and blank fields as not provided', () => {
    expect(parseShopTracking(undefined, undefined)).toEqual({
      carrier: null,
      trackingNumber: null,
    })
    expect(parseShopTracking('', '   ')).toEqual({ carrier: null, trackingNumber: null })
    expect(parseShopTracking(null, null)).toEqual({ carrier: null, trackingNumber: null })
  })

  it('trims and keeps ordinary carrier and tracking values', () => {
    expect(parseShopTracking('  Israel Post ', ' IL123456789 ')).toEqual({
      carrier: 'Israel Post',
      trackingNumber: 'IL123456789',
    })
    expect(parseShopTracking('DHL', 'JD014600006281234567')).toEqual({
      carrier: 'DHL',
      trackingNumber: 'JD014600006281234567',
    })
  })

  it('refuses overlong values, control characters, markup and non-strings', () => {
    expect(parseShopTracking('x'.repeat(MAX_CARRIER_LENGTH + 1), '')).toBeNull()
    expect(parseShopTracking('', 'x'.repeat(MAX_TRACKING_NUMBER_LENGTH + 1))).toBeNull()
    expect(parseShopTracking('bad\ncarrier', '')).toBeNull()
    expect(parseShopTracking('', 'TRACK\u0000ING')).toBeNull()
    expect(parseShopTracking('<script>', '')).toBeNull()
    expect(parseShopTracking(42, '')).toBeNull()
    expect(parseShopTracking('', 42)).toBeNull()
  })

  it('allows exactly the maximum lengths', () => {
    expect(
      parseShopTracking('x'.repeat(MAX_CARRIER_LENGTH), 'y'.repeat(MAX_TRACKING_NUMBER_LENGTH)),
    ).toEqual({
      carrier: 'x'.repeat(MAX_CARRIER_LENGTH),
      trackingNumber: 'y'.repeat(MAX_TRACKING_NUMBER_LENGTH),
    })
  })
})

describe('admin order view', () => {
  it('exposes cart lines, tracking and ISO dates without payment ids', () => {
    const view = toAdminOrderView(
      order({
        fulfillmentStatus: 'shipped',
        fulfillmentUpdatedAt: new Date('2026-11-03T12:00:00Z'),
        fulfillmentHistory: [
          {
            status: 'packed',
            at: new Date('2026-11-03T10:00:00Z'),
            byEmail: 'admin@example.com',
          },
          {
            status: 'shipped',
            at: new Date('2026-11-03T12:00:00Z'),
            byEmail: 'admin@example.com',
          },
        ],
        carrier: 'Israel Post',
        trackingNumber: 'IL123',
        shippedNotifiedAt: new Date('2026-11-03T12:01:00Z'),
      }),
    )

    expect(view).toEqual({
      referenceId: 'ref-1',
      items: [
        {
          productId: 'stonks-only-go-up',
          name: 'Stonks Only Go Up',
          size: 'M',
          quantity: 2,
          unitPrice: 89,
        },
      ],
      total: 193,
      buyerEmail: 'buyer@example.com',
      shippingAddress: null,
      paidAt: '2026-11-02T10:30:00.000Z',
      fulfillmentStatus: 'shipped',
      fulfillmentUpdatedAt: '2026-11-03T12:00:00.000Z',
      fulfillmentHistory: [
        { status: 'packed', at: '2026-11-03T10:00:00.000Z', byEmail: 'admin@example.com' },
        { status: 'shipped', at: '2026-11-03T12:00:00.000Z', byEmail: 'admin@example.com' },
      ],
      carrier: 'Israel Post',
      trackingNumber: 'IL123',
      shippedNotifiedAt: '2026-11-03T12:01:00.000Z',
      receiptNotifiedAt: null,
      refundId: null,
      refundStatus: null,
      refundAmount: null,
      refundCurrency: null,
      refundedAt: null,
      refundedBy: null,
      refunds: [],
      refundedTotal: 0,
      remainingRefundable: 193,
      fullyRefunded: false,
      cancellationRequests: [],
    })
    expect(view).not.toHaveProperty('paypalCaptureId')
    expect(view).not.toHaveProperty('userId')
  })

  it('exposes the receipt timestamp as an ISO string when it exists', () => {
    expect(toAdminOrderView(order()).receiptNotifiedAt).toBeNull()
    expect(
      toAdminOrderView(
        order({ receiptNotifiedAt: new Date('2026-11-02T10:31:00Z') }),
      ).receiptNotifiedAt,
    ).toBe('2026-11-02T10:31:00.000Z')
  })

  it('keeps the design name of an order stored before names were saved as empty', () => {
    const [item] = toAdminOrderView(
      order({ items: [{ productId: 'stonks-only-go-up', size: 'M', quantity: 1, unitPrice: 89 }] }),
    ).items

    expect(item.name).toBe('')
  })

  it('exposes a stored refund with its amount and date', async () => {
    const view = toAdminOrderView(
      order({
        status: 'paid',
        total: 104,
        refundId: 'REFUND-1',
        refundStatus: 'COMPLETED',
        refundAmount: 104,
        refundCurrency: 'ILS',
        refundedAt: new Date('2026-11-05T09:00:00Z'),
        refundedBy: 'admin@example.com',
      }),
    )

    expect(view).toMatchObject({
      refundId: 'REFUND-1',
      refundStatus: 'COMPLETED',
      refundAmount: 104,
      refundCurrency: 'ILS',
      refundedAt: '2026-11-05T09:00:00.000Z',
      refundedBy: 'admin@example.com',
      refunds: [
        {
          refundId: 'REFUND-1',
          status: 'COMPLETED',
          amount: 104,
          currency: 'ILS',
          refundedAt: '2026-11-05T09:00:00.000Z',
          byEmail: 'admin@example.com',
        },
      ],
      refundedTotal: 104,
      remainingRefundable: 0,
      fullyRefunded: true,
    })
    expect(view).not.toHaveProperty('paypalCaptureId')
  })

  it('exposes partial refund history and remaining refundable amount', () => {
    const view = toAdminOrderView(
      order({
        status: 'paid',
        total: 148,
        refunds: [
          {
            refundId: 'REFUND-1',
            status: 'COMPLETED',
            amount: 50,
            currency: 'ILS',
            requestId: 'refund-CAPTURE-1-attempt-1',
            refundedAt: new Date('2026-12-20T09:00:00Z'),
            byEmail: 'admin@example.com',
          },
        ],
      }),
    )

    expect(view).toMatchObject({
      refundId: null,
      refunds: [
        {
          refundId: 'REFUND-1',
          status: 'COMPLETED',
          amount: 50,
          currency: 'ILS',
          refundedAt: '2026-12-20T09:00:00.000Z',
          byEmail: 'admin@example.com',
        },
      ],
      refundedTotal: 50,
      remainingRefundable: 98,
      fullyRefunded: false,
    })
    expect(view.refunds[0]).not.toHaveProperty('requestId')
  })

  it('marks an order fully refunded when recorded refunds reach the total', () => {
    const view = toAdminOrderView(
      order({
        status: 'paid',
        total: 148,
        refunds: [
          {
            refundId: 'REFUND-1',
            status: 'COMPLETED',
            amount: 73.99,
            currency: 'ILS',
            requestId: 'refund-CAPTURE-1-attempt-1',
            refundedAt: new Date('2026-12-20T09:00:00Z'),
            byEmail: 'admin@example.com',
          },
          {
            refundId: 'REFUND-2',
            status: 'COMPLETED',
            amount: 74.01,
            currency: 'ILS',
            requestId: 'refund-CAPTURE-1-attempt-2',
            refundedAt: new Date('2026-12-21T09:00:00Z'),
            byEmail: 'admin@example.com',
          },
        ],
      }),
    )

    expect(view).toMatchObject({
      refundedTotal: 148,
      remainingRefundable: 0,
      fullyRefunded: true,
    })
  })

  it('synthesizes one history row for an order stored before the trail existed', () => {
    const view = toAdminOrderView(
      order({
        fulfillmentStatus: 'packed',
        fulfillmentUpdatedAt: new Date('2026-11-03T12:00:00Z'),
      }),
    )
    expect(view.fulfillmentHistory).toEqual([
      { status: 'packed', at: '2026-11-03T12:00:00.000Z', byEmail: null },
    ])
  })

  it('falls back to the creation date for an order without a paid timestamp', () => {
    expect(toAdminOrderView(order({ paidAt: null })).paidAt).toBe('2026-11-01T08:00:00.000Z')
  })

  it('exposes cancellation notices with ISO dates and keeps them admin-only', () => {
    const view = toAdminOrderView(
      order({
        cancellationRequests: [
          {
            receivedAt: new Date('2026-12-24T09:15:00Z'),
            name: 'Dana Levi',
            idNumber: '012345678',
            reason: 'Wrong size',
            locale: 'he',
          },
          {
            receivedAt: new Date('2026-12-24T10:00:00Z'),
            name: 'Dana Levi',
            idNumber: '012345678',
            reason: null,
            locale: 'he',
          },
        ],
      }),
    )

    expect(view.cancellationRequests).toEqual([
      {
        receivedAt: '2026-12-24T09:15:00.000Z',
        name: 'Dana Levi',
        idNumber: '012345678',
        reason: 'Wrong size',
      },
      {
        receivedAt: '2026-12-24T10:00:00.000Z',
        name: 'Dana Levi',
        idNumber: '012345678',
        reason: null,
      },
    ])
    expect(toAdminOrderView(order()).cancellationRequests).toEqual([])
  })

  it('joins the address and drops missing parts', () => {
    expect(
      formatShippingAddress({
        name: 'Dana Levi',
        line1: 'Herzl 1',
        line2: null,
        city: 'Tel Aviv',
        postalCode: '6120000',
        countryCode: 'IL',
      }),
    ).toBe('Dana Levi, Herzl 1, Tel Aviv, 6120000, IL')
    expect(formatShippingAddress(null)).toBe('')
  })
})

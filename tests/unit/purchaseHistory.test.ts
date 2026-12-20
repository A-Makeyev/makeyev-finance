import { describe, expect, it } from 'vitest'
import type { WithId } from 'mongodb'
import type { ShopOrderDoc } from '@/server/shop/types'
import { toPurchaseHistoryItems } from '@/features/profile/purchaseHistoryView'

const order = (productId: string, name?: string): WithId<ShopOrderDoc> =>
  ({
    _id: { toHexString: () => 'order-id' },
    referenceId: 'REF-1',
    status: 'paid',
    locale: 'he',
    items: [
      {
        productId,
        ...(name ? { name } : {}),
        size: 'M',
        quantity: 1,
        unitPrice: 129,
      },
    ],
    paidAt: new Date('2026-01-02T00:00:00Z'),
    createdAt: new Date('2026-01-01T00:00:00Z'),
  }) as unknown as WithId<ShopOrderDoc>

describe('purchase history view', () => {
  it('uses the live catalogue photo for an admin-uploaded product', () => {
    const images = { 'my-shirt': '/api/shop/images/abc123' }
    const [item] = toPurchaseHistoryItems([order('my-shirt', 'My Shirt')], images)
    expect(item).toMatchObject({
      productId: 'my-shirt',
      name: 'My Shirt',
      image: '/api/shop/images/abc123',
    })
  })

  it('leaves the image empty when the product no longer has a photo', () => {
    const [item] = toPurchaseHistoryItems([order('gone-shirt')])
    expect(item).toMatchObject({ name: 'gone-shirt', image: null })
  })
})

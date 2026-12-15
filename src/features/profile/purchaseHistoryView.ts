import type { ShopFulfillmentStatus } from '@/features/shop/fulfillment'
import type { WithId } from 'mongodb'
import type { ShopOrderDoc } from '@/server/shop/types'

/** One purchased line, already flattened for the profile's history cards. */
export interface PurchaseHistoryItemView {
  orderReference: string
  paidAt: string
  fulfillmentStatus: ShopFulfillmentStatus
  productId: string
  name: string
  size: string
  quantity: number
  unitPrice: number
}

/**
 * Buyer-facing order lines. Only fields the buyer already owns are copied, and
 * the function is called on the server with that buyer's own order list.
 */
export function toPurchaseHistoryItems(
  orders: readonly WithId<ShopOrderDoc>[],
): PurchaseHistoryItemView[] {
  return orders.flatMap((order) =>
    order.items.map((item) => ({
      orderReference: order.referenceId,
      paidAt: (order.paidAt ?? order.createdAt).toISOString(),
      fulfillmentStatus: order.fulfillmentStatus ?? 'unfulfilled',
      productId: item.productId,
      name: item.name ?? item.productId,
      size: item.size,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  )
}

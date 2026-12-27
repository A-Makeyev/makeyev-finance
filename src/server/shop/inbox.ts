import { ORDER_URGENT_AFTER_MS } from '@/features/shop/fulfillment'
import type { ShopInboxCounts } from '@/features/shop/questions'
import { getDb } from '../auth/mongo'
import { countUnansweredPublishedQuestions } from './questions'
import type { ShopOrderDoc } from './types'

/**
 * Counts for the admin inbox. The inbox stores no state of its own: each count
 * runs the same condition the page where the work is handled uses.
 */

const ORDERS = 'shop_orders'

export async function getShopInboxCounts(
  now: number = Date.now(),
): Promise<ShopInboxCounts> {
  const orders = (await getDb()).collection<ShopOrderDoc>(ORDERS)
  const [unansweredQuestions, stalePaidOrders, cancellationNotices, missingReceipts] =
    await Promise.all([
      countUnansweredPublishedQuestions(),
      orders.countDocuments({
        status: 'paid',
        paidAt: { $lte: new Date(now - ORDER_URGENT_AFTER_MS) },
        $or: [
          { fulfillmentStatus: 'unfulfilled' },
          { fulfillmentStatus: { $exists: false } },
        ],
      }),
      orders.countDocuments({
        status: 'paid',
        'cancellationRequests.0': { $exists: true },
        $or: [{ refundId: { $exists: false } }, { refundId: null }],
      }),
      orders.countDocuments({
        status: 'paid',
        $or: [
          { receiptNotifiedAt: { $exists: false } },
          { receiptNotifiedAt: null },
        ],
      }),
    ])
  return {
    unansweredQuestions,
    stalePaidOrders,
    cancellationNotices,
    missingReceipts,
  }
}

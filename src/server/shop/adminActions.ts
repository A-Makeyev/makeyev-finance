'use server'

import { revalidatePath } from 'next/cache'
import {
  isShopFulfillmentStatus,
  parseShopTracking,
} from '@/features/shop/fulfillment'
import { MAX_RESTOCK_QUANTITY, isShopSize } from '@/features/shop/product'
import { requireAdminSession } from '../auth/admin'
import { notifyShippedOrder } from './notify'
import { setShopOrderFulfillment } from './repo'
import { addStock } from './stock'

/** Both locales read the same documents, so both pages are refreshed. */
function revalidateAdminViews(): void {
  revalidatePath('/admin/orders')
  revalidatePath('/en/admin/orders')
}

/**
 * Changes the fulfilment status of a paid order.
 *
 * This is a POST endpoint reachable by anyone on the internet, not only by the
 * page that renders the form, so it authorizes the session itself and
 * validates every field. Only paid orders can be touched; the store query also
 * enforces that, so a forged reference cannot mark a failed attempt shipped.
 * Marking an order shipped emails the buyer once, through the existing mailer.
 * Nothing about the buyer is logged.
 */
export async function updateFulfillmentStatus(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const referenceId = formData.get('referenceId')
  const status = formData.get('status')
  if (typeof referenceId !== 'string' || referenceId.length === 0) {
    throw new Error('[shop] missing order reference')
  }
  if (!isShopFulfillmentStatus(status)) {
    throw new Error('[shop] invalid fulfilment status')
  }

  const tracking = parseShopTracking(formData.get('carrier'), formData.get('trackingNumber'))
  if (!tracking) throw new Error('[shop] invalid tracking details')

  const updated = await setShopOrderFulfillment(referenceId, {
    status,
    carrier: tracking.carrier,
    trackingNumber: tracking.trackingNumber,
    byEmail: access.session.user.email ?? null,
  })
  if (!updated) throw new Error('[shop] paid order not found')

  revalidateAdminViews()

  if (status === 'shipped') {
    try {
      await notifyShippedOrder(referenceId)
    } catch (error) {
      // The status change already happened and is visible; a mail or store
      // failure here must not turn a successful update into an error page.
      console.error(
        `[shop] shipping notification failed: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      )
    }
  }
}

/**
 * Adds units to one size's stock. Admin-only and validated like every other
 * action: the form is not the gate. The store refuses a quantity outside the
 * cap and an inventory that has not been configured yet.
 */
export async function restockSize(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const size = formData.get('size')
  if (!isShopSize(size)) throw new Error('[shop] invalid size')

  const rawQuantity = formData.get('quantity')
  const quantity = typeof rawQuantity === 'string' ? Number(rawQuantity) : NaN
  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_RESTOCK_QUANTITY
  ) {
    throw new Error('[shop] invalid restock quantity')
  }

  const available = await addStock(size, quantity)
  if (available === null) throw new Error('[shop] inventory not configured')

  revalidateAdminViews()
}

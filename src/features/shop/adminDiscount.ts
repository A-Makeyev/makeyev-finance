import type { ShopDiscountKind } from './discount'

/** One code as the admin list renders it; amounts are already in ILS. */
export interface AdminDiscountView {
  id: string
  code: string
  kind: ShopDiscountKind
  /** Percent points for a percent code, ILS for a fixed one, 0 for shipping. */
  value: number
  minSubtotal: number | null
  /** Assigned product slugs, or null when the code applies to every product. */
  productIds: string[] | null
  /** Date input values (YYYY-MM-DD), or ''. */
  startsAt: string
  endsAt: string
  maxRedemptions: number | null
  perUserLimit: number | null
  active: boolean
  /** Reservations currently held or used, shown as the usage count. */
  redeemedCount: number
  createdAt: string
}

export interface DiscountActionState {
  ok: boolean
  message: string
}

export const EMPTY_DISCOUNT_ACTION_STATE: DiscountActionState = { ok: false, message: '' }

/** One international shipping rate as the admin list renders it; rate is in ILS. */
export interface AdminShippingRateView {
  id: string
  countryCode: string
  rate: number
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface ShippingActionState {
  ok: boolean
  message: string
}

export const EMPTY_SHIPPING_ACTION_STATE: ShippingActionState = { ok: false, message: '' }

/** One saved address as the profile renders it. */
export interface SavedAddressView {
  id: string
  label: string
  fullName: string
  phone: string
  street: string
  apartment: string
  city: string
  postalCode: string
  countryCode: string
  isDefault: boolean
}

export interface AddressActionState {
  ok: boolean
  message: string
}

export const EMPTY_ADDRESS_ACTION_STATE: AddressActionState = { ok: false, message: '' }

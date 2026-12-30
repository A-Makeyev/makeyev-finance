'use server'

import { revalidatePath } from 'next/cache'
import { parseShopAddress, SHOP_POSTAL_MAX_LENGTH } from '@/features/shop/address'
import type { AddressActionState } from '@/features/shop/adminAddress'
import { getServerSession } from '../auth/session'
import {
  deleteShopAddress,
  saveShopAddress,
  setDefaultShopAddress,
} from './addresses'

function text(formData: FormData, key: string, max: number): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function state(ok: boolean, message: string): AddressActionState {
  return { ok, message }
}

function revalidate(): void {
  revalidatePath('/profile')
  revalidatePath('/en/profile')
  revalidatePath('/shop/bag')
  revalidatePath('/en/shop/bag')
}

/**
 * Saves one of the signed-in user's addresses. The user id comes from the
 * session, never from the form, and the address is validated by the same pure
 * parser checkout uses.
 */
export async function saveAddressAction(
  _previous: AddressActionState,
  formData: FormData,
): Promise<AddressActionState> {
  const session = await getServerSession()
  if (!session) return state(false, 'forbidden')

  const address = parseShopAddress({
    fullName: text(formData, 'fullName', 80),
    phone: text(formData, 'phone', 24),
    street: text(formData, 'street', 120),
    apartment: text(formData, 'apartment', 80),
    city: text(formData, 'city', 80),
    postalCode: text(formData, 'postalCode', SHOP_POSTAL_MAX_LENGTH),
    countryCode: text(formData, 'countryCode', 2),
  })
  if (!address) return state(false, 'invalid_address')

  const label = text(formData, 'label', 40) || address.street
  const id = text(formData, 'id', 64)
  const result = await saveShopAddress(
    session.user.id,
    { ...address, label, isDefault: formData.get('isDefault') === 'on' },
    id === '' ? undefined : id,
  )
  if (!result.ok) {
    return state(false, result.reason === 'limit' ? 'limit' : 'not_found')
  }
  revalidate()
  return state(true, id === '' ? 'created' : 'saved')
}

/** Deletes an address only when it belongs to the session's user. */
export async function deleteAddressAction(
  _previous: AddressActionState,
  formData: FormData,
): Promise<AddressActionState> {
  const session = await getServerSession()
  if (!session) return state(false, 'forbidden')
  const id = text(formData, 'id', 64)
  const deleted = await deleteShopAddress(session.user.id, id)
  if (!deleted) return state(false, 'not_found')
  revalidate()
  return state(true, 'deleted')
}

/** Promotes one of the user's own addresses to the checkout default. */
export async function setDefaultAddressAction(
  _previous: AddressActionState,
  formData: FormData,
): Promise<AddressActionState> {
  const session = await getServerSession()
  if (!session) return state(false, 'forbidden')
  const id = text(formData, 'id', 64)
  const updated = await setDefaultShopAddress(session.user.id, id)
  if (!updated) return state(false, 'not_found')
  revalidate()
  return state(true, 'defaulted')
}

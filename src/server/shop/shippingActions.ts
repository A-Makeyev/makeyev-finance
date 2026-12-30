'use server'

import { MongoServerError } from 'mongodb'
import { revalidatePath } from 'next/cache'
import { isShopCountryCode } from '@/features/shop/countries'
import { parseShippingRateInput, SHOP_DOMESTIC_COUNTRY } from '@/features/shop/shipping'
import type { ShippingActionState } from '@/features/shop/shippingAdmin'
import { requireAdminSession } from '../auth/admin'
import { auditActor, recordAuditEvent } from '../audit/log'
import {
  createShopShippingRate,
  deleteShopShippingRate,
  setShopShippingRateActive,
  updateShopShippingRate,
} from './shipping'

function text(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

function state(ok: boolean, message: string): ShippingActionState {
  return { ok, message }
}

function revalidateShopViews(): void {
  revalidatePath('/admin/shipping')
  revalidatePath('/en/admin/shipping')
  revalidatePath('/shop')
  revalidatePath('/en/shop')
  revalidatePath('/shop/bag')
  revalidatePath('/en/shop/bag')
}

/** Creates one international flat rate. Israel stays on the domestic env rate. */
export async function createShippingRateAction(
  _previous: ShippingActionState,
  formData: FormData,
): Promise<ShippingActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return state(false, 'forbidden')

  const countryCode = text(formData, 'countryCode')
  if (!isShopCountryCode(countryCode) || countryCode === SHOP_DOMESTIC_COUNTRY) {
    return state(false, 'invalid_country')
  }

  const parsed = parseShippingRateInput(text(formData, 'rate'))
  if (!parsed.ok) return state(false, 'invalid_rate')

  try {
    await createShopShippingRate({
      countryCode,
      rateAgorot: parsed.agorot,
      updatedBy: access.session.user.email ?? null,
    })
    await recordAuditEvent({
      ...auditActor(access.session.user),
      action: 'shop.shipping.create',
      targetType: 'shop_shipping_rate',
      targetId: countryCode,
      metadata: { rateAgorot: parsed.agorot, active: true },
    })
    revalidateShopViews()
    return state(true, 'created')
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return state(false, 'duplicate_country')
    }
    console.error(
      `[shop] create shipping rate failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return state(false, 'error')
  }
}

/** Updates the rate for an existing country row. The country cannot change. */
export async function updateShippingRateAction(
  _previous: ShippingActionState,
  formData: FormData,
): Promise<ShippingActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return state(false, 'forbidden')

  const id = text(formData, 'id')
  const parsed = parseShippingRateInput(text(formData, 'rate'))
  if (!parsed.ok) return state(false, 'invalid_rate')

  try {
    const updated = await updateShopShippingRate(id, {
      rateAgorot: parsed.agorot,
      updatedBy: access.session.user.email ?? null,
    })
    if (!updated) return state(false, 'not_found')
    await recordAuditEvent({
      ...auditActor(access.session.user),
      action: 'shop.shipping.update',
      targetType: 'shop_shipping_rate',
      targetId: id,
      metadata: { rateAgorot: parsed.agorot },
    })
    revalidateShopViews()
    return state(true, 'updated')
  } catch (error) {
    console.error(
      `[shop] update shipping rate failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return state(false, 'error')
  }
}

/** Pauses or resumes one destination without deleting its rate. */
export async function setShippingRateActiveAction(
  _previous: ShippingActionState,
  formData: FormData,
): Promise<ShippingActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return state(false, 'forbidden')

  const id = text(formData, 'id')
  const active = formData.get('active') === 'true'
  try {
    const updated = await setShopShippingRateActive(id, active)
    if (!updated) return state(false, 'not_found')
    await recordAuditEvent({
      ...auditActor(access.session.user),
      action: 'shop.shipping.set_active',
      targetType: 'shop_shipping_rate',
      targetId: id,
      metadata: { active },
    })
    revalidateShopViews()
    return state(true, active ? 'resumed' : 'paused')
  } catch (error) {
    console.error(
      `[shop] shipping rate status failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return state(false, 'error')
  }
}

/** Deletes a destination rate permanently. */
export async function deleteShippingRateAction(
  _previous: ShippingActionState,
  formData: FormData,
): Promise<ShippingActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return state(false, 'forbidden')

  const id = text(formData, 'id')
  try {
    const deleted = await deleteShopShippingRate(id)
    if (!deleted) return state(false, 'not_found')
    await recordAuditEvent({
      ...auditActor(access.session.user),
      action: 'shop.shipping.delete',
      targetType: 'shop_shipping_rate',
      targetId: id,
    })
    revalidateShopViews()
    return state(true, 'deleted')
  } catch (error) {
    console.error(
      `[shop] delete shipping rate failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return state(false, 'error')
  }
}

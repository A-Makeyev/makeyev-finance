'use server'

import { MongoServerError } from 'mongodb'
import { revalidatePath } from 'next/cache'
import {
  isShopDiscountKind,
  normalizeShopDiscountCode,
  parseDiscountDateInput,
  parseDiscountLimitInput,
  parseDiscountPercentInput,
} from '@/features/shop/discount'
import { isShopSlugFormat } from '@/features/shop/product'
import { parseMoneyInput } from '@/features/shop/pricing'
import type { DiscountActionState } from '@/features/shop/adminDiscount'
import { requireAdminSession } from '../auth/admin'
import { auditActor, recordAuditEvent } from '../audit/log'
import {
  createShopDiscount,
  deleteShopDiscount,
  setShopDiscountActive,
} from './discounts'

function text(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

function state(ok: boolean, message: string): DiscountActionState {
  return { ok, message }
}

function revalidateAdminViews(): void {
  revalidatePath('/admin/discounts')
  revalidatePath('/en/admin/discounts')
  revalidatePath('/admin/orders')
  revalidatePath('/en/admin/orders')
}

/**
 * Creates a discount code. A server action is a public POST endpoint, so it
 * authorizes the session itself, validates every field and never trusts the
 * select values from the form. A duplicate code is reported, not overwritten.
 */
export async function createDiscountAction(
  _previous: DiscountActionState,
  formData: FormData,
): Promise<DiscountActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return state(false, 'forbidden')

  const code = normalizeShopDiscountCode(text(formData, 'code'))
  if (!code) return state(false, 'invalid_code')

  const kind = formData.get('kind')
  if (!isShopDiscountKind(kind)) return state(false, 'invalid_kind')

  let value = 0
  if (kind === 'percent') {
    const parsed = parseDiscountPercentInput(text(formData, 'value'))
    if (parsed === null) return state(false, 'invalid_value')
    value = parsed
  } else if (kind === 'fixed') {
    const parsed = parseMoneyInput(text(formData, 'value'))
    if (!parsed.ok || parsed.agorot === null) return state(false, 'invalid_value')
    value = parsed.agorot
  }

  const minSubtotal = parseMoneyInput(text(formData, 'minSubtotal'))
  if (!minSubtotal.ok) return state(false, 'invalid_min_subtotal')

  const startsAt = parseDiscountDateInput(text(formData, 'startsAt'), 'start')
  const endsAt = parseDiscountDateInput(text(formData, 'endsAt'), 'end')
  if (!startsAt.ok || !endsAt.ok) return state(false, 'invalid_dates')
  if (startsAt.date && endsAt.date && startsAt.date.getTime() >= endsAt.date.getTime()) {
    return state(false, 'invalid_dates')
  }

  const maxRedemptions = parseDiscountLimitInput(text(formData, 'maxRedemptions'))
  const perUserLimit = parseDiscountLimitInput(text(formData, 'perUserLimit'))
  if (!maxRedemptions.ok || !perUserLimit.ok) return state(false, 'invalid_limit')

  // Scope is either "all products" (no restriction) or an explicit list. The
  // checkbox values come from the browser, so each one is checked against the
  // slug format and deduplicated here rather than trusted.
  const scope = text(formData, 'scope')
  let productIds: string[] | undefined
  if (scope === 'selected') {
    const ids = formData
      .getAll('productIds')
      .filter((value): value is string => typeof value === 'string' && value !== '')
    const unique = [...new Set(ids)]
    if (unique.length === 0 || unique.length > 200) return state(false, 'invalid_products')
    if (!unique.every(isShopSlugFormat)) return state(false, 'invalid_products')
    productIds = unique
  }

  try {
    await createShopDiscount({
      code,
      kind,
      value,
      minSubtotalAgorot: minSubtotal.agorot ?? 0,
      ...(productIds ? { productIds } : {}),
      startsAt: startsAt.date,
      endsAt: endsAt.date,
      maxRedemptions: maxRedemptions.value,
      perUserLimit: perUserLimit.value,
      createdBy: access.session.user.email ?? null,
    })
    await recordAuditEvent({
      ...auditActor(access.session.user),
      action: 'shop.discount.create',
      targetType: 'shop_discount',
      targetId: code,
      metadata: { kind },
    })
    revalidateAdminViews()
    return state(true, 'created')
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return state(false, 'duplicate_code')
    }
    console.error(
      `[shop] create discount failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    return state(false, 'error')
  }
}

/** Deletes a code permanently. The admin check happens here as well. */
export async function deleteDiscountAction(
  _previous: DiscountActionState,
  formData: FormData,
): Promise<DiscountActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return state(false, 'forbidden')

  const id = text(formData, 'id')
  try {
    const deleted = await deleteShopDiscount(id)
    if (!deleted) return state(false, 'not_found')
    await recordAuditEvent({
      ...auditActor(access.session.user),
      action: 'shop.discount.delete',
      targetType: 'shop_discount',
      targetId: id,
    })
    revalidateAdminViews()
    return state(true, 'deleted')
  } catch (error) {
    console.error(
      `[shop] discount delete failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return state(false, 'error')
  }
}

/** Pauses or resumes a code. The id is checked here, not only in the page. */
export async function setDiscountActiveAction(
  _previous: DiscountActionState,
  formData: FormData,
): Promise<DiscountActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return state(false, 'forbidden')

  const id = text(formData, 'id')
  const active = formData.get('active') === 'true'
  try {
    const updated = await setShopDiscountActive(id, active)
    if (!updated) return state(false, 'not_found')
    await recordAuditEvent({
      ...auditActor(access.session.user),
      action: 'shop.discount.set_active',
      targetType: 'shop_discount',
      targetId: id,
      metadata: { active },
    })
    revalidateAdminViews()
    return state(true, active ? 'resumed' : 'paused')
  } catch (error) {
    console.error(
      `[shop] discount status failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    return state(false, 'error')
  }
}

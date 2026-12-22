'use server'

import { MongoServerError } from 'mongodb'
import { revalidatePath } from 'next/cache'
import {
  MAX_PRODUCT_PHOTOS,
  isShopBadge,
  isShopColour,
  isShopColourHex,
  isShopSlugFormat,
  isShopTheme,
} from '@/features/shop/product'
import { slugifyProductName, type ProductActionState } from '@/features/shop/adminProduct'
import {
  agorotFromIls,
  parseMoneyInput,
  parseSaleEndInput,
  resolveShopPrice,
} from '@/features/shop/pricing'
import { requireAdminSession } from '../auth/admin'
import { auditActor, recordAuditEvent } from '../audit/log'
import { getShopPricing } from './config'
import { syncProductDiscounts } from './discounts'
import { deleteShopImage, saveShopImage } from './images'
import { notifyPriceWatchers } from './priceNotify'
import {
  createProduct,
  getProductDoc,
  setProductActive,
  setProductDeleted,
  updateProduct,
  type ShopProductInput,
} from './products'

const MAX_NAME = 80
const MAX_DESCRIPTION = 400

function text(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * The price a shopper would pay for one product, in agorot, or null when no
 * price is configured. An edit that lowers this figure is a price drop, and
 * confirmed price watchers hear about it once.
 */
function effectivePriceAgorot(
  fields: {
    priceAgorot?: number | null
    salePriceAgorot?: number | null
    saleEndsAt?: Date | null
  },
  now: Date,
): number | null {
  const resolved = resolveShopPrice(getShopPricing()?.unitPrice ?? null, fields, now)
  return resolved === null ? null : Math.round(resolved.unitPrice * 100)
}

function isLocalImageUrl(value: string): boolean {
  return (
    /^\/merch\/shirt-collection\/[a-z0-9-]+\.png$/.test(value) ||
    /^\/api\/shop\/images\/[a-f0-9]{24}$/.test(value)
  )
}

type Parsed = { ok: true; input: Omit<ShopProductInput, 'gallery'> } | { ok: false; message: string }

function parseFields(formData: FormData): Parsed {
  const name = text(formData, 'name')
  if (name.length < 2 || name.length > MAX_NAME) return { ok: false, message: 'invalid_name' }

  const colour = formData.get('colour')
  if (!isShopColour(colour)) return { ok: false, message: 'invalid_colour' }

  // The colour picker is optional; when sent it must be a plain hex, so a
  // pasted script or an arbitrary CSS value can never reach the storefront.
  const rawColourHex = text(formData, 'colourHex')
  if (rawColourHex !== '' && !isShopColourHex(rawColourHex)) {
    return { ok: false, message: 'invalid_colour' }
  }

  const theme = text(formData, 'newTheme') || text(formData, 'theme')
  if (!isShopTheme(theme)) return { ok: false, message: 'invalid_theme' }

  const rawBadge = text(formData, 'badge')
  const badge = rawBadge === '' ? null : rawBadge
  if (badge !== null && !isShopBadge(badge)) return { ok: false, message: 'invalid_badge' }

  const descriptionHe = text(formData, 'descriptionHe')
  const descriptionEn = text(formData, 'descriptionEn')
  if (
    descriptionHe.length === 0 ||
    descriptionEn.length === 0 ||
    descriptionHe.length > MAX_DESCRIPTION ||
    descriptionEn.length > MAX_DESCRIPTION
  ) {
    return { ok: false, message: 'invalid_description' }
  }

  const price = parseMoneyInput(text(formData, 'price'))
  if (!price.ok) return { ok: false, message: 'invalid_price' }
  const salePrice = parseMoneyInput(text(formData, 'salePrice'))
  if (!salePrice.ok) return { ok: false, message: 'invalid_sale_price' }
  const saleEnd = parseSaleEndInput(text(formData, 'saleEndsAt'))
  if (!saleEnd.ok) return { ok: false, message: 'invalid_sale_end' }

  if (salePrice.agorot !== null) {
    // A sale must be below whatever the normal price will be: the product's
    // own price when set, otherwise the env base price. Refusing here keeps a
    // mistaken edit from displaying (and charging) a "sale" that costs more.
    const baseAgorot =
      price.agorot ??
      (() => {
        const envPrice = getShopPricing()?.unitPrice
        return envPrice === undefined ? null : agorotFromIls(envPrice)
      })()
    if (baseAgorot !== null && salePrice.agorot >= baseAgorot) {
      return { ok: false, message: 'invalid_sale_price' }
    }
  }

  return {
    ok: true,
    input: {
      slug: text(formData, 'slug'),
      name,
      colour,
      colourHex: rawColourHex === '' ? null : rawColourHex.toLowerCase(),
      theme,
      badge,
      description: { he: descriptionHe, en: descriptionEn },
      priceAgorot: price.agorot,
      salePriceAgorot: salePrice.agorot,
      saleEndsAt: saleEnd.date,
    },
  }
}

function state(ok: boolean, message: string): ProductActionState {
  return { ok, message }
}

/**
 * Coupon ids ticked in the product form. Only a 24-character hex id can reach
 * the database write, and duplicates collapse, so the browser cannot turn a
 * checkbox value into an arbitrary query.
 */
function selectedCouponIds(formData: FormData): string[] {
  const ids = formData
    .getAll('couponIds')
    .filter((value): value is string => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value))
  return [...new Set(ids)]
}

function revalidateCatalogue(): void {
  revalidatePath('/shop')
  revalidatePath('/en/shop')
  revalidatePath('/admin/products')
  revalidatePath('/en/admin/products')
}

/**
 * Builds the photo list from the kept existing photos plus newly uploaded
 * files. A design carries between one and MAX_PRODUCT_PHOTOS photos, in the
 * order the admin sees them: existing gallery first, new uploads after.
 */
async function resolveGallery(
  formData: FormData,
  existing: readonly string[],
): Promise<
  { ok: true; gallery: string[]; removed: string[] } | { ok: false; message: string }
> {
  const removed = new Set(
    formData
      .getAll('removePhoto')
      .filter((value): value is string => typeof value === 'string'),
  )
  const current = formData
    .getAll('currentPhoto')
    .filter((value): value is string => typeof value === 'string' && value !== '')
  const kept = (current.length > 0 ? current : existing).filter((url) => !removed.has(url))

  const uploads = formData
    .getAll('photos')
    .filter((value): value is File => value instanceof File && value.size > 0)
  if (kept.length + uploads.length > MAX_PRODUCT_PHOTOS) {
    return { ok: false, message: 'too_many_photos' }
  }

  const gallery = [...kept]
  for (const upload of uploads) {
    try {
      gallery.push(await saveShopImage(upload))
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error && error.message.includes('too large')
          ? 'image_too_large'
          : 'invalid_image',
      }
    }
  }

  if (gallery.length === 0) return { ok: false, message: 'missing_photo' }
  if (!gallery.every(isLocalImageUrl)) return { ok: false, message: 'invalid_image' }

  return { ok: true, gallery, removed: [...removed] }
}

export async function createProductAction(
  _previous: ProductActionState,
  formData: FormData,
): Promise<ProductActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return state(false, 'forbidden')

  const parsed = parseFields(formData)
  if (!parsed.ok) return state(false, parsed.message)
  const slug = parsed.input.slug || slugifyProductName(parsed.input.name)
  if (!isShopSlugFormat(slug)) return state(false, 'invalid_slug')

  const gallery = await resolveGallery(formData, [])
  if (!gallery.ok) return state(false, gallery.message)

  try {
    await createProduct({ ...parsed.input, slug, gallery: gallery.gallery })
    await recordAuditEvent({
      ...auditActor(access.session.user),
      action: 'shop.product.create',
      targetType: 'shop_product',
      targetId: slug,
    })
    // Coupon scoping is a secondary write: a failure here must not report the
    // already-created product as failed, so it is logged and the product stands.
    await syncProductDiscounts(slug, selectedCouponIds(formData)).catch((error: unknown) => {
      console.error(
        `[shop] syncing coupons for ${slug} failed: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      )
    })
    revalidateCatalogue()
    revalidatePath(`/shop/products/${slug}`)
    revalidatePath(`/en/shop/products/${slug}`)
    return state(true, 'created')
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return state(false, 'duplicate_slug')
    }
    console.error(
      `[shop] create product failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    return state(false, 'error')
  }
}

export async function updateProductAction(
  _previous: ProductActionState,
  formData: FormData,
): Promise<ProductActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return state(false, 'forbidden')

  const slug = text(formData, 'slug')
  if (!isShopSlugFormat(slug)) return state(false, 'invalid_slug')
  const parsed = parseFields(formData)
  if (!parsed.ok) return state(false, parsed.message)

  const existing = await getProductDoc(slug).catch(() => null)
  if (!existing) return state(false, 'not_found')

  const previousPriceAgorot = effectivePriceAgorot(existing, new Date())

  const gallery = await resolveGallery(formData, existing.gallery)
  if (!gallery.ok) return state(false, gallery.message)

  try {
    await updateProduct(slug, {
      name: parsed.input.name,
      colour: parsed.input.colour,
      colourHex: parsed.input.colourHex,
      theme: parsed.input.theme,
      badge: parsed.input.badge,
      description: parsed.input.description,
      gallery: gallery.gallery,
      priceAgorot: parsed.input.priceAgorot,
      salePriceAgorot: parsed.input.salePriceAgorot,
      saleEndsAt: parsed.input.saleEndsAt,
    })
    await recordAuditEvent({
      ...auditActor(access.session.user),
      action: 'shop.product.update',
      targetType: 'shop_product',
      targetId: slug,
    })
    await syncProductDiscounts(slug, selectedCouponIds(formData)).catch((error: unknown) => {
      console.error(
        `[shop] syncing coupons for ${slug} failed: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      )
    })
    // A removed photo is only deleted once the product no longer references it;
    // a failed edit above leaves the bytes alone.
    await Promise.all(
      gallery.removed.map((url) =>
        deleteShopImage(url).catch((error: unknown) => {
          console.error(
            `[shop] deleting a removed photo failed: ${
              error instanceof Error ? error.message : 'unknown error'
            }`,
          )
        }),
      ),
    )
    const nextPriceAgorot = effectivePriceAgorot(parsed.input, new Date())
    if (
      previousPriceAgorot !== null &&
      nextPriceAgorot !== null &&
      nextPriceAgorot < previousPriceAgorot
    ) {
      // The edit is already saved. A mail or database failure here must not
      // turn a successful price change into an error for the admin.
      await notifyPriceWatchers(slug, nextPriceAgorot, {
        previousPriceAgorot,
      }).catch((error: unknown) => {
        console.error(
          `[shop] price-drop mail for ${slug} failed: ${
            error instanceof Error ? error.message : 'unknown error'
          }`,
        )
      })
    }
    revalidateCatalogue()
    revalidatePath(`/shop/products/${slug}`)
    revalidatePath(`/en/shop/products/${slug}`)
    return state(true, 'saved')
  } catch (error) {
    console.error(
      `[shop] update product failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    return state(false, 'error')
  }
}

export async function setProductActiveAction(
  _previous: ProductActionState,
  formData: FormData,
): Promise<ProductActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return state(false, 'forbidden')

  const slug = text(formData, 'slug')
  const active = formData.get('active') === 'true'
  if (!isShopSlugFormat(slug)) return state(false, 'invalid_slug')

  try {
    const updated = await setProductActive(slug, active)
    if (!updated) return state(false, 'not_found')
    await recordAuditEvent({
      ...auditActor(access.session.user),
      action: 'shop.product.set_active',
      targetType: 'shop_product',
      targetId: slug,
      metadata: { active },
    })
    revalidateCatalogue()
    revalidatePath(`/shop/products/${slug}`)
    revalidatePath(`/en/shop/products/${slug}`)
    return state(true, active ? 'restored' : 'archived')
  } catch (error) {
    console.error(
      `[shop] product status failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    return state(false, 'error')
  }
}

/**
 * Moves a design to the trash, or restores it. Trashing unpublishes it from the
 * shop immediately but keeps the row and photos for the retention window; the
 * admin list purges anything older on its next read.
 */
export async function setProductDeletedAction(
  _previous: ProductActionState,
  formData: FormData,
): Promise<ProductActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return state(false, 'forbidden')

  const slug = text(formData, 'slug')
  const deleted = formData.get('deleted') === 'true'
  if (!isShopSlugFormat(slug)) return state(false, 'invalid_slug')

  try {
    const updated = await setProductDeleted(slug, deleted)
    if (!updated) return state(false, 'not_found')
    await recordAuditEvent({
      ...auditActor(access.session.user),
      action: 'shop.product.set_deleted',
      targetType: 'shop_product',
      targetId: slug,
      metadata: { deleted },
    })
    revalidateCatalogue()
    revalidatePath(`/shop/products/${slug}`)
    revalidatePath(`/en/shop/products/${slug}`)
    return state(true, deleted ? 'deleted' : 'undeleted')
  } catch (error) {
    console.error(
      `[shop] product trash failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    return state(false, 'error')
  }
}


'use server'

import { MongoServerError } from 'mongodb'
import { revalidatePath } from 'next/cache'
import {
  MAX_PRODUCT_PHOTOS,
  isShopBadge,
  isShopColour,
  isShopSlugFormat,
  isShopTheme,
} from '@/features/shop/product'
import { slugifyProductName, type ProductActionState } from '@/features/shop/adminProduct'
import {
  agorotFromIls,
  parseMoneyInput,
  parseSaleEndInput,
} from '@/features/shop/pricing'
import { requireAdminSession } from '../auth/admin'
import { getShopPricing } from './config'
import { deleteShopImage, saveShopImage } from './images'
import {
  createProduct,
  getProductDoc,
  setProductActive,
  updateProduct,
  type ShopProductInput,
} from './products'

const MAX_NAME = 80
const MAX_DESCRIPTION = 400

function text(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim() : ''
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

  const gallery = await resolveGallery(formData, existing.gallery)
  if (!gallery.ok) return state(false, gallery.message)

  try {
    await updateProduct(slug, {
      name: parsed.input.name,
      colour: parsed.input.colour,
      theme: parsed.input.theme,
      badge: parsed.input.badge,
      description: parsed.input.description,
      gallery: gallery.gallery,
      priceAgorot: parsed.input.priceAgorot,
      salePriceAgorot: parsed.input.salePriceAgorot,
      saleEndsAt: parsed.input.saleEndsAt,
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


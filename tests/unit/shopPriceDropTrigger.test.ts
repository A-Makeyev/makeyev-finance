import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({ requireAdminSession: vi.fn() }))
const products = vi.hoisted(() => ({
  getProductDoc: vi.fn(),
  updateProduct: vi.fn(),
  createProduct: vi.fn(),
  setProductActive: vi.fn(),
  setProductDeleted: vi.fn(),
}))
const images = vi.hoisted(() => ({ saveShopImage: vi.fn(), deleteShopImage: vi.fn() }))
const discounts = vi.hoisted(() => ({ syncProductDiscounts: vi.fn() }))
const priceNotify = vi.hoisted(() => ({ notifyPriceWatchers: vi.fn() }))
const config = vi.hoisted(() => ({ getShopPricing: vi.fn() }))

const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))
vi.mock('@/server/auth/admin', () => auth)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))
vi.mock('@/server/shop/products', () => products)
vi.mock('@/server/shop/images', () => images)
vi.mock('@/server/shop/discounts', () => discounts)
vi.mock('@/server/shop/priceNotify', () => priceNotify)
vi.mock('@/server/shop/config', () => config)
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

import { updateProductAction } from '@/server/shop/productActions'

const SLUG = 'short-that'
const PHOTO = `/merch/shirt-collection/${SLUG}-front.png`

function form(fields: Record<string, string> = {}): FormData {
  const data = new FormData()
  data.set('slug', SLUG)
  data.set('name', 'Are You Gonna Short That')
  data.set('colour', 'charcoal')
  data.set('theme', 'bulls-bears')
  data.set('badge', '')
  data.set('colourHex', '')
  data.set('descriptionHe', 'תיאור')
  data.set('descriptionEn', 'Description')
  data.set('price', '89')
  data.set('salePrice', '')
  data.set('saleEndsAt', '')
  data.set('currentPhoto', PHOTO)
  for (const [key, value] of Object.entries(fields)) {
    if (value === '') data.delete(key)
    else data.set(key, value)
  }
  return data
}

beforeEach(() => {
  auth.requireAdminSession.mockReset()
  products.getProductDoc.mockReset()
  products.updateProduct.mockReset()
  images.saveShopImage.mockReset()
  images.deleteShopImage.mockReset()
  discounts.syncProductDiscounts.mockReset()
  priceNotify.notifyPriceWatchers.mockReset()
  config.getShopPricing.mockReset()

  auth.requireAdminSession.mockResolvedValue({
    ok: true,
    session: { user: { id: 'admin-1', role: 'admin' } },
  })
  config.getShopPricing.mockReturnValue(null)
  products.getProductDoc.mockResolvedValue({
    slug: SLUG,
    gallery: [PHOTO],
    priceAgorot: 8900,
    salePriceAgorot: null,
    saleEndsAt: null,
  })
  products.updateProduct.mockResolvedValue(undefined)
  discounts.syncProductDiscounts.mockResolvedValue(undefined)
  priceNotify.notifyPriceWatchers.mockResolvedValue({ claimed: 0, sent: 0, failed: 0 })
})

describe('updateProductAction price-drop mail', () => {
  it('mails watchers when the base price is lowered', async () => {
    const result = await updateProductAction({ ok: false, message: '' }, form({ price: '69' }))

    expect(result).toEqual({ ok: true, message: 'saved' })
    expect(priceNotify.notifyPriceWatchers).toHaveBeenCalledWith(SLUG, 6900, {
      previousPriceAgorot: 8900,
    })
  })

  it('mails subscribers when a sale starts below the base price', async () => {
    await updateProductAction({ ok: false, message: '' }, form({ salePrice: '49.9' }))

    expect(priceNotify.notifyPriceWatchers).toHaveBeenCalledWith(SLUG, 4990, {
      previousPriceAgorot: 8900,
    })
  })

  it('does not mail when the price rises', async () => {
    await updateProductAction({ ok: false, message: '' }, form({ price: '99' }))

    expect(priceNotify.notifyPriceWatchers).not.toHaveBeenCalled()
  })

  it('does not mail when the price is unchanged', async () => {
    await updateProductAction({ ok: false, message: '' }, form())

    expect(priceNotify.notifyPriceWatchers).not.toHaveBeenCalled()
  })

  it('does not mail when a sale ends and the price goes back up', async () => {
    products.getProductDoc.mockResolvedValue({
      slug: SLUG,
      gallery: [PHOTO],
      priceAgorot: 8900,
      salePriceAgorot: 6900,
      saleEndsAt: new Date('2030-01-01T00:00:00Z'),
    })

    await updateProductAction({ ok: false, message: '' }, form())

    expect(priceNotify.notifyPriceWatchers).not.toHaveBeenCalled()
  })

  it('still saves the edit when the mail run fails', async () => {
    priceNotify.notifyPriceWatchers.mockRejectedValue(new Error('provider down'))

    const result = await updateProductAction({ ok: false, message: '' }, form({ price: '69' }))

    expect(result).toEqual({ ok: true, message: 'saved' })
    expect(products.updateProduct).toHaveBeenCalled()
  })
})

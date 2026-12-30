'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { FadeList } from '@/components/ui/Fade'
import { useTranslation } from 'react-i18next'
import { FaMinus, FaPlus, FaShoppingBag, FaTrashAlt, FaTimes } from 'react-icons/fa'
import { Link } from '@/router'
import { formatCurrency, formatSignedCurrency } from '@/lib/format'
import {
  SHOP_IMAGE_HEIGHT,
  SHOP_IMAGE_WIDTH,
} from './product'
import { shopOrderTotal, shopSubtotal, type ShopPricedLine } from './order'
import { isShopCountryCode } from './countries'
import {
  resolveShopShippingRate,
  SHOP_DOMESTIC_COUNTRY,
  type ShopShippingRate,
} from './shipping'
import {
  cartUnits,
  removeFromCart,
  setCartQuantity,
  useShopState,
} from './cartStore'
import { useDiscountPreview } from './ShopDiscountCode'
import { useFindShopDesign } from './ShopCatalogContext'
import { ShopImage } from './ShopImage'

interface CartDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  unitPrice: number | null
  shipping: number | null
  shippingRates: readonly ShopShippingRate[]
  paypalReady: boolean
}

/**
 * The bag. Radix Dialog supplies focus trapping, Escape handling and the
 * labelled modal semantics, so the drawer works from the keyboard and on
 * touch rather than only with a mouse.
 */
export function CartDrawer({
  open,
  onOpenChange,
  unitPrice,
  shipping,
  shippingRates,
  paypalReady,
}: CartDrawerProps) {
  const { t, i18n } = useTranslation()
  const rtl = i18n.dir() === 'rtl'
  const findDesign = useFindShopDesign()
  const state = useShopState()

  const units = cartUnits(state.cart)
  // Each line is priced from its own design; the env price is only the
  // fallback when the catalogue came from the static seed. Missing any price
  // closes the summary rather than showing a partial total.
  const pricedLines = state.cart.map((line) => {
    const design = findDesign(line.productId)
    const linePrice = design?.unitPrice ?? unitPrice
    return linePrice === null || linePrice === undefined
      ? null
      : ({ unitPrice: linePrice, quantity: line.quantity } satisfies ShopPricedLine)
  })
  const allPriced = pricedLines.every((line) => line !== null)
  const priced = pricedLines.filter((line): line is ShopPricedLine => line !== null)
  const countryCode = isShopCountryCode(state.checkout.countryCode)
    ? state.checkout.countryCode
    : SHOP_DOMESTIC_COUNTRY
  const destinationShipping = resolveShopShippingRate(countryCode, shipping, shippingRates)
  const hasPricing = allPriced && destinationShipping !== null
  const subtotal = allPriced ? shopSubtotal(priced) : null
  const total =
    hasPricing && destinationShipping !== null
      ? shopOrderTotal(priced, destinationShipping)
      : null
  const previewState = useDiscountPreview(
    state.discountCode,
    state.cart,
    subtotal,
    destinationShipping,
    countryCode,
  )
  const preview = previewState.status === 'ready' ? previewState.preview : null

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="shop-overlay fixed inset-0 z-[1300] bg-black/50 backdrop-blur-sm" />
        <Dialog.Content
          className={`shop-scope shop-cart shop-cart-drawer shop-drawer-${rtl ? 'rtl' : 'ltr'} fixed inset-y-0 end-0 z-[1301] flex w-full max-w-md flex-col border-2 border-line-soft bg-surface-page shadow-2xl outline-none focus-visible:ring-2 focus-visible:ring-soft-blue`}
          data-testid="shop-bag-drawer"
        >
          <div className="flex items-center justify-between border-b border-line-soft px-5 py-4">
            <div>
              <Dialog.Title className="text-lg font-bold text-ink">
                {t('shop.bagTitle')}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-sm text-ink-muted">
                {units === 0
                  ? t('shop.bagEmpty')
                  : units === 1
                    ? t('shop.bagCountOne')
                    : t('shop.bagCount', { count: units })}
              </Dialog.Description>
            </div>
            <Dialog.Close
              className="rounded-full border border-line-soft p-2 text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
              aria-label={t('shop.close')}
              data-testid="shop-bag-close"
            >
              <FaTimes className="h-4 w-4" aria-hidden />
            </Dialog.Close>
          </div>

          {state.cart.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
              <span
                className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-surface-soft text-ink-muted"
                aria-hidden
              >
                <FaShoppingBag className="h-6 w-6" />
              </span>
              <div>
                <p className="text-lg font-semibold text-ink">{t('shop.bagEmpty')}</p>
                <p className="mt-1 text-base text-ink-muted">{t('shop.bagEmptyHint')}</p>
              </div>
              <Dialog.Close asChild>
                <Link
                  to="/shop"
                  className="rounded-full bg-ink px-5 py-2.5 text-base font-semibold text-surface-card transition-colors hover:bg-ink/90"
                >
                  {t('shop.bagEmptyCta')}
                </Link>
              </Dialog.Close>
            </div>
          ) : (
            <FadeList
              items={state.cart}
              keyOf={(line) => `${line.productId}:${line.size}`}
              className="flex-1 divide-y divide-line-soft overflow-y-auto px-5"
              itemClassName="flex items-center gap-3 py-4"
              itemProps={() => ({ 'data-testid': 'shop-bag-line' })}
              render={(line) => {
                const design = findDesign(line.productId)
                if (!design) return null
                const lineUnitPrice = design.unitPrice ?? unitPrice
                const lineCompareAtPrice = design.compareAtPrice ?? null
                const linePercentOff = design.percentOff ?? null
                return (
                  <>
                    <Link
                      to={`/shop/products/${design.slug}`}
                      onClick={() => onOpenChange(false)}
                      className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                      aria-label={t('shop.viewProductNamed', { design: design.name })}
                    >
                      <ShopImage
                        src={design.gallery[0]}
                        alt={design.name}
                        width={SHOP_IMAGE_WIDTH}
                        height={SHOP_IMAGE_HEIGHT}
                        sizes="80px"
                        withLoader
                        className="shop-image-glass aspect-[4/5] w-20 rounded-lg object-contain"
                      />
                    </Link>
                    {/* Same reading order as the full bag page: the photo and
                        the details sit on one line, and the remove button,
                        the line total and the quantity share one short column
                        at the end so a buyer does not track across the row. */}
                    <div className="flex min-w-0 flex-1 flex-col justify-center">
                      <div className="min-w-0">
                        <Link
                          to={`/shop/products/${design.slug}`}
                          onClick={() => onOpenChange(false)}
                          className="block truncate text-base font-semibold text-ink underline-offset-4 hover:underline"
                        >
                          {design.name}
                        </Link>
                        <p className="mt-0.5 text-sm text-ink-muted">
                          {t('shop.sizeLabel')}: <span dir="ltr">{line.size}</span>
                        </p>
                        {lineUnitPrice !== null && (
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-ink-muted">
                            <span>
                              {formatCurrency(lineUnitPrice)} {t('shop.each')}
                            </span>
                            {lineCompareAtPrice !== null && (
                              <span className="line-through" data-testid="shop-bag-compare-price">
                                <span className="sr-only">{t('shop.priceWas')} </span>
                                {formatCurrency(lineCompareAtPrice)}
                              </span>
                            )}
                            {linePercentOff !== null && (
                              <span className="rounded-full bg-[var(--shop-sale-fill)] px-1.5 py-0.5 text-[11px] font-bold text-white">
                                {t('shop.percentOff', { percent: linePercentOff })}
                              </span>
                            )}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => removeFromCart(line.productId, line.size)}
                        className="rounded p-1.5 text-ink-muted transition-colors hover:bg-surface-soft hover:text-danger"
                        aria-label={`${t('shop.remove')} ${design.name}`}
                        data-testid="shop-bag-remove"
                      >
                        <FaTrashAlt className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      {lineUnitPrice !== null && (
                        <p className="text-base font-semibold text-ink">
                          {formatCurrency(lineUnitPrice * line.quantity)}
                        </p>
                      )}
                      <div className="inline-flex items-center rounded-full border border-line-strong">
                          <button
                            type="button"
                            onClick={() =>
                              setCartQuantity(line.productId, line.size, line.quantity - 1)
                            }
                            className="p-2 text-ink-muted hover:text-ink"
                            aria-label={t('shop.decreaseQuantity')}
                            data-testid="shop-bag-decrease"
                          >
                            <FaMinus className="h-3 w-3" aria-hidden />
                          </button>
                          <span
                            className="min-w-[28px] text-center text-base font-semibold text-ink"
                            data-testid="shop-bag-quantity"
                          >
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setCartQuantity(line.productId, line.size, line.quantity + 1)
                            }
                            className="p-2 text-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label={t('shop.increaseQuantity')}
                            data-testid="shop-bag-increase"
                          >
                            <FaPlus className="h-3 w-3" aria-hidden />
                          </button>
                        </div>
                    </div>
                  </>
                )
              }}
            />
          )}

          {state.cart.length > 0 && (
            <div className="border-t border-line-soft bg-surface-card px-5 py-4">
              <dl className="space-y-2 text-base">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">{t('shop.itemsLabel')}</dt>
                  <dd className="font-medium text-ink">{units}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">{t('shop.subtotalLabel')}</dt>
                  <dd className="font-medium text-ink">
                    {subtotal === null ? t('shop.priceUnavailable') : formatCurrency(subtotal)}
                  </dd>
                </div>
                {preview !== null && preview.discount > 0 && (
                  <div className="flex justify-between gap-3" data-testid="shop-bag-discount">
                    <dt className="text-ink-muted">{t('shop.discount.discountLabel')}</dt>
                    <dd className="font-medium text-danger">
                      {formatSignedCurrency(-preview.discount)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">{t('shop.shippingLabel')}</dt>
                  <dd className="font-medium text-ink">
                    {destinationShipping === null
                      ? t('shop.priceUnavailable')
                      : preview?.shipping === 0 || destinationShipping === 0
                        ? t('shop.shippingFree')
                        : formatCurrency(preview?.shipping ?? destinationShipping)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-line-soft pt-2 text-base">
                  <dt className="font-semibold text-ink">{t('shop.totalLabel')}</dt>
                  <dd
                    className="font-bold text-ink"
                    data-testid="shop-bag-total"
                  >
                    {preview !== null
                      ? formatCurrency(preview.total)
                      : total === null
                        ? t('shop.priceUnavailable')
                        : formatCurrency(total)}
                  </dd>
                </div>
              </dl>

              {hasPricing && paypalReady ? (
                <Link
                  to="/shop/bag"
                  onClick={() => onOpenChange(false)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#ffc439] px-5 py-3 text-base font-semibold text-[#111] transition-colors hover:bg-[#f2ba36]"
                  data-testid="shop-bag-checkout"
                >
                  {t('shop.checkout')}
                </Link>
              ) : (
                <span
                  className="mt-3 inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-full bg-[#ffc439] px-5 py-3 text-base font-semibold text-[#111] opacity-60"
                  aria-disabled="true"
                  data-testid="shop-bag-checkout"
                >
                  {t('shop.checkout')}
                </span>
              )}
              {(!paypalReady || !hasPricing) && (
                <p
                  className="mt-2 text-center text-xs text-ink-muted"
                  role="status"
                  data-testid="shop-bag-unavailable"
                >
                  {allPriced && destinationShipping === null
                    ? t('shop.shippingUnavailable')
                    : t('shop.checkoutUnavailable')}
                </p>
              )}

            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FaArrowLeft,
  FaArrowRight,
  FaMinus,
  FaPlus,
  FaShoppingBag,
  FaTrashAlt,
} from 'react-icons/fa'
import { Link, useSearchParams } from '@/router'
import { formatCurrency, formatSignedCurrency } from '@/lib/format'
import {
  SHOP_IMAGE_HEIGHT,
  SHOP_IMAGE_WIDTH,
  sortShopDesigns,
  type ShopDesign,
} from './product'
import { shopOrderTotal, shopSubtotal, type ShopPricedLine } from './order'
import type { SavedAddressView } from './adminAddress'
import { parseShopCheckout } from './address'
import { requestShopCheckout } from './checkout'
import { isShopCountryCode } from './countries'
import {
  resolveShopShippingRate,
  SHOP_DOMESTIC_COUNTRY,
  type ShopShippingRate,
} from './shipping'
import { trackShopEvent } from './analytics'
import {
  cartUnits,
  checkoutDetails,
  clearCart,
  removeFromCart,
  setCartQuantity,
  setDiscountCode,
  useShopHydrated,
  useShopState,
} from './cartStore'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ShopCheckoutForm } from './ShopCheckoutForm'
import { DiscountCodeForm, useDiscountPreview } from './ShopDiscountCode'
import { ProductCard } from './ProductCard'
import { PayPalMark } from './PayPalMark'
import { useFindShopDesign, useShopDesigns } from './ShopCatalogContext'
import { ShopImage } from './ShopImage'
import { ShopPriceAlert } from './ShopPriceAlert'
import { ShopMarketing } from './ShopMarketing'
import {
  forgetPriceAlertStatus,
  rememberPriceAlertStatus,
} from './priceAlertMemory'

interface ShopBagProps {
  unitPrice: number | null
  shipping: number | null
  shippingRates: readonly ShopShippingRate[]
  paypalReady: boolean
  /** The signed-in buyer's email, used only to prefill the checkout form. */
  buyerEmail: string | null
  /** Saved delivery addresses for signed-in buyers, used to prefill checkout. */
  savedAddresses?: SavedAddressView[]
  /** Subscription state for the signed-in buyer's email, or null when unknown. */
  priceAlertStatus?: 'active' | 'pending' | 'unsubscribed' | null
  /** Signed-in buyers can save the checkout address to their account. */
  canSaveAddress?: boolean
  /** True when the mail provider is configured, so price alerts can be sent. */
  priceNotifyReady: boolean
}

/**
 * The full-page bag, for buyers who prefer a page to the drawer. Both read the
 * same store and post the same validated cart, so they cannot disagree.
 */
export function ShopBag({
  unitPrice,
  shipping,
  shippingRates,
  paypalReady,
  buyerEmail,
  savedAddresses,
  priceAlertStatus,
  canSaveAddress = false,
  priceNotifyReady,
}: ShopBagProps) {
  const { t, i18n } = useTranslation()
  const designs = useShopDesigns()
  const findDesign = useFindShopDesign()
  const [params] = useSearchParams()
  const canceled = params.get('canceled') === '1'
  const notify = params.get('notify')
  const state = useShopState()
  const hydrated = useShopHydrated()

  useEffect(() => {
    if (notify === 'price_confirmed') rememberPriceAlertStatus('active')
    else if (notify === 'price_unsubscribed') forgetPriceAlertStatus()
  }, [notify])

  const effectivePriceAlertStatus =
    notify === 'price_confirmed'
      ? 'active'
      : notify === 'price_unsubscribed'
        ? 'unsubscribed'
        : priceAlertStatus
  const marketingNotice =
    notify === 'marketing_confirmed'
      ? t('shop.marketing.confirmed')
      : notify === 'marketing_unsubscribed'
        ? t('shop.marketing.unsubscribed')
        : notify === 'marketing_invalid'
          ? t('shop.marketing.invalid')
          : null
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [addressError, setAddressError] = useState<string | null>(null)
  const [clearOpen, setClearOpen] = useState(false)

  const locale = i18n.language.startsWith('en') ? 'en' : 'he'
  const BackIcon = i18n.dir() === 'rtl' ? FaArrowRight : FaArrowLeft
  const units = cartUnits(state.cart)
  // Popular designs: the buyer's own saved favourites lead, then recently
  // viewed ones, then the best rated designs fill the rest. First one wins per
  // design, so the same shirt never appears twice in the row.
    const savedDesigns: ShopDesign[] = []
  for (const slug of state.wishlist) {
    const design = findDesign(slug)
    if (design && !savedDesigns.some((saved) => saved.slug === design.slug)) {
      savedDesigns.push(design)
    }
  }
  const viewedDesigns = state.viewed
    .map((slug) => findDesign(slug))
    .filter((design): design is ShopDesign => design !== null)
  const cartSlugs = new Set(state.cart.map((line) => line.productId))
  const suggestionPool = new Map<string, ShopDesign>()
  for (const design of [
    ...savedDesigns,
    ...viewedDesigns,
    ...sortShopDesigns(designs, 'rating'),
  ]) {
    if (!suggestionPool.has(design.slug)) suggestionPool.set(design.slug, design)
  }
  const suggestionDesigns = [...suggestionPool.values()].slice(0, 4)
  // The filled bag fills its main column: every wishlist design leads (even if
  // one is already in the cart), then designs not in the bag, then the rest as
  // a fallback so the row always has at least three designs when the catalogue
  // can provide them.
  const recommendationPool = new Map<string, ShopDesign>()
  for (const design of savedDesigns) recommendationPool.set(design.slug, design)
  for (const design of [...viewedDesigns, ...sortShopDesigns(designs, 'rating')]) {
    if (!cartSlugs.has(design.slug)) recommendationPool.set(design.slug, design)
  }
  for (const design of sortShopDesigns(designs, 'rating')) {
    recommendationPool.set(design.slug, design)
  }
  const recommendationDesigns = [...recommendationPool.values()].slice(0, 4)
  // Prices are per design; the env price is only the seed fallback.
  const pricedLines = state.cart.map((line) => {
    const design = findDesign(line.productId)
    const linePrice = design?.unitPrice ?? unitPrice
    return linePrice === null || linePrice === undefined
      ? null
      : ({ unitPrice: linePrice, quantity: line.quantity } satisfies ShopPricedLine)
  })
  const allPriced = pricedLines.every((line) => line !== null)
  const priced = pricedLines.filter((line): line is ShopPricedLine => line !== null)
  const effectiveCountryCode = isShopCountryCode(state.checkout.countryCode)
    ? state.checkout.countryCode
    : SHOP_DOMESTIC_COUNTRY
  const destinationShipping = resolveShopShippingRate(
    effectiveCountryCode,
    shipping,
    shippingRates,
  )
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
    effectiveCountryCode,
  )
  const preview = previewState.status === 'ready' ? previewState.preview : null
  const discountError =
    previewState.status === 'error' ? t(`shop.discount.errors.${previewState.reason}`) : null

  async function startCheckout() {
    setError(null)
    const details = checkoutDetails(state.checkout)
    if (!parseShopCheckout(details)) {
      setAddressError(t('shop.checkoutForm.error'))
      return
    }
    setAddressError(null)
    setPending(true)
    trackShopEvent('checkout_start')
    const result = await requestShopCheckout(
      state.cart,
      locale,
      details,
      state.discountCode || undefined,
    )
    if (!result.ok) {
      setError(
        result.error === 'sold_out'
          ? result.sizes.length > 0
            ? t('shop.soldOutSizes', { sizes: result.sizes.join(', ') })
            : t('shop.soldOutError')
          : result.error === 'invalid_discount'
            ? t(`shop.discount.errors.${result.reason}`)
            : result.error === 'invalid_address'
              ? t('shop.checkoutForm.error')
              : result.error === 'shipping_unavailable'
                ? t('shop.shippingUnavailable')
              : result.error === 'rate_limited'
              ? t('shop.rateLimited')
              : result.error === 'unavailable'
                ? t('shop.checkoutUnavailable')
                : t('shop.orderError'),
      )
      setPending(false)
      return
    }
    window.location.assign(result.approvalUrl)
  }

  return (
    <div className="shop-page shop-cart below-chrome shop-scope min-h-screen bg-surface-page pb-24">
      <div className="mx-auto w-full max-w-[1140px] px-4 sm:px-6">
        <div className="mt-8">
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface-card px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
            data-testid="shop-back"
          >
            <BackIcon className="h-3 w-3" aria-hidden />
            {t('shop.backToShop')}
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <h1
            className="text-2xl font-bold tracking-tight text-ink sm:text-3xl"
            data-testid="shop-bag-title"
          >
            {t('shop.bagTitle')}
            {units > 0 && <span className="ms-2 font-semibold text-ink-muted">({units})</span>}
          </h1>
          {state.cart.length > 0 && (
            <button
              type="button"
              onClick={() => setClearOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface-card px-4 py-2 text-sm font-semibold text-danger transition-colors duration-300 ease-out hover:border-[var(--danger-fill)] hover:bg-[var(--danger-fill)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
              data-testid="shop-bag-clear"
            >
              <FaTrashAlt className="h-3.5 w-3.5" aria-hidden />
              {t('shop.clearBag')}
            </button>
          )}
        </div>

        {canceled && (
          <p
            className="mt-5 rounded-xl border border-line-soft bg-surface-soft px-4 py-3 text-base text-ink"
            role="status"
            data-testid="shop-canceled"
          >
            {t('shop.canceled')}
          </p>
        )}

        {marketingNotice && (
          <p
            className="mt-5 rounded-xl border border-line-soft bg-surface-card px-4 py-3 text-base text-ink"
            role="status"
            data-testid="shop-marketing-notice"
          >
            {marketingNotice}
          </p>
        )}

        {!hydrated ? (
          <div
            className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start"
            aria-hidden="true"
            data-testid="shop-bag-skeleton"
          >
            <div className="order-1 min-w-0 lg:col-start-1 lg:row-start-1">
              <div className="divide-y divide-line-soft rounded-2xl border border-line-soft bg-surface-card px-4 sm:px-5">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="flex items-center gap-3 py-4 sm:gap-4 sm:py-5">
                    <span className="shop-skeleton aspect-[4/5] w-20 shrink-0 rounded-lg sm:w-24" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <span className="shop-skeleton block h-5 w-1/2 rounded-full" />
                      <span className="shop-skeleton block h-4 w-24 rounded-full" />
                      <span className="shop-skeleton block h-4 w-20 rounded-full" />
                    </div>
                    <div className="flex shrink-0 flex-col items-center gap-2">
                      <span className="shop-skeleton h-4 w-4 rounded-full" />
                      <span className="shop-skeleton block h-5 w-16 rounded-full" />
                      <span className="shop-skeleton block h-8 w-24 rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <aside className="order-2 grid gap-4 sm:grid-cols-2 lg:col-start-2 lg:row-start-1 lg:grid-cols-1 lg:items-start">
              <div className="rounded-2xl border border-line-soft bg-surface-card p-4 sm:p-5">
                <span className="shop-skeleton block h-7 w-24 rounded-full" />
                <div className="mt-4 space-y-3">
                  <span className="shop-skeleton block h-10 w-full rounded-full" />
                  <div className="flex justify-between gap-3">
                    <span className="shop-skeleton block h-5 w-20 rounded-full" />
                    <span className="shop-skeleton block h-5 w-10 rounded-full" />
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="shop-skeleton block h-5 w-20 rounded-full" />
                    <span className="shop-skeleton block h-5 w-24 rounded-full" />
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="shop-skeleton block h-5 w-20 rounded-full" />
                    <span className="shop-skeleton block h-5 w-16 rounded-full" />
                  </div>
                  <div className="flex justify-between gap-3 border-t border-line-soft pt-2">
                    <span className="shop-skeleton block h-6 w-16 rounded-full" />
                    <span className="shop-skeleton block h-6 w-24 rounded-full" />
                  </div>
                </div>
              </div>
              <div className="rounded-2xl border border-line-soft bg-surface-card p-4 sm:col-span-2 sm:p-5 lg:col-span-1">
                <div className="space-y-3">
                  <span className="shop-skeleton block h-5 w-24 rounded-full" />
                  <span className="shop-skeleton block h-10 w-full rounded-full" />
                  <span className="shop-skeleton block h-10 w-full rounded-full" />
                  <span className="shop-skeleton block h-10 w-full rounded-full" />
                  <span className="shop-skeleton block h-12 w-full rounded-full" />
                </div>
              </div>
            </aside>
          </div>
        ) : state.cart.length === 0 ? (
          <>
            <div
              className="mt-6 rounded-2xl border border-line-soft bg-surface-card px-6 py-12 text-center"
              data-testid="shop-bag-empty"
            >
              <span
                className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-surface-soft text-ink-muted"
                aria-hidden
              >
                <FaShoppingBag className="h-6 w-6" />
              </span>
              <p className="mt-4 text-xl font-semibold text-ink">{t('shop.bagEmpty')}</p>
              <p className="mx-auto mt-1 max-w-sm text-base text-ink-muted">
                {t('shop.bagEmptyHint')}
              </p>
              <Link
                to="/shop"
                className="mt-5 inline-flex rounded-full bg-ink px-5 py-2.5 text-base font-semibold text-surface-card transition-colors hover:bg-ink/90"
              >
                {t('shop.bagEmptyCta')}
              </Link>
            </div>

            <section className="mt-12">
              <h2 className="text-xl font-bold tracking-tight text-ink">
                {t('shop.bagSuggestions')}
              </h2>
              <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-4 sm:gap-x-4 lg:gap-x-6">
                {suggestionDesigns.map((design) => (
                  <li key={design.slug}>
                    <ProductCard design={design} unitPrice={unitPrice} align="center" />
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          /* On wide screens the items and the summary/delivery rail share one
             row, so the total is visible without scrolling past the list. On
             phones the order stays items, then summary. */
          <div className="mt-7 flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
            {/* The main column stacks the items card and the suggestions under
                it. `contents` on phones lets the aside sit between the two,
                while on wide screens it is one independent column beside the
                aside, so the aside's height never leaves a gap above the
                suggestions. */}
            <div className="contents min-w-0 lg:flex lg:flex-col lg:gap-6">
            <div className="order-1 min-w-0">
            <ul className="divide-y divide-line-soft rounded-2xl border border-line-soft bg-surface-card px-4 sm:px-5">
              {state.cart.map((line) => {
                const design = findDesign(line.productId)
                if (!design) return null
                const lineUnitPrice = design.unitPrice ?? unitPrice
                const lineCompareAtPrice = design.compareAtPrice ?? null
                const linePercentOff = design.percentOff ?? null
                return (
                  <li
                    key={`${line.productId}:${line.size}`}
                    className="flex items-center gap-3 py-4 sm:gap-4 sm:py-5"
                    data-testid="shop-bag-line"
                  >
                    <Link
                      to={`/shop/products/${design.slug}`}
                      className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                      aria-label={t('shop.viewProductNamed', { design: design.name })}
                    >
                      <ShopImage
                        src={design.gallery[0]}
                        alt={design.name}
                        width={SHOP_IMAGE_WIDTH}
                        height={SHOP_IMAGE_HEIGHT}
                        sizes="96px"
                        withLoader
                        className="shop-image-glass aspect-[4/5] w-20 rounded-lg object-contain sm:w-24"
                      />
                    </Link>
                    {/* The name, size and unit price sit on the shirt's
                        centre line; the line total and quantity stay at the
                        other side of the row. */}
                    <div className="flex min-w-0 flex-1 flex-col justify-center">
                        <div className="min-w-0">
                          <Link
                            to={`/shop/products/${design.slug}`}
                            className="block text-base font-semibold leading-snug text-ink underline-offset-4 hover:underline"
                          >
                            {design.name}
                          </Link>
                      <p className="mt-0.5 text-sm text-ink-muted">
                        {t('shop.sizeLabel')}: <span dir="ltr">{line.size}</span>
                      </p>
                      {lineUnitPrice !== null && (
                        <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
                          <span className="font-semibold text-ink">
                            {formatCurrency(lineUnitPrice)}
                          </span>
                          <span className="text-ink-muted">{t('shop.each')}</span>
                          {lineCompareAtPrice !== null && (
                            <span
                              className="text-ink-muted line-through"
                              data-testid="shop-bag-compare-price"
                            >
                              <span className="sr-only">{t('shop.priceWas')} </span>
                              {formatCurrency(lineCompareAtPrice)}
                            </span>
                          )}
                          {linePercentOff !== null && (
                            <span className="rounded-full bg-[var(--shop-sale-fill)] px-2 py-0.5 text-[11px] font-bold text-white">
                              {t('shop.percentOff', { percent: linePercentOff })}
                            </span>
                          )}
                        </p>
                      )}
                        </div>
                    </div>
                    {/* The line total sits directly above the quantity
                        control, so a buyer does not track across the whole row
                        to match quantity with what it costs. */}
                    <div className="flex shrink-0 flex-col items-center gap-2">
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
                          onClick={() => setCartQuantity(line.productId, line.size, line.quantity - 1)}
                          className="p-2 text-ink-muted hover:text-ink"
                          aria-label={t('shop.decreaseQuantity')}
                          data-testid="shop-bag-decrease"
                        >
                          <FaMinus className="h-3 w-3" aria-hidden />
                        </button>
                        <span className="min-w-[28px] text-center text-base font-semibold text-ink" data-testid="shop-bag-quantity">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCartQuantity(line.productId, line.size, line.quantity + 1)}
                          className="p-2 text-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                          aria-label={t('shop.increaseQuantity')}
                          data-testid="shop-bag-increase"
                        >
                          <FaPlus className="h-3 w-3" aria-hidden />
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
            </div>

            {/* A cross-sell strip right under the items card. */}
            {recommendationDesigns.length > 0 && (
              <section
                className="order-3"
                data-testid="shop-bag-suggestions"
              >
                <h2 className="text-xl font-bold tracking-tight text-ink">
                  {t('shop.bagSuggestions')}
                </h2>
                <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-4 sm:gap-x-4 lg:gap-x-6">
                  {recommendationDesigns.map((design) => (
                    <li key={design.slug}>
                      <ProductCard design={design} unitPrice={unitPrice} align="center" />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            </div>

            {/* On phones the summary and delivery form come after the items and
                before the suggestions; on wide screens the rail sits beside the
                entire main column. */}
            <aside className="order-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-1 lg:items-start">
              <section
                aria-labelledby="shop-bag-summary-title"
                className="rounded-2xl border border-line-soft bg-surface-card p-4 sm:p-5"
                data-testid="shop-bag-summary"
              >
                <h2 id="shop-bag-summary-title" className="text-xl font-bold text-ink">
                  {t('shop.summary')}
                </h2>

                <div className="mt-4">
                  <DiscountCodeForm
                    code={state.discountCode}
                    disabled={pending}
                    loading={previewState.status === 'loading'}
                    error={discountError}
                    onApply={setDiscountCode}
                    onRemove={() => setDiscountCode(null)}
                  />
                </div>

                <dl className="mt-4 text-base" aria-busy={previewState.status === 'loading' || undefined}>
                  <div className="flex justify-between gap-3" data-testid="shop-bag-items">
                    <dt className="text-ink-muted">{t('shop.itemsLabel')}</dt>
                    <dd className="font-medium text-ink">{units}</dd>
                  </div>
                  <div className="mt-2.5 flex justify-between gap-3">
                    <dt className="text-ink-muted">{t('shop.subtotalLabel')}</dt>
                    <dd className="font-medium text-ink">
                      {subtotal === null ? t('shop.priceUnavailable') : formatCurrency(subtotal)}
                    </dd>
                  </div>
                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                      preview !== null && preview.discount > 0
                        ? 'grid-rows-[1fr] opacity-100'
                        : 'grid-rows-[0fr] opacity-0'
                    }`}
                    data-testid="shop-bag-discount"
                    aria-hidden={preview === null || preview.discount <= 0 ? true : undefined}
                  >
                    <div className="overflow-hidden">
                      <div className="mt-2.5 flex justify-between gap-3">
                        <dt className="text-ink-muted">{t('shop.discount.discountLabel')}</dt>
                        <dd className="font-medium text-danger">
                          {preview !== null && preview.discount > 0
                            ? formatSignedCurrency(-preview.discount)
                            : formatSignedCurrency(0)}
                        </dd>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 flex justify-between gap-3">
                    <dt className="text-ink-muted">{t('shop.shippingLabel')}</dt>
                    <dd className="font-medium text-ink">
                      {destinationShipping === null
                        ? t('shop.priceUnavailable')
                        : preview?.shipping === 0 || destinationShipping === 0
                          ? t('shop.shippingFree')
                          : formatCurrency(preview?.shipping ?? destinationShipping)}
                    </dd>
                  </div>
                  <div className="mt-2.5 flex justify-between gap-3 border-t border-line-soft pt-2">
                    <dt className="text-lg font-semibold text-ink">{t('shop.totalLabel')}</dt>
                    <dd className="text-lg font-bold text-ink tabular-nums" data-testid="shop-bag-total">
                      {preview !== null
                        ? formatCurrency(preview.total)
                        : total === null
                          ? t('shop.priceUnavailable')
                          : formatCurrency(total)}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Delivery details live in the side column under the summary, so
                  the main column is free for the items and the suggestions. */}
              <div className="rounded-2xl border border-line-soft bg-surface-card p-4 sm:p-5">
                <ShopCheckoutForm
                  defaultEmail={buyerEmail}
                  savedAddresses={savedAddresses}
                  canSaveAddress={canSaveAddress}
                  disabled={pending}
                  error={addressError}
                />

                {error && (
                  <p className="mt-3 text-base text-danger" role="alert" data-testid="shop-bag-error">
                    {error}
                  </p>
                )}

                <button
                  type="button"
                  onClick={startCheckout}
                  disabled={pending || !paypalReady || !hasPricing}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#ffc439] px-5 py-3 text-base font-semibold text-[#111] hover:bg-[#f2ba36] disabled:cursor-not-allowed disabled:opacity-60"
                  data-testid="shop-bag-checkout"
                >
                  {pending ? (
                    t('shop.processing')
                  ) : (
                    <>
                      <span>{t('shop.payWith')}</span>
                      <PayPalMark />
                    </>
                  )}
                </button>
                {(!paypalReady || !hasPricing) && (
                  <p
                    className="mt-2 text-center text-sm text-ink-muted"
                    role="status"
                    data-testid="shop-bag-unavailable"
                  >
                    {allPriced && destinationShipping === null
                      ? t('shop.shippingUnavailable')
                      : t('shop.checkoutUnavailable')}
                  </p>
                )}

              </div>

              <div
                className="rounded-2xl border border-line-soft bg-surface-card p-4 sm:col-span-2 sm:p-5 lg:col-span-1"
                data-testid="shop-bag-price-alert"
              >
                <ShopPriceAlert
                  ready={priceNotifyReady}
                  initialStatus={effectivePriceAlertStatus}
                  embedded
                />
                <ShopMarketing ready={priceNotifyReady} />
              </div>
            </aside>
          </div>
        )}

      </div>
      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title={t('shop.clearBagTitle')}
        body={t('shop.clearBagConfirm')}
        confirmLabel={t('shop.clearBagConfirmAction')}
        cancelLabel={t('shop.cancel')}
        onConfirm={() => {
          clearCart()
          setClearOpen(false)
        }}
        testId="shop-bag-clear-dialog"
      />
    </div>
  )
}

'use client'

import { useState } from 'react'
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
  MAX_SHOP_QUANTITY,
  SHOP_IMAGE_HEIGHT,
  SHOP_IMAGE_WIDTH,
  sortShopDesigns,
  type ShopDesign,
} from './product'
import { shopOrderTotal, shopSubtotal, type ShopPricedLine } from './order'
import type { SavedAddressView } from './adminAddress'
import { parseShopCheckout } from './address'
import { requestShopCheckout } from './checkout'
import { trackShopEvent } from './analytics'
import {
  cartUnits,
  checkoutDetails,
  clearCart,
  removeFromCart,
  setCartQuantity,
  setDiscountCode,
  useShopState,
} from './cartStore'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ShopCheckoutForm } from './ShopCheckoutForm'
import { DiscountCodeForm, useDiscountPreview } from './ShopDiscountCode'
import { ProductCard } from './ProductCard'
import { PayPalMark } from './PayPalMark'
import { useFindShopDesign, useShopDesigns } from './ShopCatalogContext'
import { ShopImage } from './ShopImage'

interface ShopBagProps {
  unitPrice: number | null
  shipping: number | null
  paypalReady: boolean
  /** The signed-in buyer's email, used only to prefill the checkout form. */
  buyerEmail: string | null
  /** Saved delivery addresses for signed-in buyers, used to prefill checkout. */
  savedAddresses?: SavedAddressView[]
}

/**
 * The full-page bag, for buyers who prefer a page to the drawer. Both read the
 * same store and post the same validated cart, so they cannot disagree.
 */
export function ShopBag({ unitPrice, shipping, paypalReady, buyerEmail, savedAddresses }: ShopBagProps) {
  const { t, i18n } = useTranslation()
  const designs = useShopDesigns()
  const findDesign = useFindShopDesign()
  const [params] = useSearchParams()
  const canceled = params.get('canceled') === '1'
  const state = useShopState()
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
  const savedDesigns = state.wishlist
    .map((slug) => findDesign(slug))
    .filter((design): design is ShopDesign => design !== null)
  const viewedDesigns = state.viewed
    .map((slug) => findDesign(slug))
    .filter((design): design is ShopDesign => design !== null)
  const suggestionPool = new Map<string, ShopDesign>()
  for (const design of [
    ...savedDesigns,
    ...viewedDesigns,
    ...sortShopDesigns(designs, 'rating'),
  ]) {
    if (!suggestionPool.has(design.slug)) suggestionPool.set(design.slug, design)
  }
  const suggestionDesigns = [...suggestionPool.values()].slice(0, 6)
  // The filled bag fills its main column with designs that are not already in
  // it, so a short bag does not leave a blank middle beside the summary.
  const recommendationDesigns = suggestionDesigns
    .filter((design) => !state.cart.some((line) => line.productId === design.slug))
    .slice(0, 3)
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
  const hasPricing = allPriced && shipping !== null
  const subtotal = allPriced ? shopSubtotal(priced) : null
  const total = hasPricing && shipping !== null ? shopOrderTotal(priced, shipping) : null
  const previewState = useDiscountPreview(state.discountCode, state.cart, subtotal, shipping)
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
    <main className="shop-page shop-cart below-chrome shop-scope min-h-screen bg-surface-page pb-24">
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
        <h1
          className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl"
          data-testid="shop-bag-title"
        >
          {t('shop.bagTitle')}
          {units > 0 && <span className="ms-2 font-semibold text-ink-muted">({units})</span>}
        </h1>

        {canceled && (
          <p
            className="mt-5 rounded-xl border border-line-soft bg-surface-soft px-4 py-3 text-base text-ink"
            role="status"
            data-testid="shop-canceled"
          >
            {t('shop.canceled')}
          </p>
        )}

        {state.cart.length === 0 ? (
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
              <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:gap-x-6">
                {suggestionDesigns.map((design) => (
                  <li key={design.slug}>
                    <ProductCard design={design} unitPrice={unitPrice} align="center" />
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          /* One column all the way up: the items take the full width, and the
             summary and the delivery details sit under them as two equal
             cards whose combined width matches the items list. */
          <div className="mt-7 flex flex-col gap-6">
            {/* `contents` keeps the phone order: items, then summary, then the
                suggestions strip. */}
            <div className="contents">
            <ul className="order-1 divide-y divide-line-soft rounded-2xl border border-line-soft bg-surface-card px-4 sm:px-5 lg:order-none">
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
                            <span className="rounded-full bg-[var(--shop-sale)] px-2 py-0.5 text-[11px] font-bold text-[var(--shop-page)]">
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
                          disabled={line.quantity >= MAX_SHOP_QUANTITY}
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

              {/* A cross-sell strip under the order, so the buyer keeps
                  shopping instead of looking at a blank half-page. */}
              {recommendationDesigns.length > 0 && (
                <section className="order-3" data-testid="shop-bag-suggestions">
                  <h2 className="text-xl font-bold tracking-tight text-ink">
                    {t('shop.bagSuggestions')}
                  </h2>
                  <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-5">
                    {recommendationDesigns.map((design) => (
                      <li key={design.slug}>
                        <ProductCard design={design} unitPrice={unitPrice} align="center" />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            {/* Two equal cards at every width from the phone up. Their shared
                width is the items width, which is why the page no longer uses
                a narrow side rail. */}
            <aside className="order-2 grid gap-4 sm:grid-cols-2">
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
                    error={discountError}
                    onApply={setDiscountCode}
                    onRemove={() => setDiscountCode(null)}
                  />
                </div>

                <dl className="mt-4 space-y-2.5 text-base">
                  <div className="flex justify-between gap-3" data-testid="shop-bag-items">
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
                      {shipping === null
                        ? t('shop.priceUnavailable')
                        : preview?.shipping === 0 || shipping === 0
                          ? t('shop.shippingFree')
                          : formatCurrency(preview?.shipping ?? shipping)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-line-soft pt-2">
                    <dt className="text-lg font-semibold text-ink">{t('shop.totalLabel')}</dt>
                    <dd className="text-lg font-bold text-ink" data-testid="shop-bag-total">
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
                    {t('shop.checkoutUnavailable')}
                  </p>
                )}
              </div>

              {/* Standard cart furniture: keep browsing on one side, empty the
                  bag on the other, with a confirmation before anything is lost. */}
              <div className="flex items-center justify-between gap-3 px-1 sm:col-span-2">
                <Link
                  to="/shop"
                  className="inline-flex text-sm font-semibold text-ink underline-offset-4 hover:underline"
                >
                  {t('shop.continueShopping')}
                </Link>
                <button
                  type="button"
                  onClick={() => setClearOpen(true)}
                  className="text-sm font-medium text-ink-muted underline-offset-4 hover:text-danger hover:underline"
                  data-testid="shop-bag-clear"
                >
                  {t('shop.clearBag')}
                </button>
              </div>

              <ConfirmDialog
                open={clearOpen}
                onOpenChange={setClearOpen}
                title={t('shop.clearBagTitle')}
                body={t('shop.clearBagConfirm')}
                confirmLabel={t('shop.clearBag')}
                cancelLabel={t('shop.addresses.cancel')}
                onConfirm={() => {
                  clearCart()
                  setClearOpen(false)
                }}
                testId="shop-bag-clear-dialog"
              />
            </aside>
          </div>
        )}
      </div>
    </main>
  )
}

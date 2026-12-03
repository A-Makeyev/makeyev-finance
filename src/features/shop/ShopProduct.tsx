'use client'

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FaChevronDown,
  FaExclamationTriangle,
  FaHeart,
  FaMinus,
  FaPlus,
  FaRegHeart,
  FaShieldAlt,
  FaTruck,
} from 'react-icons/fa'
import { Link } from '@/router'
import { formatCurrency } from '@/lib/format'
import {
  MAX_SHOP_QUANTITY,
  SHOP_COLOUR_SWATCH,
  SHOP_DESIGNS,
  SHOP_SIZES,
  type ShopDesign,
  type ShopSize,
} from './product'
import { shopOrderTotal } from './order'
import { requestShopCheckout } from './checkout'
import { trackShopEvent } from './analytics'
import { ProductCard } from './ProductCard'
import { ProductGallery } from './ProductGallery'
import { ShopHeader } from './ShopHeader'
import { PayPalMark } from './PayPalMark'
import { ShareButton } from './ShareButton'
import { SizeGuide } from './SizeGuide'
import { addToCart, openShopBag, toggleWishlist, useShopState } from './cartStore'

interface ShopProductProps {
  design: ShopDesign
  /** Null when the server has no price configured; checkout stays closed. */
  unitPrice: number | null
  shipping: number | null
  /** Units left per size; null when inventory is not configured. */
  stock: Record<ShopSize, number> | null
  /** False while the PayPal credentials are missing on the server. */
  paypalReady: boolean
  canceled: boolean
}

/**
 * One design's page. The price and stock shown here are for the buyer's
 * information; the order endpoint recomputes the total and re-checks stock
 * atomically, so editing this page cannot change what is charged.
 */
export function ShopProduct({
  design,
  unitPrice,
  shipping,
  stock,
  paypalReady,
  canceled,
}: ShopProductProps) {
  const { t, i18n } = useTranslation()
  const state = useShopState()
  const [size, setSize] = useState<ShopSize | ''>('')
  const [quantity, setQuantity] = useState(1)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [added, setAdded] = useState(false)

  const locale = i18n.language.startsWith('en') ? 'en' : 'he'
  const saved = state.wishlist.includes(design.slug)
  const hasPricing = unitPrice !== null && shipping !== null
  const stockLeft = size && stock ? stock[size] : 0
  const maxQuantity = size
    ? Math.max(1, Math.min(MAX_SHOP_QUANTITY, stockLeft))
    : MAX_SHOP_QUANTITY
  const lineTotal =
    unitPrice !== null && shipping !== null
      ? shopOrderTotal({ unitPrice, shipping }, [{ productId: design.slug, size: 'S', quantity }])
      : null

  const related = SHOP_DESIGNS.filter((item) => item.slug !== design.slug).slice(0, 4)
  const totalStock = stock ? SHOP_SIZES.reduce((total, option) => total + stock[option], 0) : null

  useEffect(() => {
    trackShopEvent('product_view', design.slug)
  }, [design.slug])

  function chooseSize(next: ShopSize) {
    setSize(next)
    setError(null)
    setAdded(false)
    if (stock && quantity > Math.min(MAX_SHOP_QUANTITY, stock[next])) setQuantity(1)
  }

  function changeQuantity(next: number) {
    setQuantity(Math.min(maxQuantity, Math.max(1, next)))
  }

  function addToBag() {
    if (!size) {
      setError(t('shop.chooseSizeFirst'))
      return
    }
    const accepted = addToCart({ productId: design.slug, size, quantity })
    if (!accepted) {
      setError(t('shop.soldOutError'))
      return
    }
    setError(null)
    setAdded(true)
    trackShopEvent('add_to_bag', design.slug)
    openShopBag()
  }

  async function buyNow() {
    if (!size) {
      setError(t('shop.chooseSizeFirst'))
      return
    }
    setPending(true)
    setError(null)
    trackShopEvent('checkout_start')
    const result = await requestShopCheckout(
      [{ productId: design.slug, size, quantity }],
      locale,
    )
    if (!result.ok) {
      setError(
        result.error === 'sold_out'
          ? t('shop.soldOutError')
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
    <main className="below-chrome min-h-screen bg-surface-page pb-24">
      <ShopHeader unitPrice={unitPrice} shipping={shipping} paypalReady={paypalReady} />

      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        <nav className="mt-5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <Link to="/shop" className="hover:text-ink">
            {t('shop.heading')}
          </Link>
          <span aria-hidden>/</span>
          <span className="text-ink" data-testid="shop-breadcrumb-current">
            {design.name}
          </span>
        </nav>

        <div className="mt-5 grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14" data-testid="shop-product">
          <ProductGallery design={design} />

          <div className="lg:pt-2">
            {design.badge && (
              <span className="inline-flex rounded-full bg-surface-soft px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink">
                {t(`shop.badges.${design.badge}`)}
              </span>
            )}
            <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">
              {design.name}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">{t('shop.productType')}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15"
                  style={{ backgroundColor: SHOP_COLOUR_SWATCH[design.colour] }}
                />
                {t(`shop.colours.${design.colour}`)}
              </span>
              <span aria-hidden>·</span>
              <span>{t(`shop.themes.${design.theme}`)}</span>
              {totalStock !== null && (
                <>
                  <span aria-hidden>·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden
                      className={`h-1.5 w-1.5 rounded-full ${
                        totalStock > 0 ? 'bg-soft-green' : 'bg-danger'
                      }`}
                    />
                    {totalStock > 0 ? t('shop.inStock') : t('shop.soldOut')}
                  </span>
                </>
              )}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleWishlist(design.slug)}
                aria-pressed={saved}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page ${
                  saved
                    ? 'border-soft-red bg-surface-card text-soft-red'
                    : 'border-line-strong bg-surface-card text-ink hover:bg-surface-soft'
                }`}
                data-testid="shop-wishlist-toggle"
                data-saved={saved ? 'true' : 'false'}
              >
                {saved ? (
                  <FaHeart className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <FaRegHeart className="h-3.5 w-3.5" aria-hidden />
                )}
                {saved ? t('shop.wishlistRemove') : t('shop.wishlistAdd')}
              </button>
              <ShareButton design={design} />
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-xl font-semibold text-ink" data-testid="shop-price">
                {unitPrice === null ? t('shop.priceUnavailable') : formatCurrency(unitPrice)}
              </p>
              {hasPricing && (
                <p className="text-xs text-ink-muted">
                  {shipping === 0
                    ? t('shop.shippingFreeLabel')
                    : t('shop.shippingAtCheckout', { amount: formatCurrency(shipping ?? 0) })}
                </p>
              )}
            </div>

            <p
              className="mt-4 max-w-lg text-sm leading-relaxed text-ink-muted"
              data-testid="shop-description"
            >
              {t(`shop.designs.${design.slug}.description`)}
            </p>

            {canceled && (
              <p
                className="mt-5 rounded-xl border border-line-soft bg-surface-soft px-4 py-3 text-sm text-ink"
                role="status"
                data-testid="shop-canceled"
              >
                {t('shop.canceled')}
              </p>
            )}

            {hasPricing && stock !== null ? (
              <div className="mt-7 space-y-5">
                <div>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="block text-sm font-medium text-ink">
                      {t('shop.sizeLabel')}
                    </span>
                    {size && (
                      <span className="text-xs text-ink-muted">
                        {stockLeft > 0
                          ? `${stockLeft} ${t('shop.admin.stock.available')}`
                          : t('shop.soldOut')}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 grid grid-cols-5 gap-2" role="group" aria-label={t('shop.sizeLabel')}>
                    {SHOP_SIZES.map((option) => {
                      const soldOut = (stock[option] ?? 0) <= 0
                      const active = size === option
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => chooseSize(option)}
                          disabled={soldOut}
                          aria-pressed={active}
                          data-testid={`shop-size-${option}`}
                          className={`rounded-xl border px-2 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page ${
                            active
                              ? 'border-ink bg-ink text-surface-card'
                              : 'border-line-strong bg-surface-card text-ink hover:bg-surface-soft'
                          } ${soldOut ? 'cursor-not-allowed opacity-40 line-through' : ''}`}
                        >
                          {option}
                        </button>
                      )
                    })}
                  </div>
                  <SizeGuide />
                </div>

                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                  <div>
                    <span className="block text-sm font-medium text-ink">
                      {t('shop.quantityLabel')}
                    </span>
                    <div className="mt-2 inline-flex items-center rounded-xl border border-line-strong bg-surface-card">
                      <button
                        type="button"
                        onClick={() => changeQuantity(quantity - 1)}
                        disabled={quantity <= 1}
                        className="p-2.5 text-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label={t('shop.decreaseQuantity')}
                      >
                        <FaMinus className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      <span
                        className="min-w-[32px] text-center text-sm font-semibold text-ink"
                        data-testid="shop-quantity"
                      >
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => changeQuantity(quantity + 1)}
                        disabled={quantity >= maxQuantity}
                        className="p-2.5 text-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label={t('shop.increaseQuantity')}
                      >
                        <FaPlus className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                  </div>

                  <p
                    className="flex items-baseline gap-2"
                    data-testid="shop-total"
                  >
                    <span className="text-sm font-medium text-ink-muted">
                      {t('shop.totalLabel')}:
                    </span>
                    <span className="text-2xl font-bold leading-none tracking-tight text-ink">
                      {lineTotal === null ? t('shop.priceUnavailable') : formatCurrency(lineTotal)}
                    </span>
                  </p>
                </div>

                {error && (
                  <p className="text-sm text-danger" role="alert" data-testid="shop-error">
                    {error}
                  </p>
                )}

                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={addToBag}
                    className="inline-flex w-full items-center justify-center rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
                    data-testid="shop-add-to-bag"
                  >
                    {added ? t('shop.addedToBag') : t('shop.addToBag')}
                  </button>
                  <button
                    type="button"
                    onClick={buyNow}
                    disabled={pending || !paypalReady}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#ffc439] px-6 py-3.5 text-sm font-semibold text-[#111] transition-colors hover:bg-[#f2ba36] disabled:cursor-not-allowed disabled:opacity-60"
                    data-testid="shop-buy-now"
                  >
                    {pending ? (
                      t('shop.processing')
                    ) : (
                      <>
                        <span>{t('shop.buyNow')}</span>
                        <span className="text-ink-muted/70" aria-hidden>
                          ·
                        </span>
                        <PayPalMark />
                      </>
                    )}
                  </button>
                  {!paypalReady && (
                    <p
                      className="flex items-center justify-center gap-2 rounded-xl border border-danger bg-surface-card px-4 py-2.5 text-center text-xs font-medium text-ink"
                      role="status"
                      data-testid="shop-unavailable"
                    >
                      <FaExclamationTriangle
                        className="h-3.5 w-3.5 shrink-0 text-danger"
                        aria-hidden
                      />
                      {t('shop.checkoutUnavailable')}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p
                className="mt-7 flex items-center justify-center gap-2 rounded-xl border border-danger bg-surface-card px-4 py-3 text-sm font-medium text-ink"
                role="status"
                data-testid="shop-unavailable"
              >
                <FaExclamationTriangle className="h-4 w-4 shrink-0 text-danger" aria-hidden />
                {t('shop.checkoutUnavailable')}
              </p>
            )}

            <div
              className="mt-7 divide-y divide-line-soft border-y border-line-soft"
              data-testid="shop-product-meta"
            >
              <p className="flex items-center gap-2 py-3.5 text-sm text-ink-muted">
                <FaShieldAlt className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {t('shop.trust.secure')}
              </p>
              <p className="flex items-center gap-2 py-3.5 text-sm text-ink-muted">
                <FaTruck className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {t('shop.trust.shipping')}
              </p>

              {[
                {
                  key: 'shipping',
                  title: 'shop.details.shipping.title',
                  body: 'shop.details.shipping.body',
                  compact: false,
                },
                {
                  key: 'returns',
                  title: 'shop.returns.title',
                  body: 'shop.returns.body',
                  compact: true,
                },
                {
                  key: 'care',
                  title: 'shop.details.care.title',
                  body: 'shop.details.care.body',
                  compact: false,
                },
              ].map((section) => (
                <details
                  key={section.key}
                  className={`group ${section.compact ? 'py-3' : 'py-3.5'}`}
                  data-testid={`shop-detail-${section.key}`}
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md text-sm font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page [&::-webkit-details-marker]:hidden">
                    {t(section.title)}
                    <FaChevronDown
                      className="h-3 w-3 text-ink-muted transition-transform group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <p
                    className={`mt-2 leading-relaxed text-ink-muted ${
                      section.compact ? 'text-xs' : 'text-sm'
                    }`}
                  >
                    {t(section.body)}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>

        <section className="mt-16">
          <h2 className="text-lg font-bold tracking-tight text-ink">{t('shop.relatedTitle')}</h2>
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
            {related.map((item) => (
              <li key={item.slug}>
                <ProductCard design={item} unitPrice={unitPrice} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}

'use client'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FaArrowLeft,
  FaArrowRight,
  FaCheck,
  FaChevronDown,
  FaExclamationTriangle,
  FaHeart,
  FaMinus,
  FaPlus,
  FaRegHeart,
  FaShieldAlt,
  FaTshirt,
} from 'react-icons/fa'
import { Link } from '@/router'
import { formatCurrency } from '@/lib/format'
import {
  LOW_STOCK_THRESHOLD,
  MAX_CART_QUANTITY,
  MAX_SHOP_QUANTITY,
  SHOP_COLOUR_SWATCH,
  SHOP_SIZES,
  shopThemeName,
  type ShopDesign,
  type ShopSize,
} from './product'
import { shopOrderTotal } from './order'
import { trackShopEvent } from './analytics'
import { ProductCard } from './ProductCard'
import { ProductGallery } from './ProductGallery'
import { ShopRatingSummary, ShopReviews } from './ShopReviews'
import { useShopReviews } from './useShopReviews'
import { PayPalMark } from './PayPalMark'
import { ShareButton } from './ShareButton'
import { ShopSizeNotify } from './ShopSizeNotify'
import { SizeGuide } from './SizeGuide'
import { authClient } from '@/lib/auth-client'
import { addToCart, recordProductView, toggleWishlist, useShopState } from './cartStore'
import { persistWishlistToggle } from './wishlistApi'
import { useShopDesigns } from './ShopCatalogContext'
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
  const designs = useShopDesigns()
  const state = useShopState()
  const { data: session } = authClient.useSession()
  const reviews = useShopReviews(design.slug, design.rating ?? null)
  const [size, setSize] = useState<ShopSize | ''>('')
  const [quantity, setQuantity] = useState(1)
  const [error, setError] = useState<string | null>(null)
  // One toast carries both the "added" confirmation and the missing-size
  // hint, so the buyer never has to look for an inline line under the button.
  const [toast, setToast] = useState<{
    id: number
    tone: 'success' | 'error'
    message: string
  } | null>(null)
  const [toastVisible, setToastVisible] = useState(false)
  const locale = i18n.language.startsWith('en') ? 'en' : 'he'
  const rtl = i18n.dir() === 'rtl'
  const BackIcon = rtl ? FaArrowRight : FaArrowLeft
  const saved = state.wishlist.includes(design.slug)
  // The catalogue resolves this design's own price and any active sale; the
  // prop is the env fallback used only when the catalogue came from the seed.
  const price = design.unitPrice ?? unitPrice
  const compareAtPrice = design.compareAtPrice ?? null
  const percentOff = design.percentOff ?? null
  const hasPricing = price !== null && shipping !== null
  const stockLeft = size && stock ? stock[size] : 0
  // Without a stock snapshot the limit is the per-line cap, not "sold out".
  const maxQuantity =
    size && stock ? Math.max(1, Math.min(MAX_SHOP_QUANTITY, stockLeft)) : MAX_SHOP_QUANTITY
  const lineTotal =
    price !== null && shipping !== null
      ? shopOrderTotal([{ unitPrice: price, quantity }], shipping)
      : null
  // Six fills two complete rows in the three-column grid.
  const related = designs.filter((item) => item.slug !== design.slug).slice(0, 6)
  const totalStock = stock ? SHOP_SIZES.reduce((total, option) => total + stock[option], 0) : null
  const salesCount = design.salesCount ?? 0
  const recentSalesCount = design.recentSalesCount ?? 0
  const hasSales = salesCount > 0 || recentSalesCount > 0
  const isHotProduct = recentSalesCount >= 2 || salesCount >= 5
  // Sold-out sizes are the only ones worth a back-in-stock alert.
  const soldOutSizes = stock ? SHOP_SIZES.filter((option) => (stock[option] ?? 0) <= 0) : []
  useEffect(() => {
    trackShopEvent('product_view', design.slug)
    recordProductView(design.slug)
  }, [design.slug])
  // The toast fades out before it unmounts, exactly like the calculator's
  // saved-mix pill.
  useEffect(() => {
    if (!toast) return
    setToastVisible(true)
    const hide = window.setTimeout(() => setToastVisible(false), 2700)
    const clear = window.setTimeout(() => setToast(null), 3000)
    return () => {
      window.clearTimeout(hide)
      window.clearTimeout(clear)
    }
  }, [toast])
  function showToast(tone: 'success' | 'error', message: string) {
    setToast({ id: Date.now(), tone, message })
  }
  function chooseSize(next: ShopSize) {
    setSize(next)
    setError(null)
    if (stock && quantity > Math.min(MAX_SHOP_QUANTITY, stock[next])) setQuantity(1)
  }
  function changeQuantity(next: number) {
    setQuantity(Math.min(maxQuantity, Math.max(1, next)))
  }
  function addToBag() {
    if (!size) {
      showToast('error', t('shop.chooseSizeFirst'))
      return
    }
    const result = addToCart({ productId: design.slug, size, quantity })
    if (!result.ok) {
      // The caps are local, not stock: a full bag is not the same as a size
      // selling out, so it gets its own message with the actual limit.
      setError(
        result.reason === 'cart_full'
          ? t('shop.bagFull', { max: MAX_CART_QUANTITY })
          : t('shop.lineMax', { max: MAX_SHOP_QUANTITY }),
      )
      return
    }
    setError(null)
    showToast('success', t('shop.addedToBag'))
    trackShopEvent('add_to_bag', design.slug)
  }
  function buyNow() {
    if (!size) {
      showToast('error', t('shop.chooseSizeFirst'))
      return
    }
    // Checkout now needs a delivery address, so quick buy hands off to the bag
    // instead of posting straight to PayPal without one.
    const result = addToCart({ productId: design.slug, size, quantity })
    if (!result.ok) {
      setError(
        result.reason === 'cart_full'
          ? t('shop.bagFull', { max: MAX_CART_QUANTITY })
          : t('shop.lineMax', { max: MAX_SHOP_QUANTITY }),
      )
      return
    }
    setError(null)
    trackShopEvent('checkout_start', design.slug)
    window.location.assign(locale === 'en' ? '/en/shop/bag' : '/shop/bag')
  }
  return (
    <main className="shop-page below-chrome shop-scope min-h-screen bg-surface-page pb-24">
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        <div className="mt-5">
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface-card px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
            data-testid="shop-back"
          >
            <BackIcon className="h-3 w-3" aria-hidden />
            {t('shop.backToShop')}
          </Link>
        </div>
        <nav className="mt-4 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <Link to="/shop" className="hover:text-ink">
            {t('shop.heading')}
          </Link>
          <span aria-hidden>/</span>
          <span className="text-ink" data-testid="shop-breadcrumb-current">
            {design.name}
          </span>
        </nav>
        <div
          className="mt-5 grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14"
          data-testid="shop-product"
        >
          <ProductGallery design={design} />
          <div className="lg:pt-2">
            {design.badge && (
              <span
                className={`inline-flex items-center justify-center rounded-full bg-[var(--shop-accent)] px-3 py-1 text-[11px] font-bold leading-none text-[var(--shop-page)] ${
                  rtl ? 'rotate-6' : '-rotate-6'
                }`}
              >
                {t(`shop.badges.${design.badge}`)}
              </span>
            )}
            <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">
              {design.name}
            </h1>
            <ShopRatingSummary summary={reviews.summary} />
            {(hasSales || totalStock !== null) && (
              <div
                className="mt-3 flex flex-wrap items-center gap-2"
                data-testid="shop-product-sales"
              >
                {recentSalesCount > 0 && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold shadow-sm ${
                      isHotProduct
                        ? 'border-[var(--shop-sale)] bg-[var(--shop-sale)] text-[var(--shop-page)]'
                        : 'border-line-soft bg-surface-card text-ink'
                    }`}
                  >
                    {isHotProduct && (
                      <span
                        role="img"
                        aria-label={t('shop.hotProduct')}
                        title={t('shop.hotProduct')}
                        className="text-sm leading-none"
                      >
                        🔥
                      </span>
                    )}
                    <span>{t('shop.recentSales', { count: recentSalesCount })}</span>
                  </span>
                )}
                {salesCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line-soft bg-surface-card px-3 py-1 text-xs font-semibold text-ink shadow-sm">
                    {t('shop.totalSales', { count: salesCount })}
                  </span>
                )}
                {totalStock !== null && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border border-line-soft bg-surface-card px-3 py-1 text-xs font-semibold text-ink shadow-sm"
                    data-testid="shop-stock-status"
                  >
                    <span
                      aria-hidden
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        totalStock > LOW_STOCK_THRESHOLD ? 'bg-soft-green' : 'bg-danger'
                      }`}
                    />
                    {totalStock <= 0
                      ? t('shop.soldOut')
                      : totalStock <= LOW_STOCK_THRESHOLD
                        ? totalStock === 1
                          ? t('shop.lowStockCountOne')
                          : t('shop.lowStockCount', { amount: totalStock })
                        : t('shop.inStock')}
                  </span>
                )}
              </div>
            )}
            {/* Wishlist and share sit next to the title, where a buyer decides
                to save or send the design before reading further. */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !saved
                  toggleWishlist(design.slug)
                  if (session?.user) void persistWishlistToggle(design.slug, next)
                }}
                aria-pressed={saved}
                aria-label={saved ? t('shop.wishlistRemove') : t('shop.wishlistAdd')}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page ${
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
                {/* Both labels share one grid cell, so the button keeps the
                    width of the longer one and saving never shifts the row. */}
                <span className="inline-grid">
                  <span
                    aria-hidden
                    className={`col-start-1 row-start-1 ${saved ? 'invisible' : ''}`}
                  >
                    {t('shop.wishlistAdd')}
                  </span>
                  <span
                    aria-hidden
                    className={`col-start-1 row-start-1 ${saved ? '' : 'invisible'}`}
                  >
                    {t('shop.wishlistRemove')}
                  </span>
                </span>
              </button>
              <ShareButton design={design} />
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-[var(--shop-swatch-ring)]"
                  style={{
                    backgroundColor: design.colourHex ?? SHOP_COLOUR_SWATCH[design.colour],
                  }}
                />
                {t(`shop.colours.${design.colour}`)}
              </span>
              <span aria-hidden>·</span>
              <span>
                {t(`shop.themes.${design.theme}`, { defaultValue: shopThemeName(design.theme) })}
              </span>
            </p>
            <p
              className="mt-4 max-w-lg text-base leading-relaxed text-ink-muted"
              data-testid="shop-description"
            >
              {design.description?.[locale] || t(`shop.designs.${design.slug}.description`)}
            </p>
            {canceled && (
              <p
                className="mt-5 rounded-xl border border-line-soft bg-surface-soft px-4 py-3 text-base text-ink"
                role="status"
                data-testid="shop-canceled"
              >
                {t('shop.canceled')}
              </p>
            )}
            {/* The bag is local, so it stays usable when payment or the stock
                lookup is down: the order endpoint re-checks both before
                charging. When pricing is missing the bag is hidden instead,
                because every line in it would read "price unavailable". */}
            <div className="mt-7 space-y-5">
              {/* The price sits in the buy box, next to the size and add
                  controls, so the buyer never has to scroll back up to see it. */}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line-soft pb-4">
                {compareAtPrice !== null ? (
                  <>
                    <p
                      className="text-2xl font-bold text-[var(--shop-sale)]"
                      data-testid="shop-price"
                    >
                      <span className="sr-only">{t('shop.priceNow')} </span>
                      {formatCurrency(price ?? compareAtPrice)}
                    </p>
                    <p
                      className="text-base text-ink-muted line-through"
                      data-testid="shop-compare-price"
                    >
                      <span className="sr-only">{t('shop.priceWas')} </span>
                      {formatCurrency(compareAtPrice)}
                    </p>
                    {percentOff !== null && (
                      <span
                        className="rounded-full bg-[var(--shop-sale)] px-2 py-0.5 text-xs font-bold text-[var(--shop-page)]"
                        data-testid="shop-percent-off"
                      >
                        {t('shop.percentOff', { percent: percentOff })}
                      </span>
                    )}
                  </>
                ) : (
                  <p className="text-2xl font-bold text-ink" data-testid="shop-price">
                    {price === null ? t('shop.priceUnavailable') : formatCurrency(price)}
                  </p>
                )}
                {hasPricing && (
                  <p className="text-sm text-ink-muted">
                    {shipping === 0
                      ? t('shop.shippingFreeLabel')
                      : t('shop.shippingAtCheckout', { amount: formatCurrency(shipping ?? 0) })}
                  </p>
                )}
              </div>
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="block text-base font-medium text-ink">
                    {t('shop.sizeLabel')}
                  </span>
                  {size && stock !== null && (
                    <span
                      className={`text-sm ${stockLeft <= LOW_STOCK_THRESHOLD && stockLeft > 0 ? 'font-medium text-danger' : 'text-ink-muted'}`}
                    >
                      {stockLeft > 0
                        ? stockLeft <= LOW_STOCK_THRESHOLD
                          ? stockLeft === 1
                            ? t('shop.lowStockCountOne')
                            : t('shop.lowStockCount', { amount: stockLeft })
                          : `${stockLeft} ${t('shop.admin.stock.available')}`
                        : t('shop.soldOut')}
                    </span>
                  )}
                </div>
                <div
                  className="mt-2 grid grid-cols-5 gap-2"
                  role="group"
                  aria-label={t('shop.sizeLabel')}
                >
                  {SHOP_SIZES.map((option) => {
                    const soldOut = stock !== null && (stock[option] ?? 0) <= 0
                    const active = size === option
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => chooseSize(option)}
                        disabled={soldOut}
                        aria-pressed={active}
                        aria-label={soldOut ? `${option}, ${t('shop.soldOut')}` : undefined}
                        data-testid={`shop-size-${option}`}
                        className={`rounded-xl border px-2 py-2.5 text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page ${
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
                <ShopSizeNotify productId={design.slug} soldOutSizes={soldOutSizes} />
              </div>
              {hasPricing && (
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="block text-base font-medium text-ink">
                      {t('shop.quantityLabel')}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {t('shop.lineMaxHint', { max: MAX_SHOP_QUANTITY })}
                    </span>
                  </div>
                  {/* Quantity, total and add-to-bag share one row and one
                      height, so the three controls read as a single action. */}
                  <div className="mt-2 flex flex-wrap items-stretch gap-2">
                    <div className="inline-flex h-12 shrink-0 items-center rounded-xl border border-line-strong bg-surface-card">
                      <button
                        type="button"
                        onClick={() => changeQuantity(quantity - 1)}
                        disabled={quantity <= 1}
                        className="inline-flex h-full w-9 items-center justify-center rounded-s-xl text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label={t('shop.decreaseQuantity')}
                      >
                        <FaMinus className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      <span
                        className="min-w-[28px] text-center text-base font-semibold text-ink"
                        data-testid="shop-quantity"
                      >
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => changeQuantity(quantity + 1)}
                        disabled={quantity >= maxQuantity}
                        className="inline-flex h-full w-9 items-center justify-center rounded-e-xl text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label={t('shop.increaseQuantity')}
                      >
                        <FaPlus className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                    <div
                      className="flex h-12 min-w-0 flex-1 flex-col items-center justify-center rounded-xl border border-line-soft bg-surface-soft px-3"
                      data-testid="shop-total"
                    >
                      <span className="text-xs font-medium leading-tight text-ink-muted">
                        {t('shop.totalLabel')}
                      </span>
                      <span className="text-lg font-bold leading-tight tracking-tight text-ink">
                        {lineTotal === null
                          ? t('shop.priceUnavailable')
                          : formatCurrency(lineTotal)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={addToBag}
                      className="inline-flex h-12 shrink-0 items-center justify-center rounded-xl bg-ink px-4 text-base font-semibold text-surface-card transition-colors hover:bg-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page sm:px-5"
                      data-testid="shop-add-to-bag"
                    >
                      {t('shop.addToBag')}
                    </button>
                  </div>
                </div>
              )}
              {error && (
                <p className="text-base text-danger" role="alert" data-testid="shop-error">
                  {error}
                </p>
              )}
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={buyNow}
                  disabled={!paypalReady || !hasPricing}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#ffc439] px-6 py-3.5 text-base font-semibold text-[#111] transition-colors hover:bg-[#f2ba36] disabled:cursor-not-allowed disabled:opacity-60"
                  data-testid="shop-buy-now"
                >
                  <>
                    <span>{t('shop.buyNow')}</span>
                    <span className="text-ink-muted/70" aria-hidden>
                      ·
                    </span>
                    <PayPalMark />
                  </>
                </button>
                {(!paypalReady || !hasPricing) && (
                  <p
                    className="flex items-center justify-center gap-2 rounded-xl border border-danger bg-surface-card px-4 py-2.5 text-center text-sm font-medium text-ink"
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
            <div
              className="mt-7 divide-y divide-line-soft border-y border-line-soft"
              data-testid="shop-product-meta"
            >
              <div className="py-3.5">
                <p className="flex items-center gap-2 text-base text-ink-muted">
                  <FaShieldAlt className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {t('shop.trust.secure')}
                </p>
              </div>
              <div className="py-3.5">
                <p
                  className="flex items-center gap-2 text-base text-ink-muted"
                  data-testid="shop-product-type"
                >
                  <FaTshirt className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {t('shop.productType')}
                </p>
              </div>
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
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md text-base font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page [&::-webkit-details-marker]:hidden">
                    <span>{t(section.title)}</span>
                    <FaChevronDown
                      className="h-3 w-3 shrink-0 text-ink-muted transition-transform group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <p
                    className={`mt-2 leading-relaxed text-ink-muted ${
                      section.compact ? 'text-sm' : 'text-base'
                    }`}
                  >
                    {t(section.body)}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
        {/* One pill, same build as the calculator's saved-mix toast: a dark
            rounded capsule with a check glyph. It sits above the gallery
            viewer and every modal. */}
        {toast && (
          <div
            aria-live="polite"
            role="status"
            data-testid={toast.tone === 'success' ? 'shop-added-toast' : 'shop-size-toast'}
            className={`pointer-events-none fixed bottom-24 left-1/2 z-[3000] -translate-x-1/2 transition-opacity duration-300 ${
              toastVisible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div
              dir="auto"
              className="flex max-w-[min(92vw,26rem)] items-center gap-2.5 whitespace-nowrap rounded-full bg-ink/90 px-5 py-2.5 text-[14px] font-semibold text-surface-card shadow-[0_4px_14px_0_rgba(15,15,15,0.35)] backdrop-blur-sm"
            >
              {toast.tone === 'success' ? (
                <FaCheck aria-hidden="true" className="text-[13px] text-soft-blue" />
              ) : (
                <FaExclamationTriangle aria-hidden="true" className="text-[13px] text-soft-red" />
              )}
              <span className="min-w-0 truncate">{toast.message}</span>
            </div>
          </div>
        )}
        <ShopReviews slug={design.slug} state={reviews} />
        <section className="mt-16">
          <h2 className="text-xl font-bold tracking-tight text-ink">{t('shop.relatedTitle')}</h2>
          <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:gap-x-6">
            {related.map((item) => (
              <li key={item.slug}>
                <ProductCard design={item} unitPrice={unitPrice} stock={stock} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}

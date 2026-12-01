'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useTranslation } from 'react-i18next'
import { FaMinus, FaPlus, FaShoppingBag, FaTrashAlt } from 'react-icons/fa'
import { Link, useSearchParams } from '@/router'
import { formatCurrency } from '@/lib/format'
import {
  MAX_SHOP_QUANTITY,
  SHOP_DESIGNS,
  SHOP_IMAGE_HEIGHT,
  SHOP_IMAGE_WIDTH,
  findShopDesign,
} from './product'
import { shopOrderTotal } from './order'
import { requestShopCheckout } from './checkout'
import { trackShopEvent } from './analytics'
import {
  cartUnits,
  removeFromCart,
  setCartQuantity,
  useShopState,
} from './cartStore'
import { ProductCard } from './ProductCard'
import { ShopHeader } from './ShopHeader'
import { PayPalMark } from './PayPalMark'

interface ShopBagProps {
  unitPrice: number | null
  shipping: number | null
  paypalReady: boolean
}

/**
 * The full-page bag, for buyers who prefer a page to the drawer. Both read the
 * same store and post the same validated cart, so they cannot disagree.
 */
export function ShopBag({ unitPrice, shipping, paypalReady }: ShopBagProps) {
  const { t, i18n } = useTranslation()
  const [params] = useSearchParams()
  const canceled = params.get('canceled') === '1'
  const state = useShopState()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const locale = i18n.language.startsWith('en') ? 'en' : 'he'
  const units = cartUnits(state.cart)
  const hasPricing = unitPrice !== null && shipping !== null
  const subtotal = unitPrice !== null ? unitPrice * units : null
  const total =
    unitPrice !== null && shipping !== null
      ? shopOrderTotal({ unitPrice, shipping }, state.cart)
      : null

  async function startCheckout() {
    setPending(true)
    setError(null)
    trackShopEvent('checkout_start')
    const result = await requestShopCheckout(state.cart, locale)
    if (!result.ok) {
      setError(
        result.error === 'sold_out'
          ? result.sizes.length > 0
            ? t('shop.soldOutSizes', { sizes: result.sizes.join(', ') })
            : t('shop.soldOutError')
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

      <div className="mx-auto w-full max-w-[1000px] px-4 sm:px-6">
        <h1 className="mt-8 text-3xl font-bold tracking-tight text-ink" data-testid="shop-bag-title">
          {t('shop.bagTitle')}
        </h1>

        {canceled && (
          <p
            className="mt-5 rounded-xl border border-line-soft bg-surface-soft px-4 py-3 text-sm text-ink"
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
              <p className="mt-4 text-lg font-semibold text-ink">{t('shop.bagEmpty')}</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
                {t('shop.bagEmptyHint')}
              </p>
              <Link
                to="/shop"
                className="mt-5 inline-flex rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90"
              >
                {t('shop.bagEmptyCta')}
              </Link>
            </div>

            <section className="mt-12">
              <h2 className="text-lg font-bold tracking-tight text-ink">
                {t('shop.bagSuggestions')}
              </h2>
              <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
                {SHOP_DESIGNS.slice(0, 4).map((design) => (
                  <li key={design.slug}>
                    <ProductCard design={design} unitPrice={unitPrice} />
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          <div className="mt-6 grid gap-8 lg:grid-cols-[1.4fr_0.6fr]">
            <ul className="divide-y divide-line-soft rounded-2xl border border-line-soft bg-surface-card px-5">
              {state.cart.map((line) => {
                const design = findShopDesign(line.productId)
                if (!design) return null
                return (
                  <li key={`${line.productId}:${line.size}`} className="flex gap-4 py-5" data-testid="shop-bag-line">
                    <Image
                      src={design.gallery[0]}
                      alt={design.name}
                      width={SHOP_IMAGE_WIDTH}
                      height={SHOP_IMAGE_HEIGHT}
                      sizes="96px"
                      className="aspect-[4/5] w-24 shrink-0 rounded-xl border border-line-soft bg-product object-contain"
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-ink">{design.name}</p>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {t('shop.sizeLabel')}: <span dir="ltr">{line.size}</span>
                          </p>
                          {unitPrice !== null && (
                            <p className="mt-0.5 text-xs text-ink-muted">
                              {formatCurrency(unitPrice)} {t('shop.each')}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(line.productId, line.size)}
                          className="rounded p-1.5 text-ink-muted hover:bg-surface-soft hover:text-danger"
                          aria-label={`${t('shop.remove')} ${design.name}`}
                          data-testid="shop-bag-remove"
                        >
                          <FaTrashAlt className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </div>
                      <div className="mt-auto flex items-end justify-between gap-3 pt-3">
                        <div className="inline-flex items-center rounded-full border border-line-strong">
                          <button
                            type="button"
                            onClick={() => setCartQuantity(line.productId, line.size, line.quantity - 1)}
                            className="p-2 text-ink-muted hover:text-ink"
                            aria-label={t('shop.decreaseQuantity')}
                          >
                            <FaMinus className="h-3 w-3" aria-hidden />
                          </button>
                          <span className="min-w-[28px] text-center text-sm font-semibold text-ink" data-testid="shop-bag-quantity">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => setCartQuantity(line.productId, line.size, line.quantity + 1)}
                            disabled={line.quantity >= MAX_SHOP_QUANTITY}
                            className="p-2 text-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label={t('shop.increaseQuantity')}
                          >
                            <FaPlus className="h-3 w-3" aria-hidden />
                          </button>
                        </div>
                        {unitPrice !== null && (
                          <p className="text-sm font-semibold text-ink">
                            {formatCurrency(unitPrice * line.quantity)}
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>

            <aside className="h-fit rounded-2xl border border-line-soft bg-surface-card p-5 lg:sticky lg:top-6">
              <dl className="space-y-2 text-sm">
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
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">{t('shop.shippingLabel')}</dt>
                  <dd className="font-medium text-ink">
                    {shipping === null
                      ? t('shop.priceUnavailable')
                      : shipping > 0
                        ? formatCurrency(shipping)
                        : t('shop.shippingFree')}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-line-soft pt-2 text-base">
                  <dt className="font-semibold text-ink">{t('shop.totalLabel')}</dt>
                  <dd className="font-bold text-ink" data-testid="shop-bag-total">
                    {total === null ? t('shop.priceUnavailable') : formatCurrency(total)}
                  </dd>
                </div>
              </dl>

              {error && (
                <p className="mt-3 text-sm text-danger" role="alert" data-testid="shop-bag-error">
                  {error}
                </p>
              )}

              <button
                type="button"
                onClick={startCheckout}
                disabled={pending || !paypalReady || !hasPricing}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#ffc439] px-5 py-3 text-sm font-semibold text-[#111] hover:bg-[#f2ba36] disabled:cursor-not-allowed disabled:opacity-60"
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
                  className="mt-2 text-center text-xs text-ink-muted"
                  role="status"
                  data-testid="shop-bag-unavailable"
                >
                  {t('shop.checkoutUnavailable')}
                </p>
              )}
              <Link
                to="/shop"
                className="mt-4 inline-flex text-xs font-semibold text-ink underline-offset-4 hover:underline"
              >
                {t('shop.continueShopping')}
              </Link>
            </aside>
          </div>
        )}
      </div>
    </main>
  )
}

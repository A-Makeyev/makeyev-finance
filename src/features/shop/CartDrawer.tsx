'use client'

import { useState } from 'react'
import Image from 'next/image'
import * as Dialog from '@radix-ui/react-dialog'
import { useTranslation } from 'react-i18next'
import { FaMinus, FaPlus, FaShoppingBag, FaTrashAlt, FaTimes } from 'react-icons/fa'
import { Link } from '@/router'
import { formatCurrency } from '@/lib/format'
import {
  MAX_SHOP_QUANTITY,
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
import { PayPalMark } from './PayPalMark'

interface CartDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  unitPrice: number | null
  shipping: number | null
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
  paypalReady,
}: CartDrawerProps) {
  const { t, i18n } = useTranslation()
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
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[1300] bg-black/50 backdrop-blur-sm" />
        <Dialog.Content
          className="fixed inset-y-0 end-0 z-[1301] flex w-full max-w-md flex-col bg-surface-page shadow-2xl outline-none focus-visible:ring-2 focus-visible:ring-soft-blue"
          data-testid="shop-bag-drawer"
        >
          <div className="flex items-center justify-between border-b border-line-soft px-5 py-4">
            <div>
              <Dialog.Title className="text-lg font-bold text-ink">
                {t('shop.bagTitle')}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs text-ink-muted">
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
                <p className="text-base font-semibold text-ink">{t('shop.bagEmpty')}</p>
                <p className="mt-1 text-sm text-ink-muted">{t('shop.bagEmptyHint')}</p>
              </div>
              <Dialog.Close asChild>
                <Link
                  to="/shop"
                  className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90"
                >
                  {t('shop.bagEmptyCta')}
                </Link>
              </Dialog.Close>
            </div>
          ) : (
            <ul className="flex-1 divide-y divide-line-soft overflow-y-auto px-5">
              {state.cart.map((line) => {
                const design = findShopDesign(line.productId)
                if (!design) return null
                const lineKey = `${line.productId}:${line.size}`
                return (
                  <li key={lineKey} className="flex gap-4 py-4" data-testid="shop-bag-line">
                    <Image
                      src={design.gallery[0]}
                      alt={design.name}
                      width={SHOP_IMAGE_WIDTH}
                      height={SHOP_IMAGE_HEIGHT}
                      sizes="80px"
                      className="aspect-[4/5] w-20 shrink-0 rounded-lg border border-line-soft bg-product object-contain"
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">{design.name}</p>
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
                          className="rounded p-1.5 text-ink-muted transition-colors hover:bg-surface-soft hover:text-danger"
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
                            className="min-w-[28px] text-center text-sm font-semibold text-ink"
                            data-testid="shop-bag-quantity"
                          >
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setCartQuantity(line.productId, line.size, line.quantity + 1)
                            }
                            disabled={line.quantity >= MAX_SHOP_QUANTITY}
                            className="p-2 text-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label={t('shop.increaseQuantity')}
                            data-testid="shop-bag-increase"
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
          )}

          {state.cart.length > 0 && (
            <div className="border-t border-line-soft bg-surface-card px-5 py-4">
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

              <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
                {t('shop.cartShippingNote')}
              </p>

              {error && (
                <p className="mt-3 text-sm text-danger" role="alert" data-testid="shop-bag-error">
                  {error}
                </p>
              )}

              <button
                type="button"
                onClick={startCheckout}
                disabled={pending || !paypalReady || !hasPricing}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#ffc439] px-5 py-3 text-sm font-semibold text-[#111] transition-colors hover:bg-[#f2ba36] disabled:cursor-not-allowed disabled:opacity-60"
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

              <div className="mt-3 flex items-center justify-between text-xs">
                <Dialog.Close className="text-ink-muted underline-offset-4 hover:text-ink hover:underline">
                  {t('shop.continueShopping')}
                </Dialog.Close>
                <Link
                  to="/shop/bag"
                  className="font-semibold text-ink underline-offset-4 hover:underline"
                  onClick={() => onOpenChange(false)}
                >
                  {t('shop.bagTitle')}
                </Link>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

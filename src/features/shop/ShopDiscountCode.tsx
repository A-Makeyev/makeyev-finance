'use client'

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  normalizeShopDiscountCode,
  type ShopDiscountKind,
} from './discount'
import type { CartLine } from './cartStore'

export type DiscountPreviewReason =
  | 'not_found'
  | 'inactive'
  | 'not_started'
  | 'expired'
  | 'min_subtotal'
  | 'not_applicable'
  | 'exhausted'
  | 'per_user_limit'
  | 'invalid'
  | 'unavailable'
  | 'shipping_unavailable'

export interface DiscountPreview {
  code: string
  kind: ShopDiscountKind
  subtotal: number
  discount: number
  shipping: number
  total: number
}

type PreviewState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; preview: DiscountPreview }
  | { status: 'error'; reason: DiscountPreviewReason }

const cache = new Map<string, DiscountPreview>()
const MAX_CACHE = 40

function isPreview(value: unknown): value is DiscountPreview {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return (
    typeof record.code === 'string' &&
    (record.kind === 'percent' || record.kind === 'fixed' || record.kind === 'free_shipping') &&
    ['subtotal', 'discount', 'shipping', 'total'].every(
      (key) => typeof record[key] === 'number' && Number.isFinite(record[key]),
    )
  )
}

function remember(key: string, preview: DiscountPreview): void {
  if (cache.size >= MAX_CACHE) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  cache.set(key, preview)
}

/**
 * Asks the server what a code does to this bag. The preview is display only:
 * the order endpoint evaluates the code again before charging, so an edited
 * cache or a stale response can never change the amount.
 */
export function useDiscountPreview(
  code: string,
  items: readonly CartLine[],
  subtotal: number | null,
  shipping: number | null,
  countryCode: string,
): PreviewState {
  const [state, setState] = useState<PreviewState>({ status: 'idle' })

  useEffect(() => {
    if (!code || subtotal === null || shipping === null || items.length === 0 || !countryCode) {
      setState({ status: 'idle' })
      return
    }
    const itemKey = items
      .map((item) => `${item.productId}:${item.size}:${item.quantity}`)
      .join(',')
    const key = `${code}|${itemKey}|${Math.round(subtotal * 100)}|${Math.round(shipping * 100)}|${countryCode}`
    const cached = cache.get(key)
    if (cached) {
      setState({ status: 'ready', preview: cached })
      return
    }

    let cancelled = false
    setState({ status: 'loading' })
    fetch('/api/shop/discount/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        discountCode: code,
        countryCode,
        items: items.map((item) => ({
          productId: item.productId,
          size: item.size,
          quantity: item.quantity,
        })),
      }),
    })
      .then((response) => response.json().catch(() => null))
      .then((payload: unknown) => {
        if (cancelled) return
        if (isPreview(payload)) {
          remember(key, payload)
          setState({ status: 'ready', preview: payload })
          return
        }
        const failure = payload as { error?: unknown; reason?: unknown } | null
        if (failure?.error === 'shipping_unavailable') {
          setState({ status: 'error', reason: 'shipping_unavailable' })
          return
        }
        const reason = failure?.reason
        setState({
          status: 'error',
          reason: isPreviewReason(reason) ? reason : 'unavailable',
        })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error', reason: 'unavailable' })
      })
    return () => {
      cancelled = true
    }
  }, [code, items, subtotal, shipping, countryCode])

  return state
}

const PREVIEW_REASONS: readonly DiscountPreviewReason[] = [
  'not_found',
  'inactive',
  'not_started',
  'expired',
  'min_subtotal',
  'not_applicable',
  'exhausted',
  'per_user_limit',
  'invalid',
  'unavailable',
  'shipping_unavailable',
]

function isPreviewReason(value: unknown): value is DiscountPreviewReason {
  return typeof value === 'string' && (PREVIEW_REASONS as readonly string[]).includes(value)
}

/**
 * The code field. The code lives in the cart store so both the drawer and the
 * bag page show the same one; the form only validates its shape and hands the
 * normalized value up.
 */
export function DiscountCodeForm({
  code,
  disabled,
  loading = false,
  error,
  onApply,
  onRemove,
}: {
  code: string
  disabled: boolean
  loading?: boolean
  error: string | null
  onApply: (code: string) => void
  onRemove: () => void
}) {
  const { t, i18n } = useTranslation()
  const [value, setValue] = useState(code)
  const [invalid, setInvalid] = useState(false)

  useEffect(() => {
    setValue(code)
    setInvalid(false)
  }, [code])

  if (code) {
    return (
      <div data-testid="shop-discount-applied" aria-busy={loading || undefined}>
        <span className="block text-sm font-medium text-ink-muted">
          {t('shop.discount.label')}
        </span>
        <div className="mt-1 flex min-h-[46px] flex-wrap items-center justify-between gap-2 rounded-lg border border-line-strong bg-surface-soft px-3 py-2.5">
          <p className="flex items-center gap-2 text-base text-ink">
            <span dir="ltr" className="font-semibold">
              {code}
            </span>
            {loading && (
              <>
                <span
                  aria-hidden
                  className="h-4 w-4 animate-spin rounded-full border-2 border-line-strong border-t-ink"
                />
                <span className="sr-only">{t('shop.discount.checking')}</span>
              </>
            )}
          </p>
          <button
            type="button"
            disabled={disabled}
            onClick={onRemove}
            className="text-sm font-semibold text-ink-muted underline-offset-4 hover:text-ink hover:underline disabled:opacity-60"
            data-testid="shop-discount-remove"
          >
            {t('shop.discount.remove')}
          </button>
        </div>
        {error && (
          <p className="mt-2 text-sm text-danger" role="alert" data-testid="shop-discount-error">
            {error}
          </p>
        )}
      </div>
    )
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        const normalized = normalizeShopDiscountCode(value)
        if (!normalized) {
          setInvalid(true)
          return
        }
        setInvalid(false)
        onApply(normalized)
      }}
      data-testid="shop-discount-form"
    >
      <label htmlFor="shop-discount-code" className="block text-sm font-medium text-ink-muted">
        {t('shop.discount.label')}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id="shop-discount-code"
          name="discountCode"
          value={value}
          onChange={(event) => {
            setValue(event.target.value.toUpperCase())
            setInvalid(false)
          }}
          maxLength={32}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          dir={i18n.dir()}
          placeholder={t('shop.discount.placeholder')}
          disabled={disabled}
          className="min-w-0 flex-1 rounded-lg border border-line-strong bg-surface-card px-3 py-2.5 text-base uppercase text-ink placeholder:normal-case placeholder:text-ink-muted disabled:opacity-60"
          aria-invalid={invalid}
          aria-describedby={invalid || error ? 'shop-discount-message' : undefined}
          data-testid="shop-discount-input"
        />
        <button
          type="submit"
          disabled={disabled}
          className="rounded-lg border border-line-strong px-3.5 py-2.5 text-base font-semibold text-ink transition-colors hover:bg-surface-soft disabled:opacity-60"
          data-testid="shop-discount-apply"
        >
          {t('shop.discount.apply')}
        </button>
      </div>
      {(invalid || error) && (
        <p
          id="shop-discount-message"
          className="mt-2 text-sm text-danger"
          role="alert"
          data-testid="shop-discount-error"
        >
          {invalid ? t('shop.discount.invalidCode') : error}
        </p>
      )}
    </form>
  )
}

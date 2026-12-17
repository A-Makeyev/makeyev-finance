'use client'

import { useEffect, useSyncExternalStore } from 'react'
import type { ShopCheckoutAddress, ShopCheckoutDetails } from './address'
import { normalizeShopDiscountCode } from './discount'
import {
  MAX_CART_QUANTITY,
  MAX_SHOP_QUANTITY,
  isShopSize,
  isShopSlugFormat,
  type ShopSize,
} from './product'

/**
 * The bag and wishlist, shared by every shop page.
 *
 * A tiny module store on top of `useSyncExternalStore`, persisted to
 * localStorage. Nothing here is trusted by the server: the order endpoint
 * re-validates the whole cart and recomputes the price, so editing storage
 * only ever changes what this browser shows.
 *
 * The first client render deliberately matches the server (empty) and the real
 * saved state is loaded in an effect, which keeps hydration free of mismatches.
 */

const STORAGE_KEY = 'shop_state_v1'
const MAX_VIEWED = 12

export interface CartLine {
  productId: string
  size: ShopSize
  quantity: number
}

export interface CheckoutDraft {
  email: string
  fullName: string
  phone: string
  street: string
  apartment: string
  city: string
  postalCode: string
}

export const EMPTY_CHECKOUT: CheckoutDraft = {
  email: '',
  fullName: '',
  phone: '',
  street: '',
  apartment: '',
  city: '',
  postalCode: '',
}

export interface ShopState {
  cart: CartLine[]
  wishlist: string[]
  /** Product slugs, most recently viewed first. Used for bag suggestions. */
  viewed: string[]
  /** The applied code, uppercase, or '' when none. The server revalidates it. */
  discountCode: string
  /** Checkout details from the last attempt, kept so a buyer edits rather than retypes. */
  checkout: CheckoutDraft
}

const EMPTY: ShopState = {
  cart: [],
  wishlist: [],
  viewed: [],
  discountCode: '',
  checkout: EMPTY_CHECKOUT,
}

let state: ShopState = EMPTY
let hydrated = false
let listening = false
const listeners = new Set<() => void>()

export function lineKey(productId: string, size: ShopSize): string {
  return `${productId}:${size}`
}

function emit(): void {
  for (const listener of listeners) listener()
}

function persist(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage can be full or blocked; the in-memory bag still works.
  }
}

function setState(next: ShopState): void {
  state = next
  if (hydrated) persist()
  emit()
}

function sanitize(raw: unknown): ShopState {
  if (typeof raw !== 'object' || raw === null) return EMPTY
  const record = raw as Record<string, unknown>

  const cart: CartLine[] = []
  let units = 0
  if (Array.isArray(record.cart)) {
    for (const entry of record.cart) {
      if (typeof entry !== 'object' || entry === null) continue
      const line = entry as Record<string, unknown>
      if (!isShopSlugFormat(line.productId) || !isShopSize(line.size)) continue
      const quantity = line.quantity
      if (typeof quantity !== 'number' || !Number.isInteger(quantity)) continue
      const capped = Math.min(MAX_SHOP_QUANTITY, Math.max(1, quantity))
      if (units + capped > MAX_CART_QUANTITY) continue
      if (cart.some((item) => lineKey(item.productId, item.size) === lineKey(line.productId as string, line.size as ShopSize))) {
        continue
      }
      units += capped
      cart.push({ productId: line.productId, size: line.size, quantity: capped })
    }
  }

  const wishlist: string[] = []
  if (Array.isArray(record.wishlist)) {
    for (const slug of record.wishlist) {
      if (isShopSlugFormat(slug) && !wishlist.includes(slug)) wishlist.push(slug)
    }
  }

  const viewed: string[] = []
  if (Array.isArray(record.viewed)) {
    for (const slug of record.viewed) {
      if (isShopSlugFormat(slug) && !viewed.includes(slug)) viewed.push(slug)
      if (viewed.length >= MAX_VIEWED) break
    }
  }

  const discountCode = normalizeShopDiscountCode(record.discountCode) ?? ''

  const rawCheckout =
    typeof record.checkout === 'object' && record.checkout !== null
      ? (record.checkout as Record<string, unknown>)
      : {}
  const field = (key: keyof CheckoutDraft, max: number) => {
    const value = rawCheckout[key]
    return typeof value === 'string' ? value.slice(0, max) : ''
  }
  const checkout: CheckoutDraft = {
    email: field('email', 254),
    fullName: field('fullName', 80),
    phone: field('phone', 24),
    street: field('street', 120),
    apartment: field('apartment', 80),
    city: field('city', 80),
    postalCode: field('postalCode', 10),
  }

  return { cart, wishlist, viewed, discountCode, checkout }
}

export function hydrateShopState(): void {
  if (hydrated) return
  hydrated = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) state = sanitize(JSON.parse(raw))
  } catch {
    state = EMPTY
  }
  if (!listening) {
    listening = true
    // Another tab changing the bag should update this one. The value comes
    // from outside this app (another tab or an extension), so malformed JSON
    // falls back to empty exactly like the initial read instead of throwing
    // an uncaught error in the listener.
    window.addEventListener('storage', (event) => {
      if (event.key !== STORAGE_KEY) return
      try {
        state = event.newValue ? sanitize(JSON.parse(event.newValue)) : EMPTY
      } catch {
        state = EMPTY
      }
      emit()
    })
  }
  emit()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useShopState(): ShopState {
  const snapshot = useSyncExternalStore(subscribe, () => state, () => EMPTY)
  useEffect(() => {
    hydrateShopState()
  }, [])
  return snapshot
}

/** False until the saved bag has been read from localStorage on the client. */
export function useShopHydrated(): boolean {
  const snapshot = useSyncExternalStore(subscribe, () => hydrated, () => false)
  useEffect(() => {
    hydrateShopState()
  }, [])
  return snapshot
}

export function cartUnits(cart: readonly CartLine[]): number {
  return cart.reduce((total, line) => total + line.quantity, 0)
}

/**
 * Why a line could not be added: the bag-wide cap, or this size's own cap.
 * "Sold out" is not on this list on purpose; stock is checked by the order
 * endpoint, while these two caps are the only local refusals.
 */
export type CartAddFailure = 'cart_full' | 'line_full'

export type CartAddResult = { ok: true } | { ok: false; reason: CartAddFailure }

/** Adds a line, merging with an existing design/size and respecting both caps. */
export function addToCart(line: CartLine): CartAddResult {
  if (!isShopSlugFormat(line.productId) || !isShopSize(line.size)) {
    return { ok: false, reason: 'line_full' }
  }
  const key = lineKey(line.productId, line.size)
  const existing = state.cart.find((item) => lineKey(item.productId, item.size) === key)
  const quantity = Math.max(1, Math.min(MAX_SHOP_QUANTITY, Math.trunc(line.quantity)))

  if (existing) {
    if (existing.quantity >= MAX_SHOP_QUANTITY) return { ok: false, reason: 'line_full' }
    const room = Math.min(
      MAX_SHOP_QUANTITY - existing.quantity,
      MAX_CART_QUANTITY - cartUnits(state.cart),
    )
    if (room <= 0) return { ok: false, reason: 'cart_full' }
    setState({
      ...state,
      cart: state.cart.map((item) =>
        item === existing ? { ...item, quantity: item.quantity + Math.min(room, quantity) } : item,
      ),
    })
    return { ok: true }
  }

  const room = MAX_CART_QUANTITY - cartUnits(state.cart)
  if (room <= 0) return { ok: false, reason: 'cart_full' }
  setState({
    ...state,
    cart: [...state.cart, { ...line, quantity: Math.min(quantity, room) }],
  })
  return { ok: true }
}

export function setCartQuantity(productId: string, size: ShopSize, quantity: number): void {
  const key = lineKey(productId, size)
  if (!Number.isInteger(quantity) || quantity < 1) {
    removeFromCart(productId, size)
    return
  }
  const target = state.cart.find((item) => lineKey(item.productId, item.size) === key)
  if (!target) return
  const otherUnits = cartUnits(state.cart) - target.quantity
  const next = Math.min(MAX_SHOP_QUANTITY, Math.max(1, quantity), MAX_CART_QUANTITY - otherUnits)
  setState({
    ...state,
    cart: state.cart.map((item) =>
      lineKey(item.productId, item.size) === key ? { ...item, quantity: next } : item,
    ),
  })
}

export function removeFromCart(productId: string, size: ShopSize): void {
  const key = lineKey(productId, size)
  setState({
    ...state,
    cart: state.cart.filter((item) => lineKey(item.productId, item.size) !== key),
    // An empty bag has nothing for a code to discount, and a code stored with
    // no cart would otherwise surprise the next order.
    discountCode: state.cart.length === 1 ? '' : state.discountCode,
  })
}

export function clearCart(): void {
  if (state.cart.length === 0) return
  setState({ ...state, cart: [], discountCode: '' })
}

/** Stores the applied code. The order endpoint still checks it from scratch. */
export function setCheckoutField(field: keyof CheckoutDraft, value: string): void {
  if (state.checkout[field] === value) return
  setState({ ...state, checkout: { ...state.checkout, [field]: value } })
}

/** Builds the request payload from the draft; the server validates all of it. */
export function checkoutDetails(draft: CheckoutDraft): ShopCheckoutDetails {
  const address: ShopCheckoutAddress = {
    fullName: draft.fullName.trim(),
    phone: draft.phone.trim(),
    street: draft.street.trim(),
    apartment: draft.apartment.trim(),
    city: draft.city.trim(),
    postalCode: draft.postalCode.trim(),
    countryCode: 'IL',
  }
  return { email: draft.email.trim(), address }
}

export function setDiscountCode(code: string | null): void {
  const normalized = code === null ? '' : (normalizeShopDiscountCode(code) ?? '')
  if (normalized === state.discountCode) return
  setState({ ...state, discountCode: normalized })
}

/**
 * Records a product view, newest first, capped so the stored list cannot grow
 * without bound. This is local browsing history only; the server's analytics
 * counter is separate and never read back into the bag.
 */
export function recordProductView(productId: string): void {
  if (!isShopSlugFormat(productId)) return
  if (state.viewed[0] === productId) return
  const viewed = [productId, ...state.viewed.filter((slug) => slug !== productId)].slice(
    0,
    MAX_VIEWED,
  )
  setState({ ...state, viewed })
}

export function toggleWishlist(productId: string): void {
  if (!isShopSlugFormat(productId)) return
  const saved = state.wishlist.includes(productId)
  setState({
    ...state,
    wishlist: saved
      ? state.wishlist.filter((slug) => slug !== productId)
      : [...state.wishlist, productId],
  })
}

/** Replaces the wishlist array (used to reflect a server sync). */
export function setWishlist(slugs: readonly unknown[]): void {
  const next: string[] = []
  const seen = new Set<string>()
  for (const slug of slugs) {
    if (!isShopSlugFormat(slug) || seen.has(slug)) continue
    seen.add(slug)
    next.push(slug)
  }
  setState({ ...state, wishlist: next })
}

/** Opens the bag drawer wherever the shop header is mounted. */
export function openShopBag(): void {
  window.dispatchEvent(new CustomEvent('shop:open-bag'))
}

/** Test hook: reset the module between tests. */
export function resetShopStateForTests(): void {
  state = EMPTY
  hydrated = false
  listening = false
  listeners.clear()
}

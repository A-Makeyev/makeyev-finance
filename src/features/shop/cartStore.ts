'use client'

import { useEffect, useSyncExternalStore } from 'react'
import {
  MAX_CART_QUANTITY,
  MAX_SHOP_QUANTITY,
  isShopDesign,
  isShopSize,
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

export interface CartLine {
  productId: string
  size: ShopSize
  quantity: number
}

export interface ShopState {
  cart: CartLine[]
  wishlist: string[]
}

const EMPTY: ShopState = { cart: [], wishlist: [] }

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
      if (!isShopDesign(line.productId) || !isShopSize(line.size)) continue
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
      if (isShopDesign(slug) && !wishlist.includes(slug)) wishlist.push(slug)
    }
  }

  return { cart, wishlist }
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
    // Another tab changing the bag should update this one.
    window.addEventListener('storage', (event) => {
      if (event.key !== STORAGE_KEY) return
      state = event.newValue ? sanitize(JSON.parse(event.newValue)) : EMPTY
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

export function cartUnits(cart: readonly CartLine[]): number {
  return cart.reduce((total, line) => total + line.quantity, 0)
}

/** Adds a line, merging with an existing design/size and respecting both caps. */
export function addToCart(line: CartLine): boolean {
  if (!isShopDesign(line.productId) || !isShopSize(line.size)) return false
  const key = lineKey(line.productId, line.size)
  const existing = state.cart.find((item) => lineKey(item.productId, item.size) === key)
  const quantity = Math.max(1, Math.min(MAX_SHOP_QUANTITY, Math.trunc(line.quantity)))

  if (existing) {
    const room = Math.min(
      MAX_SHOP_QUANTITY - existing.quantity,
      MAX_CART_QUANTITY - cartUnits(state.cart),
    )
    if (room <= 0) return false
    setState({
      ...state,
      cart: state.cart.map((item) =>
        item === existing ? { ...item, quantity: item.quantity + Math.min(room, quantity) } : item,
      ),
    })
    return true
  }

  const room = MAX_CART_QUANTITY - cartUnits(state.cart)
  if (room <= 0) return false
  setState({
    ...state,
    cart: [...state.cart, { ...line, quantity: Math.min(quantity, room) }],
  })
  return true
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
  })
}

export function clearCart(): void {
  if (state.cart.length === 0) return
  setState({ ...state, cart: [] })
}

export function toggleWishlist(productId: string): void {
  if (!isShopDesign(productId)) return
  const saved = state.wishlist.includes(productId)
  setState({
    ...state,
    wishlist: saved
      ? state.wishlist.filter((slug) => slug !== productId)
      : [...state.wishlist, productId],
  })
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

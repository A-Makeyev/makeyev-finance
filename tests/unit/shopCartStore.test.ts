import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  EMPTY_CHECKOUT,
  addToCart,
  checkoutDetails,
  hydrateShopState,
  recordProductView,
  resetShopStateForTests,
  setCheckoutField,
} from '@/features/shop/cartStore'

type StorageHandler = (event: { key: string | null; newValue: string | null }) => void

let storageHandlers: StorageHandler[] = []

function fakeWindow() {
  return {
    localStorage: {
      getItem: () => null,
      setItem: () => undefined,
    },
    addEventListener: (type: string, handler: StorageHandler) => {
      if (type === 'storage') storageHandlers.push(handler)
    },
  }
}

beforeEach(() => {
  resetShopStateForTests()
  storageHandlers = []
  vi.stubGlobal('window', fakeWindow())
})

afterEach(() => {
  vi.unstubAllGlobals()
  resetShopStateForTests()
})

describe('addToCart quantities', () => {
  it('accepts quantities above the old per-line cap', () => {
    expect(addToCart({ productId: 'bulls', size: 'M', quantity: 6 })).toEqual({ ok: true })
    expect(addToCart({ productId: 'bulls', size: 'M', quantity: 250 })).toEqual({ ok: true })
  })

  it('merges into an existing line without a cap', () => {
    expect(addToCart({ productId: 'bulls', size: 'M', quantity: 3 })).toEqual({ ok: true })
    expect(addToCart({ productId: 'bulls', size: 'M', quantity: 3 })).toEqual({ ok: true })
    expect(addToCart({ productId: 'bulls', size: 'M', quantity: 1 })).toEqual({ ok: true })
  })

  it('accepts large totals across several lines', () => {
    expect(addToCart({ productId: 'bulls', size: 'M', quantity: 150 })).toEqual({ ok: true })
    expect(addToCart({ productId: 'bulls', size: 'S', quantity: 150 })).toEqual({ ok: true })
  })
})

describe('recently viewed', () => {
  it('keeps the newest view first and moves a repeated view to the front', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
      },
      addEventListener: () => undefined,
    })
    hydrateShopState()

    recordProductView('bulls')
    recordProductView('bets')
    recordProductView('bulls')

    const saved = JSON.parse(store.get('shop_state_v1') ?? '{}') as { viewed?: string[] }
    expect(saved.viewed).toEqual(['bulls', 'bets'])
  })

  it('ignores a slug that is not in the expected format', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
      },
      addEventListener: () => undefined,
    })
    hydrateShopState()

    recordProductView('Not A Slug!')

    const saved = JSON.parse(store.get('shop_state_v1') ?? '{}') as { viewed?: string[] }
    expect(saved.viewed).toBeUndefined()
  })
})

describe('shop cart cross-tab listener', () => {
  it('falls back to empty on invalid JSON instead of throwing', () => {
    hydrateShopState()
    expect(storageHandlers).toHaveLength(1)

    expect(() =>
      storageHandlers[0]({ key: 'shop_state_v1', newValue: '{"cart":[' }),
    ).not.toThrow()
  })

  it('still accepts a valid value and ignores another key', () => {
    hydrateShopState()
    const handler = storageHandlers[0]

    expect(() =>
      handler({
        key: 'shop_state_v1',
        newValue: JSON.stringify({ cart: [], wishlist: ['stonks-only-go-up'] }),
      }),
    ).not.toThrow()
    expect(() => handler({ key: 'other_key', newValue: '{' })).not.toThrow()
  })
})

function persistedStore(initial?: string) {
  const store = new Map<string, string>()
  if (initial !== undefined) store.set('shop_state_v1', initial)
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    },
    addEventListener: () => undefined,
  })
  return store
}

function savedCheckout(store: Map<string, string>) {
  return (
    JSON.parse(store.get('shop_state_v1') ?? '{}') as {
      checkout?: Record<string, unknown>
    }
  ).checkout
}

describe('checkout destination country', () => {
  it('defaults a missing or legacy checkout draft to Israel', () => {
    const store = persistedStore(
      JSON.stringify({
        cart: [],
        checkout: { fullName: 'Dana Levi', postalCode: '1234567890123' },
      }),
    )
    hydrateShopState()

    setCheckoutField('apartment', 'Apt 2')

    expect(savedCheckout(store)).toMatchObject({
      fullName: 'Dana Levi',
      postalCode: '123456789012',
      countryCode: 'IL',
    })
  })

  it('keeps a valid saved country and replaces an unknown one with Israel', () => {
    const store = persistedStore(
      JSON.stringify({ cart: [], checkout: { countryCode: 'ZZ' } }),
    )
    hydrateShopState()
    setCheckoutField('fullName', 'Dana Levi')
    expect(savedCheckout(store)?.countryCode).toBe('IL')

    resetShopStateForTests()
    const usStore = persistedStore(
      JSON.stringify({ cart: [], checkout: { countryCode: 'US' } }),
    )
    hydrateShopState()
    setCheckoutField('fullName', 'Dana Levi')
    expect(savedCheckout(usStore)?.countryCode).toBe('US')
  })

  it('accepts a valid country change and ignores an invalid one', () => {
    const store = persistedStore()
    hydrateShopState()

    setCheckoutField('countryCode', 'US')
    setCheckoutField('countryCode', 'ZZ')
    setCheckoutField('countryCode', 'us')
    setCheckoutField('fullName', 'Dana Levi')

    expect(savedCheckout(store)?.countryCode).toBe('US')
  })

  it('builds checkout details with trimmed fields and an Israel fallback', () => {
    const us = checkoutDetails({
      ...EMPTY_CHECKOUT,
      email: ' buyer@example.com ',
      fullName: ' Dana Levi ',
      phone: ' 050-123-4567 ',
      street: ' Herzl 1 ',
      apartment: ' Apt 2 ',
      city: ' Tel Aviv ',
      postalCode: ' 10001 ',
      countryCode: 'US',
    })
    expect(us).toEqual({
      email: 'buyer@example.com',
      address: {
        fullName: 'Dana Levi',
        phone: '050-123-4567',
        street: 'Herzl 1',
        apartment: 'Apt 2',
        city: 'Tel Aviv',
        postalCode: '10001',
        countryCode: 'US',
      },
    })

    const fallback = checkoutDetails({ ...EMPTY_CHECKOUT, countryCode: 'ZZ' })
    expect(fallback.address.countryCode).toBe('IL')
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addToCart,
  hydrateShopState,
  recordProductView,
  resetShopStateForTests,
} from '@/features/shop/cartStore'
import { MAX_CART_QUANTITY, MAX_SHOP_QUANTITY, SHOP_DESIGNS } from '@/features/shop/product'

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

describe('addToCart caps', () => {
  it('reports line_full when the same size is already at the per-line cap', () => {
    expect(addToCart({ productId: 'bulls', size: 'M', quantity: 5 })).toEqual({ ok: true })
    expect(addToCart({ productId: 'bulls', size: 'M', quantity: 1 })).toEqual({
      ok: false,
      reason: 'line_full',
    })
  })

  it('merges into an existing line up to the cap, then reports line_full', () => {
    expect(addToCart({ productId: 'bulls', size: 'M', quantity: 3 })).toEqual({ ok: true })
    expect(addToCart({ productId: 'bulls', size: 'M', quantity: 3 })).toEqual({ ok: true })
    expect(addToCart({ productId: 'bulls', size: 'M', quantity: 1 })).toEqual({
      ok: false,
      reason: 'line_full',
    })
  })

  it('reports cart_full once the bag holds the maximum units', () => {
    const lines = MAX_CART_QUANTITY / MAX_SHOP_QUANTITY
    for (const design of SHOP_DESIGNS.slice(0, lines)) {
      expect(addToCart({ productId: design.slug, size: 'M', quantity: MAX_SHOP_QUANTITY })).toEqual({
        ok: true,
      })
    }
    expect(addToCart({ productId: 'bulls', size: 'S', quantity: 1 })).toEqual({
      ok: false,
      reason: 'cart_full',
    })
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

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hydrateShopState, resetShopStateForTests } from '@/features/shop/cartStore'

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

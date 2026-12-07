import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * The storefront's stock read has to survive an unreachable database: the
 * catalogue still renders, so the failure may not become a server error on
 * every page view. Only the failure path is tested here; the happy path lives
 * in shopStock.test.ts against a real in-memory Mongo.
 */
const database = vi.hoisted(() => ({ getDb: vi.fn() }))
vi.mock('@/server/auth/mongo', () => ({ getDb: database.getDb }))

const FAILURE = new Error('Server selection timed out after 5000 ms')

/** Fresh module state, so the once-a-minute clock starts at zero per test. */
async function loadStockModule() {
  vi.resetModules()
  return import('@/server/shop/stock')
}

beforeEach(() => {
  database.getDb.mockReset()
  database.getDb.mockRejectedValue(FAILURE)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('getStorefrontStock', () => {
  it('answers null instead of failing the page when the database is unreachable', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { getStorefrontStock } = await loadStockModule()

    await expect(getStorefrontStock({}, 1_000_000)).resolves.toBeNull()

    expect(error).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Server selection timed out after 5000 ms'),
    )
  })

  it('reports an ongoing outage once a minute, not once per page view', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { getStorefrontStock } = await loadStockModule()
    const start = 5_000_000

    await getStorefrontStock({}, start)
    await getStorefrontStock({}, start + 10_000)
    await getStorefrontStock({}, start + 59_000)
    expect(warn).toHaveBeenCalledTimes(1)

    await getStorefrontStock({}, start + 60_000)
    expect(warn).toHaveBeenCalledTimes(2)
  })
})

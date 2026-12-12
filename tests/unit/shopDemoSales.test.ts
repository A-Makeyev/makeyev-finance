import { describe, expect, it } from 'vitest'
import { planShopDemoSales } from '../../scripts/shop-demo-sales.mjs'

const NOW = new Date('2026-06-01T12:00:00.000Z')

const products = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    slug: `design-${index + 1}`,
    name: `Design ${index + 1}`,
    price: 129 + index * 10,
  }))

const plan = planShopDemoSales(products(10), { now: NOW.getTime(), shipping: 19 })

const purchaseCount = (counters: Array<{ event: string; count: number }>) =>
  counters.filter((row) => row.event === 'purchase').reduce((sum, row) => sum + row.count, 0)

describe('planShopDemoSales', () => {
  it('returns nothing without a priced design', () => {
    expect(planShopDemoSales([], { now: NOW.getTime() })).toEqual({
      orders: [],
      counters: [],
      purchases: [],
    })
    expect(
      planShopDemoSales([{ slug: 'free', name: 'Free', price: 0 }], { now: NOW.getTime() }).orders,
    ).toEqual([])
  })

  it('writes one purchase per order, so the funnel and the orders card agree', () => {
    expect(plan.orders.length).toBeGreaterThan(20)
    expect(purchaseCount(plan.counters)).toBe(plan.orders.length)
    expect(plan.purchases).toHaveLength(plan.orders.length)
    expect(new Set(plan.purchases.map((row) => row.referenceId)).size).toBe(plan.orders.length)
    expect(new Set(plan.orders.map((row) => row.referenceId)).size).toBe(plan.orders.length)
  })

  it('makes each total the item lines plus the flat shipping', () => {
    for (const order of plan.orders) {
      const lines = order.items.reduce(
        (sum: number, item: { unitPrice: number; quantity: number }) =>
          sum + item.unitPrice * item.quantity,
        0,
      )
      expect(order.subtotal).toBeCloseTo(lines, 2)
      expect(order.total).toBeCloseTo(order.subtotal + 19, 2)
      expect(order.status).toBe('paid')
      expect(order.currency).toBe('ILS')
      expect(order.paidAt).not.toBeNull()
      expect(order.receiptNotifiedAt).toEqual(order.paidAt)
    }
  })

  it('keeps every counter a real event with a positive whole count', () => {
    for (const row of plan.counters) {
      expect(['product_view', 'add_to_bag', 'checkout_start', 'purchase']).toContain(row.event)
      expect(Number.isInteger(row.count)).toBe(true)
      expect(row.count).toBeGreaterThan(0)
      expect(row.day).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('leaves the newest designs without a sale', () => {
    const sold = new Set(plan.orders.flatMap((order) => order.items.map((item) => item.productId)))
    const unsold = products(10).filter((product) => !sold.has(product.slug))
    expect(unsold.length).toBe(5)
    expect(unsold.map((product) => product.slug)).toContain('design-10')
  })

  it('stays inside the window and repeats the same history on a rerun', () => {
    const again = planShopDemoSales(products(10), { now: NOW.getTime(), shipping: 19 })
    expect(again.orders.map((order) => order.referenceId)).toEqual(
      plan.orders.map((order) => order.referenceId),
    )
    expect(again.counters).toEqual(plan.counters)

    const first = new Date(NOW.getTime() - 29 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const last = NOW.toISOString().slice(0, 10)
    for (const order of plan.orders) {
      const day = order.paidAt.toISOString().slice(0, 10)
      expect(day >= first && day <= last).toBe(true)
    }
  })

  it('shows more views than bag adds than checkouts than purchases', () => {
    const total = (event: string) =>
      plan.counters
        .filter((row) => row.event === event)
        .reduce((sum, row) => sum + row.count, 0)
    expect(total('product_view')).toBeGreaterThan(total('add_to_bag'))
    expect(total('add_to_bag')).toBeGreaterThan(total('checkout_start'))
    expect(total('purchase')).toBeGreaterThan(0)
  })
})

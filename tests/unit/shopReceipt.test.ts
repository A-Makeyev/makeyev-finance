import { describe, expect, it } from 'vitest'
import { buildReceiptEmail } from '@/server/mail/shopReceipt'

const items = [
  { name: 'Stonks Only Go Up', size: 'M', quantity: 2, unitPrice: 89 },
  { name: 'Bought the Dip', size: 'XL', quantity: 1, unitPrice: 89 },
]

describe('buildReceiptEmail', () => {
  it('renders every line and the stored amounts', () => {
    const content = buildReceiptEmail({
      locale: 'en',
      referenceId: 'ref-1',
      items,
      shipping: 15,
      total: 282,
    })

    expect(content.subject).toContain('ref-1')
    expect(content.subject).toContain('confirmed')
    expect(content.html).toContain('dir="ltr"')
    expect(content.html).toContain('Stonks Only Go Up')
    expect(content.html).toContain('Bought the Dip')
    expect(content.text).toContain('Stonks Only Go Up | M | 2')
    expect(content.text).toContain('Bought the Dip | XL | 1')
    // 89 * 2 + 89 = 267, plus 15 shipping = 282.
    expect(content.text).toContain('267')
    expect(content.text).toContain('15')
    expect(content.text).toContain('282')
    expect(content.text).toContain('Subtotal')
    expect(content.text).toContain('Shipping')
    expect(content.text).toContain('Total')
    expect(content.text).not.toContain('Discount')
  })

  it('shows the code and the amount it took off', () => {
    const content = buildReceiptEmail({
      locale: 'en',
      referenceId: 'ref-2',
      items,
      shipping: 15,
      discount: 26.7,
      discountCode: 'STONKS10',
      total: 255.3,
    })

    expect(content.text).toContain('Discount (STONKS10)')
    expect(content.text).toContain('255')
    expect(content.html).toContain('STONKS10')
  })

  it('uses the buyer language and direction', () => {
    const content = buildReceiptEmail({
      locale: 'he',
      referenceId: 'ref-1',
      items,
      shipping: 15,
      total: 282,
    })

    expect(content.html).toContain('dir="rtl"')
    expect(content.subject).toContain('אושרה')
    expect(content.text).toContain('סכום ביניים')
    expect(content.text).toContain('תודה שקניתם')
  })

  it('shows free shipping instead of a zero charge', () => {
    const english = buildReceiptEmail({
      locale: 'en',
      referenceId: 'ref-1',
      items,
      shipping: 0,
      total: 267,
    })
    const hebrew = buildReceiptEmail({
      locale: 'he',
      referenceId: 'ref-1',
      items,
      shipping: 0,
      total: 267,
    })

    expect(english.text).toContain('Shipping: Free')
    expect(english.html).toContain('Free')
    expect(hebrew.text).toContain('משלוח: חינם')
  })

  it('escapes every dynamic value', () => {
    const content = buildReceiptEmail({
      locale: 'en',
      referenceId: '<ref>',
      items: [{ name: '<b>Design</b>', size: '<M>', quantity: 1, unitPrice: 89 }],
      shipping: 0,
      total: 89,
    })

    expect(content.html).not.toContain('<script>')
    expect(content.html).not.toContain('<b>Design</b>')
    expect(content.html).toContain('&lt;b&gt;Design&lt;/b&gt;')
    expect(content.html).toContain('&lt;ref&gt;')
    expect(content.html).toContain('&lt;M&gt;')
  })
})

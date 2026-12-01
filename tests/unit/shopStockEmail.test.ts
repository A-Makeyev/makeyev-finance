import { describe, expect, it } from 'vitest'
import {
  buildStockBackEmail,
  buildStockConfirmationEmail,
} from '@/server/mail/shopStock'

const base = {
  designName: 'Stonks Only Go Up',
  size: 'M',
  unsubscribeUrl: 'https://shop.test/api/shop/stock-notifications/unsubscribe?token=unsub-1',
}

describe('buildStockConfirmationEmail', () => {
  it('asks for confirmation and carries both links', () => {
    const content = buildStockConfirmationEmail({
      ...base,
      locale: 'en',
      confirmUrl: 'https://shop.test/api/shop/stock-notifications/confirm?token=confirm-1',
    })

    expect(content.subject).toContain('Confirm')
    expect(content.html).toContain('dir="ltr"')
    expect(content.html).toContain('Stonks Only Go Up')
    expect(content.html).toContain('size M')
    expect(content.html).toContain('confirm?token=confirm-1')
    expect(content.html).toContain('unsubscribe?token=unsub-1')
    expect(content.text).toContain('Confirm the alert: https://shop.test')
    expect(content.text).toContain('Unsubscribe: https://shop.test')
    expect(content.text).toContain('expires in 7 days')
  })

  it('uses Hebrew copy and right-to-left direction', () => {
    const content = buildStockConfirmationEmail({
      ...base,
      locale: 'he',
      confirmUrl: 'https://shop.test/api/shop/stock-notifications/confirm?token=confirm-1',
    })

    expect(content.html).toContain('dir="rtl"')
    expect(content.subject).toContain('אישור התראה')
    expect(content.html).toContain('יחזור למלאי')
    expect(content.text).toContain('אישור ההתראה')
    expect(content.text).toContain('הסרה מההתראה')
  })

  it('escapes the design, size and URLs', () => {
    const content = buildStockConfirmationEmail({
      locale: 'en',
      designName: '<b>Design</b>',
      size: 'M<script>',
      confirmUrl: 'https://shop.test/?a=1&b="2"',
      unsubscribeUrl: 'https://shop.test/?a=1&b="2"',
    })

    expect(content.html).not.toContain('<b>Design</b>')
    expect(content.html).not.toContain('<script>')
    expect(content.html).toContain('&lt;b&gt;Design&lt;/b&gt;')
    expect(content.html).toContain('&amp;')
    expect(content.html).toContain('&quot;')
    expect(content.subject).not.toContain('\n')
  })
})

describe('buildStockBackEmail', () => {
  it('links to the product and to unsubscribe', () => {
    const content = buildStockBackEmail({
      ...base,
      locale: 'en',
      productUrl: 'https://shop.test/shop/products/stonks-only-go-up',
    })

    expect(content.subject).toContain('Stonks Only Go Up')
    expect(content.subject).toContain('back in stock')
    expect(content.html).toContain('https://shop.test/shop/products/stonks-only-go-up')
    expect(content.html).toContain('unsubscribe?token=unsub-1')
    expect(content.text).toContain('View the design: https://shop.test')
    expect(content.text).toContain('Stock is limited')
  })

  it('renders the Hebrew subject and direction', () => {
    const content = buildStockBackEmail({
      ...base,
      locale: 'he',
      productUrl: 'https://shop.test/he/shop/products/stonks-only-go-up',
    })

    expect(content.subject).toContain('חזר למלאי')
    expect(content.html).toContain('dir="rtl"')
    expect(content.html).toContain('לצפייה במוצר')
  })
})

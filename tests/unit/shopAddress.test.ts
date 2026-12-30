import { describe, expect, it } from 'vitest'
import { parseShopCheckout, type ShopCheckoutDetails } from '@/features/shop/address'

const valid: ShopCheckoutDetails = {
  email: 'Buyer@Example.com',
  address: {
    fullName: 'Dana Levi',
    phone: '050-123-4567',
    street: 'Herzl 1',
    apartment: 'Apt 2',
    city: 'Tel Aviv',
    postalCode: '6100000',
    countryCode: 'IL',
  },
}

function withAddress(overrides: Record<string, unknown>): unknown {
  return { ...valid, address: { ...valid.address, ...overrides } }
}

describe('parseShopCheckout', () => {
  it('trims the fields, lowercases the email and keeps a valid Israeli address', () => {
    expect(
      parseShopCheckout({
        email: '  Buyer@Example.com  ',
        address: {
          fullName: '  Dana Levi ',
          phone: ' 050-123-4567 ',
          street: ' Herzl 1 ',
          apartment: '',
          city: ' Tel Aviv ',
          postalCode: ' 6100000 ',
          countryCode: 'IL',
        },
      }),
    ).toEqual({
      email: 'buyer@example.com',
      address: {
        fullName: 'Dana Levi',
        phone: '050-123-4567',
        street: 'Herzl 1',
        apartment: '',
        city: 'Tel Aviv',
        postalCode: '6100000',
        countryCode: 'IL',
      },
    })
  })

  it('rejects a bad or missing email', () => {
    for (const email of ['', 'buyer', 'buyer@example', 'buyer @example.com', 42]) {
      expect(parseShopCheckout({ ...valid, email }), String(email)).toBeNull()
    }
  })

  it('requires a phone with 7 to 15 digits and only phone characters', () => {
    expect(parseShopCheckout(withAddress({ phone: '0501234' }))).not.toBeNull()
    expect(parseShopCheckout(withAddress({ phone: '050123456789012' }))).not.toBeNull()
    expect(parseShopCheckout(withAddress({ phone: '050123' }))).toBeNull()
    expect(parseShopCheckout(withAddress({ phone: '0501234567890123' }))).toBeNull()
    expect(parseShopCheckout(withAddress({ phone: '050-ABC-1234' }))).toBeNull()
  })

  it('keeps Israeli postal codes numeric and 5 to 10 digits', () => {
    expect(parseShopCheckout(withAddress({ postalCode: '12345' }))).not.toBeNull()
    expect(parseShopCheckout(withAddress({ postalCode: '1234567890' }))).not.toBeNull()
    expect(parseShopCheckout(withAddress({ postalCode: '1234' }))).toBeNull()
    expect(parseShopCheckout(withAddress({ postalCode: '12345678901' }))).toBeNull()
    expect(parseShopCheckout(withAddress({ postalCode: '61000A' }))).toBeNull()
  })

  it('accepts international destinations with an ISO country code', () => {
    expect(
      parseShopCheckout(withAddress({ countryCode: 'US', postalCode: '10001' })),
    ).not.toBeNull()
    expect(
      parseShopCheckout(withAddress({ countryCode: 'GB', postalCode: 'SW1A 1AA' })),
    ).not.toBeNull()
    expect(
      parseShopCheckout(withAddress({ countryCode: 'CA', postalCode: 'K1A 0B1' })),
    ).not.toBeNull()
  })

  it('rejects unknown, lowercase or missing country codes', () => {
    expect(parseShopCheckout(withAddress({ countryCode: 'ZZ' }))).toBeNull()
    expect(parseShopCheckout(withAddress({ countryCode: 'il' }))).toBeNull()
    expect(parseShopCheckout(withAddress({ countryCode: 'ISRAEL' }))).toBeNull()
    expect(parseShopCheckout(withAddress({ countryCode: undefined }))).toBeNull()
    expect(parseShopCheckout(withAddress({ countryCode: 42 }))).toBeNull()
  })

  it('allows international postal formats with a 12 character cap', () => {
    const withCountry = (postalCode: string) =>
      withAddress({ countryCode: 'US', postalCode })
    expect(parseShopCheckout(withCountry('10001-1234'))).not.toBeNull()
    expect(parseShopCheckout(withCountry('A1'))).not.toBeNull()
    expect(parseShopCheckout(withCountry('123456789012'))).not.toBeNull()
    expect(parseShopCheckout(withCountry('A'))).toBeNull()
    expect(parseShopCheckout(withCountry('1234567890123'))).toBeNull()
    expect(parseShopCheckout(withCountry('-10001'))).toBeNull()
    expect(parseShopCheckout(withCountry('10001-'))).toBeNull()
    expect(parseShopCheckout(withCountry('100 01!'))).toBeNull()
  })

  it('requires the name, street and city but not an apartment', () => {
    expect(parseShopCheckout(withAddress({ apartment: undefined }))).not.toBeNull()
    for (const field of ['fullName', 'street', 'city']) {
      expect(parseShopCheckout(withAddress({ [field]: ' ' })), field).toBeNull()
    }
  })

  it('rejects missing, malformed or oversized bodies', () => {
    expect(parseShopCheckout(null)).toBeNull()
    expect(parseShopCheckout('checkout')).toBeNull()
    expect(parseShopCheckout({ email: valid.email })).toBeNull()
    expect(
      parseShopCheckout(withAddress({ street: 'x'.repeat(121) })),
    ).toBeNull()
  })
})

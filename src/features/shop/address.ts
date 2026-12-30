/**
 * Pure checkout-address validation.
 *
 * Every country ships with its own flat rate configured in the admin panel, so
 * the country is a closed ISO 3166-1 list rather than free text. Every field is
 * trimmed and length-checked here; the order endpoint calls this on the raw
 * request body, because a disabled button or an HTML `required` attribute is
 * not validation.
 */

import { isShopCountryCode } from './countries'
import { SHOP_DOMESTIC_COUNTRY } from './shipping'

export type ShopShippingCountry = string

export interface ShopCheckoutAddress {
  fullName: string
  phone: string
  street: string
  apartment: string
  city: string
  postalCode: string
  countryCode: ShopShippingCountry
}

export interface ShopCheckoutDetails {
  email: string
  address: ShopCheckoutAddress
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_EMAIL = 254
const MAX_NAME = 80
const MAX_PHONE = 24
const MAX_STREET = 120
const MAX_APARTMENT = 80
const MAX_CITY = 80

/** Longest postal code the checkout form and saved addresses accept. */
export const SHOP_POSTAL_MAX_LENGTH = 12

function text(value: unknown, min: number, max: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length >= min && trimmed.length <= max ? trimmed : null
}

function optionalText(value: unknown, max: number): string | null {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length <= max ? trimmed : null
}

/** Parses a saved or submitted delivery address; null when any field is bad. */
export function parseShopAddress(input: unknown): ShopCheckoutAddress | null {
  if (typeof input !== 'object' || input === null) return null
  const address = input as Record<string, unknown>

  const fullName = text(address.fullName, 2, MAX_NAME)
  if (!fullName) return null

  const phone = text(address.phone, 7, MAX_PHONE)
  if (!phone) return null
  const phoneDigits = phone.replace(/\D/g, '')
  if (phoneDigits.length < 7 || phoneDigits.length > 15) return null
  if (!/^[0-9+()\-\s]+$/.test(phone)) return null

  const street = text(address.street, 2, MAX_STREET)
  if (!street) return null

  const apartment = optionalText(address.apartment, MAX_APARTMENT)
  if (apartment === null) return null

  const city = text(address.city, 2, MAX_CITY)
  if (!city) return null

  const countryCode = address.countryCode
  if (!isShopCountryCode(countryCode)) return null

  const postalCode = text(address.postalCode, 2, SHOP_POSTAL_MAX_LENGTH)
  if (!postalCode) return null
  if (countryCode === SHOP_DOMESTIC_COUNTRY) {
    if (!/^\d{5,10}$/.test(postalCode)) return null
  } else if (!/^[A-Za-z0-9][A-Za-z0-9 -]*[A-Za-z0-9]$/.test(postalCode)) {
    return null
  }

  return {
    fullName,
    phone,
    street,
    apartment,
    city,
    postalCode,
    countryCode,
  }
}

/** Parses untrusted checkout details; null when any field is not usable. */
export function parseShopCheckout(input: unknown): ShopCheckoutDetails | null {
  if (typeof input !== 'object' || input === null) return null
  const record = input as Record<string, unknown>

  const email = text(record.email, 3, MAX_EMAIL)?.toLowerCase() ?? null
  if (!email || !EMAIL_PATTERN.test(email)) return null

  const address = parseShopAddress(record.address)
  if (!address) return null

  return { email, address }
}

/** Whether the browser form has enough filled in to send for validation. */
export function isCheckoutAddressEmpty(address: ShopCheckoutAddress): boolean {
  return (
    address.fullName.trim() === '' &&
    address.phone.trim() === '' &&
    address.street.trim() === '' &&
    address.city.trim() === '' &&
    address.postalCode.trim() === ''
  )
}

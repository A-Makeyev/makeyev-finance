/**
 * Pure destination-shipping validation and resolution.
 *
 * Domestic Israel shipping comes from the env flat rate and is never stored as
 * a per-country row. Every other destination needs an active admin-configured
 * rate; a missing rate refuses checkout rather than inventing a number.
 */

import { isShopCountryCode } from './countries'

export const SHOP_DOMESTIC_COUNTRY = 'IL'

/** One active international rate, in ILS for display and client resolution. */
export interface ShopShippingRate {
  countryCode: string
  /** Flat shipping for one order in this country, in ILS. 0 means free. */
  rate: number
}

export interface ShippingRateFields {
  countryCode: string
  rateAgorot: number
  active: boolean
}

/** Picks the shipping price for a destination, or null when it is unavailable. */
export function resolveShopShippingRate(
  countryCode: string,
  domesticShipping: number | null,
  internationalRates: readonly ShopShippingRate[],
): number | null {
  if (!isShopCountryCode(countryCode)) return null
  if (countryCode === SHOP_DOMESTIC_COUNTRY) {
    return typeof domesticShipping === 'number' && Number.isFinite(domesticShipping) && domesticShipping >= 0
      ? domesticShipping
      : null
  }
  const match = internationalRates.find((rate) => rate.countryCode === countryCode)
  if (!match) return null
  return Number.isFinite(match.rate) && match.rate >= 0 ? match.rate : null
}

export type ParsedShippingRate = { ok: true; agorot: number } | { ok: false }

/**
 * Parses an admin shipping rate in ILS. Unlike a product price, zero is valid
 * and means free shipping; an empty field is not silently treated as free.
 */
export function parseShippingRateInput(raw: string): ParsedShippingRate {
  const text = raw.trim()
  if (text === '') return { ok: false }
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return { ok: false }
  const value = Number(text)
  if (!Number.isFinite(value) || value < 0 || value > 1_000_000) return { ok: false }
  return { ok: true, agorot: Math.round(value * 100) }
}

/**
 * Turns stored international rows into the display list. Inactive, malformed,
 * duplicate and domestic rows are ignored so a bad document cannot affect a
 * checkout total.
 */
export function activeShippingRates(
  docs: readonly ShippingRateFields[],
  toIls: (agorot: number) => number,
): ShopShippingRate[] {
  const byCountry = new Map<string, ShopShippingRate>()
  for (const doc of docs) {
    if (!doc.active) continue
    if (!isShopCountryCode(doc.countryCode) || doc.countryCode === SHOP_DOMESTIC_COUNTRY) continue
    if (!Number.isInteger(doc.rateAgorot) || doc.rateAgorot < 0 || doc.rateAgorot > 100_000_000) {
      continue
    }
    if (byCountry.has(doc.countryCode)) continue
    byCountry.set(doc.countryCode, {
      countryCode: doc.countryCode,
      rate: toIls(doc.rateAgorot),
    })
  }
  return [...byCountry.values()].sort((left, right) =>
    left.countryCode < right.countryCode ? -1 : left.countryCode > right.countryCode ? 1 : 0,
  )
}

import {
  SHOP_COLOURS,
  SHOP_SORTS,
  isShopRatingFilter,
  isShopTheme,
  type ShopColour,
  type ShopRatingFilter,
  type ShopSort,
  type ShopTheme,
} from './product'

/**
 * The catalogue filters as they travel in the URL.
 *
 * Colour is validated against the fixed palette, the theme must be a
 * well-formed series label and the rating must be one of the offered minimum
 * values, so a hand-edited link can never put the grid in a state the UI cannot
 * show. The query is trimmed and capped; an unknown parameter is ignored.
 * Query keys are short (`q`) so a deep link stays readable.
 */
export interface ShopFilters {
  colour: ShopColour | null
  theme: ShopTheme | null
  query: string
  sort: ShopSort
  /** Minimum published average, or null for every design. */
  minRating: ShopRatingFilter | null
}

export const EMPTY_SHOP_FILTERS: ShopFilters = {
  colour: null,
  theme: null,
  query: '',
  sort: 'curated',
  minRating: null,
}

/** Long enough for a design name, short enough for a shareable URL. */
export const MAX_SHOP_QUERY_LENGTH = 80

function knownValue<T extends string>(values: readonly T[], raw: string | null): T | null {
  return raw !== null && (values as readonly string[]).includes(raw) ? (raw as T) : null
}

/** Reads filters from a location search string, with or without the leading `?`. */
export function parseShopFilters(search: string): ShopFilters {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
  const theme = params.get('theme')
  const rating = params.get('rating')
  const minRating = rating === null ? null : Number(rating)
  return {
    colour: knownValue(SHOP_COLOURS, params.get('colour')),
    theme: isShopTheme(theme) ? theme : null,
    query: (params.get('q') ?? '').trim().slice(0, MAX_SHOP_QUERY_LENGTH),
    sort: knownValue(SHOP_SORTS, params.get('sort')) ?? 'curated',
    minRating: isShopRatingFilter(minRating) ? minRating : null,
  }
}

/** `''` when every filter is clear, so the catalogue URL stays clean. */
export function serializeShopFilters(filters: ShopFilters): string {
  const params = new URLSearchParams()
  if (filters.colour !== null) params.set('colour', filters.colour)
  if (filters.theme !== null) params.set('theme', filters.theme)
  if (filters.query !== '') params.set('q', filters.query)
  if (filters.sort !== 'curated') params.set('sort', filters.sort)
  if (filters.minRating !== null) params.set('rating', String(filters.minRating))
  const search = params.toString()
  return search === '' ? '' : `?${search}`
}

export function hasShopFilters(filters: ShopFilters): boolean {
  return (
    filters.colour !== null ||
    filters.theme !== null ||
    filters.query !== '' ||
    filters.sort !== 'curated' ||
    filters.minRating !== null
  )
}

import {
  SHOP_COLOURS,
  SHOP_SORTS,
  SHOP_THEMES,
  type ShopColour,
  type ShopSort,
  type ShopTheme,
} from './product'

/**
 * The catalogue filters as they travel in the URL.
 *
 * Colour and theme are validated against the catalogue values, so a
 * hand-edited or stale link can never put the grid in a state the UI cannot
 * show. The query is trimmed and capped; an unknown parameter is ignored.
 * Query keys are short (`q`) so a deep link stays readable.
 */
export interface ShopFilters {
  colour: ShopColour | null
  theme: ShopTheme | null
  query: string
  sort: ShopSort
}

export const EMPTY_SHOP_FILTERS: ShopFilters = {
  colour: null,
  theme: null,
  query: '',
  sort: 'curated',
}

/** Long enough for a design name, short enough for a shareable URL. */
export const MAX_SHOP_QUERY_LENGTH = 80

function knownValue<T extends string>(values: readonly T[], raw: string | null): T | null {
  return raw !== null && (values as readonly string[]).includes(raw) ? (raw as T) : null
}

/** Reads filters from a location search string, with or without the leading `?`. */
export function parseShopFilters(search: string): ShopFilters {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
  return {
    colour: knownValue(SHOP_COLOURS, params.get('colour')),
    theme: knownValue(SHOP_THEMES, params.get('theme')),
    query: (params.get('q') ?? '').trim().slice(0, MAX_SHOP_QUERY_LENGTH),
    sort: knownValue(SHOP_SORTS, params.get('sort')) ?? 'curated',
  }
}

/** `''` when every filter is clear, so the catalogue URL stays clean. */
export function serializeShopFilters(filters: ShopFilters): string {
  const params = new URLSearchParams()
  if (filters.colour !== null) params.set('colour', filters.colour)
  if (filters.theme !== null) params.set('theme', filters.theme)
  if (filters.query !== '') params.set('q', filters.query)
  if (filters.sort !== 'curated') params.set('sort', filters.sort)
  const search = params.toString()
  return search === '' ? '' : `?${search}`
}

export function hasShopFilters(filters: ShopFilters): boolean {
  return (
    filters.colour !== null ||
    filters.theme !== null ||
    filters.query !== '' ||
    filters.sort !== 'curated'
  )
}

import { describe, expect, it } from 'vitest'
import {
  EMPTY_SHOP_FILTERS,
  MAX_SHOP_QUERY_LENGTH,
  hasShopFilters,
  parseShopFilters,
  serializeShopFilters,
} from '@/features/shop/filters'
import {
  SHOP_COLOURS,
  shopThemeOptions,
  sortShopDesigns,
} from '@/features/shop/product'
import { SHOP_SEED_DESIGNS as SHOP_DESIGNS } from '@/server/shop/seedDesigns'

describe('catalogue URL filters', () => {
  it('reads a full filter set with or without the leading question mark', () => {
    expect(
      parseShopFilters('?colour=black&theme=slogans&q=moon&sort=name&rating=4'),
    ).toEqual({
      colour: 'black',
      theme: 'slogans',
      query: 'moon',
      sort: 'name',
      minRating: 4,
    })
    expect(parseShopFilters('colour=black&theme=slogans&q=moon')).toEqual({
      colour: 'black',
      theme: 'slogans',
      query: 'moon',
      sort: 'curated',
      minRating: null,
    })
  })

  it('ignores unknown and repeated values instead of passing them through', () => {
    expect(parseShopFilters('?colour=purple&theme=%3Cscript%3E&q=')).toEqual(EMPTY_SHOP_FILTERS)
    expect(parseShopFilters('?colour=black&colour=navy').colour).toBe('black')
    expect(parseShopFilters('?utm_source=newsletter').query).toBe('')
  })

  it('keeps a custom print series an admin typed, not just the built-in ids', () => {
    expect(parseShopFilters('?theme=stocks').theme).toBe('stocks')
    expect(parseShopFilters('?theme=%D7%A7%D7%A8%D7%99%D7%A4%D7%98%D7%95').theme).toBe('קריפטו')
  })

  it('trims the query and caps its length', () => {
    expect(parseShopFilters('?q=%20%20moon%20%20').query).toBe('moon')
    expect(parseShopFilters(`?q=${'a'.repeat(MAX_SHOP_QUERY_LENGTH + 5)}`).query).toHaveLength(
      MAX_SHOP_QUERY_LENGTH,
    )
  })

  it('serializes only the filters that are set, keeping clear URLs clean', () => {
    expect(serializeShopFilters(EMPTY_SHOP_FILTERS)).toBe('')
    expect(serializeShopFilters({ ...EMPTY_SHOP_FILTERS, colour: 'black' })).toBe('?colour=black')
    expect(
      serializeShopFilters({
        colour: 'black',
        theme: 'slogans',
        query: 'moon',
        sort: 'name',
        minRating: null,
      }),
    ).toBe('?colour=black&theme=slogans&q=moon&sort=name')
    expect(
      serializeShopFilters({ ...EMPTY_SHOP_FILTERS, minRating: 3 }),
    ).toBe('?rating=3')
  })

  it('round-trips every colour and series the catalogue offers', () => {
    for (const colour of SHOP_COLOURS) {
      expect(parseShopFilters(serializeShopFilters({ ...EMPTY_SHOP_FILTERS, colour })).colour).toBe(
        colour,
      )
    }
    for (const theme of shopThemeOptions(SHOP_DESIGNS)) {
      expect(parseShopFilters(serializeShopFilters({ ...EMPTY_SHOP_FILTERS, theme })).theme).toBe(
        theme,
      )
    }
  })

  it('knows when any filter is active', () => {
    expect(hasShopFilters(EMPTY_SHOP_FILTERS)).toBe(false)
    expect(hasShopFilters({ ...EMPTY_SHOP_FILTERS, query: 'moon' })).toBe(true)
    expect(hasShopFilters({ ...EMPTY_SHOP_FILTERS, colour: 'black' })).toBe(true)
    expect(hasShopFilters({ ...EMPTY_SHOP_FILTERS, theme: 'slogans' })).toBe(true)
    expect(hasShopFilters({ ...EMPTY_SHOP_FILTERS, sort: 'name' })).toBe(true)
    expect(hasShopFilters({ ...EMPTY_SHOP_FILTERS, minRating: 4 })).toBe(true)
  })

  it('accepts only the offered rating floors', () => {
    expect(parseShopFilters('?rating=5').minRating).toBe(5)
    expect(parseShopFilters('?rating=4').minRating).toBe(4)
    expect(parseShopFilters('?rating=3').minRating).toBe(3)
    expect(parseShopFilters('?rating=2').minRating).toBe(2)
    expect(parseShopFilters('?rating=1').minRating).toBe(1)
    expect(parseShopFilters('?rating=abc').minRating).toBeNull()
    expect(
      parseShopFilters(serializeShopFilters({ ...EMPTY_SHOP_FILTERS, minRating: 4 })).minRating,
    ).toBe(4)
  })

  it('ignores an unknown sort and falls back to the curated order', () => {
    expect(parseShopFilters('?sort=price').sort).toBe('curated')
    expect(parseShopFilters('?sort=name').sort).toBe('name')
  })

  it('sorts by name without rebuilding the curated order, and copies the list', () => {
    const curated = SHOP_DESIGNS.slice(0, 5)
    const untouched = sortShopDesigns(curated, 'curated')
    expect(untouched.map((design) => design.slug)).toEqual(curated.map((design) => design.slug))
    expect(untouched).not.toBe(curated)

    const byName = sortShopDesigns(SHOP_DESIGNS, 'name')
    expect(byName).toHaveLength(SHOP_DESIGNS.length)
    expect(byName[0].name.localeCompare(byName[1].name)).toBeLessThanOrEqual(0)
    expect(SHOP_DESIGNS.map((design) => design.slug)).not.toEqual(
      byName.map((design) => design.slug),
    )
  })
})

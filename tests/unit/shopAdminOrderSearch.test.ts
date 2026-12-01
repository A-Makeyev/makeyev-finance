import { describe, expect, it } from 'vitest'
import {
  MAX_ADMIN_ORDER_QUERY_LENGTH,
  parseAdminOrderSearch,
} from '@/server/shop/orderSearch'

describe('parseAdminOrderSearch', () => {
  it('defaults to an empty query, no status filter and the first page', () => {
    expect(parseAdminOrderSearch({})).toEqual({ query: '', status: null, page: 1 })
  })

  it('trims and caps the query', () => {
    expect(parseAdminOrderSearch({ q: '  buyer@example.com  ' }).query).toBe(
      'buyer@example.com',
    )
    expect(parseAdminOrderSearch({ q: 'x'.repeat(200) }).query).toHaveLength(
      MAX_ADMIN_ORDER_QUERY_LENGTH,
    )
  })

  it('keeps a known status and ignores an unknown one', () => {
    expect(parseAdminOrderSearch({ status: 'packed' }).status).toBe('packed')
    expect(parseAdminOrderSearch({ status: 'shipped' }).status).toBe('shipped')
    for (const value of ['', 'refunded', 'SHIPPED']) {
      expect(parseAdminOrderSearch({ status: value }).status).toBeNull()
    }
  })

  it('accepts only a positive whole page and reads the first repeated value', () => {
    expect(parseAdminOrderSearch({ page: '3' }).page).toBe(3)
    for (const value of [undefined, '', '0', '-2', '1.5', 'many']) {
      expect(parseAdminOrderSearch({ page: value }).page, String(value)).toBe(1)
    }
    expect(parseAdminOrderSearch({ page: ['2', '9'] }).page).toBe(2)
    expect(parseAdminOrderSearch({ q: ['ref-1', 'ref-2'] }).query).toBe('ref-1')
  })
})

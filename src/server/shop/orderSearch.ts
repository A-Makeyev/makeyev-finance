import {
  isShopFulfillmentStatus,
  type ShopFulfillmentStatus,
} from '@/features/shop/fulfillment'

/**
 * The admin order search, kept pure so the page and the repository agree on
 * what a URL means.
 *
 * The free-text query is capped before it reaches a regex; a long query is a
 * performance problem, not a search. An unknown status is treated as "all"
 * rather than refused: a stale bookmark should still show the order list.
 */
export const MAX_ADMIN_ORDER_QUERY_LENGTH = 100
export const ADMIN_ORDERS_PAGE_SIZE = 20
export const MAX_ADMIN_ORDERS_PAGE_SIZE = 100

export interface AdminOrderSearch {
  query: string
  /** `null` means every fulfilment status. */
  status: ShopFulfillmentStatus | null
  page: number
}

type QueryValue = string | string[] | undefined

function first(value: QueryValue): string {
  if (Array.isArray(value)) return value[0] ?? ''
  return value ?? ''
}

export function parseAdminOrderSearch(params: {
  q?: QueryValue
  status?: QueryValue
  page?: QueryValue
}): AdminOrderSearch {
  const rawPage = Number.parseInt(first(params.page), 10)
  const rawStatus = first(params.status)
  return {
    query: first(params.q).trim().slice(0, MAX_ADMIN_ORDER_QUERY_LENGTH),
    status: isShopFulfillmentStatus(rawStatus) ? rawStatus : null,
    page: Number.isInteger(rawPage) && rawPage > 1 ? rawPage : 1,
  }
}

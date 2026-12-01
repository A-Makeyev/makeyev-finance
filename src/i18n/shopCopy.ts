import { en } from './en'
import { he } from './he'

/**
 * Per-design product copy, looked up for server-rendered metadata.
 *
 * The client product page reads the same strings through `t()`. An unknown
 * slug returns an empty string rather than a raw key; the product page cannot
 * reach here for an unknown design, and a test checks every catalogue slug has
 * copy in both languages.
 */
interface ShopDesignCopy {
  description: string
}

type ShopDesignCopyMap = Record<string, ShopDesignCopy>

function descriptions(locale: 'he' | 'en'): ShopDesignCopyMap {
  const designs = locale === 'en' ? en.translation.shop.designs : he.translation.shop.designs
  return designs as unknown as ShopDesignCopyMap
}

export function shopDesignDescription(locale: 'he' | 'en', slug: string): string {
  return descriptions(locale)[slug]?.description ?? ''
}

import { z } from 'zod'
import { SHOP_REVIEW_MAX_BODY, SHOP_REVIEW_MAX_TITLE } from '@/features/shop/reviews'

/**
 * Review writes are re-validated on the server. The rating is the only required
 * field; title and comment stay optional, and both are trimmed before storage.
 */
export const shopReviewInputSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(SHOP_REVIEW_MAX_TITLE).optional().default(''),
  body: z.string().trim().max(SHOP_REVIEW_MAX_BODY).optional().default(''),
})

export type ShopReviewInput = z.infer<typeof shopReviewInputSchema>

/** Writes are budgeted separately from comments and orders. */
export const SHOP_REVIEW_RATE_LIMIT = { windowSeconds: 60, max: 10 } as const

/** The text the moderation filter sees, title first. */
export function reviewTextForModeration(input: {
  title: string
  body: string
}): string {
  return [input.title, input.body].filter((part) => part !== '').join('\n')
}

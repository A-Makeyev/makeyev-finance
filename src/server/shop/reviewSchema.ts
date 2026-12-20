import { z } from 'zod'
import {
  SHOP_REVIEW_MAX_BODY,
  SHOP_REVIEW_MAX_PHOTOS,
  SHOP_REVIEW_MAX_TITLE,
  SHOP_REVIEW_PHOTO_PATTERN,
} from '@/features/shop/reviews'

/**
 * Review writes are re-validated on the server. The rating is the only required
 * field; title and comment stay optional, and both are trimmed before storage.
 */
export const shopReviewInputSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(SHOP_REVIEW_MAX_TITLE).optional().default(''),
  body: z.string().trim().max(SHOP_REVIEW_MAX_BODY).optional().default(''),
  // Only URLs this app minted: the client uploads first, then sends the paths.
  photos: z
    .array(z.string().regex(SHOP_REVIEW_PHOTO_PATTERN))
    .max(SHOP_REVIEW_MAX_PHOTOS)
    .optional()
    .default([]),
})

export type ShopReviewInput = z.infer<typeof shopReviewInputSchema>

/** Writes are budgeted separately from comments and orders. */
export const SHOP_REVIEW_RATE_LIMIT = { windowSeconds: 60, max: 10 } as const

/** Review votes are lighter than writes but still capped per voter. */
export const SHOP_REVIEW_VOTE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const

/** Photo uploads get their own, tighter budget. */
export const SHOP_REVIEW_PHOTO_RATE_LIMIT = { windowSeconds: 60, max: 12 } as const

/** The text the moderation filter sees, title first. */
export function reviewTextForModeration(input: {
  title: string
  body: string
}): string {
  return [input.title, input.body].filter((part) => part !== '').join('\n')
}

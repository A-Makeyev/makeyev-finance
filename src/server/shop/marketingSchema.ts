import { z } from 'zod'

/**
 * Marketing opt-in input is strict: no unknown fields, a real locale and an
 * explicit consent flag. The email is normalised separately with the same
 * helper the other shop alerts use.
 */
export const shopMarketingInputSchema = z
  .object({
    email: z.string().trim().min(3).max(254),
    locale: z.enum(['he', 'en']),
    consent: z.literal(true),
  })
  .strict()

export type ShopMarketingInput = z.infer<typeof shopMarketingInputSchema>

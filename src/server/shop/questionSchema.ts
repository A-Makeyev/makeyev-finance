import { z } from 'zod'
import { SHOP_QUESTION_MAX_ANSWER, SHOP_QUESTION_MAX_BODY } from '@/features/shop/questions'

/** Question writes are re-validated on the server and trimmed before storage. */
export const shopQuestionInputSchema = z.object({
  body: z.string().trim().min(1).max(SHOP_QUESTION_MAX_BODY),
})

export type ShopQuestionInput = z.infer<typeof shopQuestionInputSchema>

/** The admin reply uses its own length bound. */
export const shopQuestionAnswerSchema = z.object({
  body: z.string().trim().min(1).max(SHOP_QUESTION_MAX_ANSWER),
})

export type ShopQuestionAnswerInput = z.infer<typeof shopQuestionAnswerSchema>

/** Questions are budgeted per account and separately per IP. */
export const SHOP_QUESTION_RATE_LIMIT = { windowSeconds: 3600, max: 5 } as const

export const SHOP_QUESTION_IP_RATE_LIMIT = { windowSeconds: 3600, max: 20 } as const

import { z } from 'zod'

/**
 * Validation for the public online cancellation notice.
 *
 * Section 14I(b) of the Consumer Protection Law requires a dedicated link on
 * the site's main page for sending a cancellation notice, and section 14I(c)
 * requires the notice to state the buyer's name and ID number. The form is
 * public and unauthenticated, so this is the trust boundary: every field is
 * length-capped, control characters and angle brackets are refused, and
 * unknown keys are rejected. The notice is attached to the paid order whose
 * reference the buyer holds from the receipt.
 */

export const MAX_CANCELLATION_NAME = 120
export const MAX_CANCELLATION_REASON = 500
export const MAX_CANCELLATION_REFERENCE = 80
export const MIN_CANCELLATION_ID_DIGITS = 5
export const MAX_CANCELLATION_ID_DIGITS = 9

export type ShopCancellationLocale = 'he' | 'en'

export interface ShopCancellationInput {
  name: string
  idNumber: string
  referenceId: string
  /** Empty string when the buyer did not add a reason. */
  reason: string
  locale: ShopCancellationLocale
  /** Honeypot. Real visitors never fill it. */
  website?: string
}

function hasForbiddenText(value: string, allowNewlines: boolean): boolean {
  for (const character of value) {
    const code = character.charCodeAt(0)
    if (code === 0x7f) return true
    if (code < 0x20) {
      const allowed =
        allowNewlines && (character === '\n' || character === '\r' || character === '\t')
      if (!allowed) return true
    }
    if (character === '<' || character === '>') return true
  }
  return false
}

function safeText(min: number, max: number, allowNewlines = false) {
  return z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((value) => !hasForbiddenText(value, allowNewlines), {
      message: 'invalid_characters',
    })
}

const idNumber = z
  .string()
  .trim()
  .max(40)
  .transform((value) => value.replace(/[\s-]/g, ''))
  .pipe(
    z
      .string()
      .regex(new RegExp(`^\\d{${MIN_CANCELLATION_ID_DIGITS},${MAX_CANCELLATION_ID_DIGITS}}$`)),
  )

export const shopCancellationSchema = z
  .object({
    name: safeText(2, MAX_CANCELLATION_NAME),
    idNumber,
    referenceId: z
      .string()
      .trim()
      .min(8)
      .max(MAX_CANCELLATION_REFERENCE)
      .regex(/^[A-Za-z0-9-]+$/),
    reason: safeText(0, MAX_CANCELLATION_REASON, true).default(''),
    locale: z.enum(['he', 'en']).default('he'),
    website: z.string().max(200).optional(),
  })
  .strict()

/** Pure: the parsed body, or null when it does not match the schema. */
export function parseShopCancellationRequest(body: unknown): ShopCancellationInput | null {
  const parsed = shopCancellationSchema.safeParse(body)
  return parsed.success ? parsed.data : null
}

export function isCancellationHoneypot(request: ShopCancellationInput): boolean {
  return Boolean(request.website && request.website.trim() !== '')
}

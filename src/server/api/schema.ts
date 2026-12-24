import { z } from 'zod'
import { API_SCOPES, MAX_API_CREDENTIAL_NAME_LENGTH } from './contract'

/** Strict input schema for admin API credential creation. */

const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase())

export const createApiCredentialInputSchema = z
  .object({
    name: z.string().trim().min(1).max(MAX_API_CREDENTIAL_NAME_LENGTH),
    ownerEmail: emailSchema,
    scopes: z
      .array(z.enum(API_SCOPES))
      .min(1)
      .max(API_SCOPES.length)
      .superRefine((scopes, ctx) => {
        if (new Set(scopes).size !== scopes.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'duplicate_scope',
          })
        }
      }),
  })
  .strict()

export type CreateApiCredentialInput = z.infer<typeof createApiCredentialInputSchema>

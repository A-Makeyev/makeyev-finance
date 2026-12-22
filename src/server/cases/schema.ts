import { z } from 'zod'

/**
 * Validation for the case workspace: dated case notes and support tickets.
 *
 * The browser is untrusted. Each route parses with these schemas, and a support
 * ticket's shared case snapshot is rebuilt on the server from the caller's own
 * saved mix rather than accepted from the request body.
 */

export const MAX_NOTE_LENGTH = 2000
export const MAX_TICKET_SUBJECT_LENGTH = 150
export const MAX_TICKET_BODY_LENGTH = 3000
export const MAX_TICKETS_RETURNED = 50

export const CASE_NOTE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const
export const SUPPORT_TICKET_RATE_LIMIT = { windowSeconds: 3600, max: 5 } as const

export const caseNoteInputSchema = z
  .object({
    body: z.string().trim().min(1).max(MAX_NOTE_LENGTH),
  })
  .strict()

export const supportTicketInputSchema = z
  .object({
    subject: z.string().trim().min(1).max(MAX_TICKET_SUBJECT_LENGTH),
    body: z.string().trim().min(1).max(MAX_TICKET_BODY_LENGTH),
    includeCase: z.boolean().default(false),
    mixId: z.string().trim().max(64).nullable().optional(),
    consent: z.boolean().default(false),
  })
  .strict()

export type CaseNoteInput = z.infer<typeof caseNoteInputSchema>
export type SupportTicketInput = z.infer<typeof supportTicketInputSchema>

export type TicketShareDecision =
  | { ok: true; mixId: string | null }
  | { ok: false; reason: 'invalid' | 'consent_required' }

/**
 * Decides whether a ticket may carry case data. Sharing requires all three: a
 * selected case, an explicit consent flag and a mix id to read the case from.
 * A ticket without case data ignores any stray mix id or consent flag.
 */
export function resolveTicketShare(input: SupportTicketInput): TicketShareDecision {
  if (!input.includeCase) return { ok: true, mixId: null }
  const mixId = input.mixId?.trim() ?? ''
  if (!mixId) return { ok: false, reason: 'invalid' }
  if (input.consent !== true) return { ok: false, reason: 'consent_required' }
  return { ok: true, mixId }
}

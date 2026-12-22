import { z } from 'zod'
import type { Role } from '../auth/roles'

/**
 * Advisor CRM shapes, limits, validation and pure access rules.
 *
 * A CRM case is a separate record that links a client account and one of the
 * client's existing saved mixes. Calculation state stays in `saved_mixes`; the
 * case only carries workflow fields (stage, next action, assignment,
 * collaborators and history). Client and advisor ids are always taken from the
 * session on the server, never from a client-supplied id.
 */

export const ADVISOR_CASES_COLLECTION = 'advisor_cases'
export const ADVISOR_PIPELINES_COLLECTION = 'advisor_pipelines'

export const MAX_PIPELINE_STAGES = 20
export const MAX_STAGE_NAME_LENGTH = 60
export const MAX_NEXT_ACTION_LENGTH = 200
export const MAX_CASE_SEARCH_LENGTH = 100
export const MAX_CASE_PAGE = 10_000
export const DEFAULT_PAGE_SIZE = 10
export const MAX_PAGE_SIZE = 25

export const CRM_CASE_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 60 } as const
export const CRM_PIPELINE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const
export const CRM_CASE_NOTE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const

export const STAGE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,40}$/

export const DEFAULT_PIPELINE_STAGES = [
  { id: 'new', name: null },
  { id: 'documents', name: null },
  { id: 'offers', name: null },
  { id: 'submitted', name: null },
  { id: 'approved', name: null },
  { id: 'closed', name: null },
] as const

export const DEFAULT_STAGE_IDS: readonly string[] = DEFAULT_PIPELINE_STAGES.map((stage) => stage.id)

export function isDefaultStageId(id: string): boolean {
  return DEFAULT_STAGE_IDS.includes(id)
}

export function defaultPipelineStages(): PipelineStage[] {
  return DEFAULT_PIPELINE_STAGES.map((stage) => ({ ...stage }))
}

export interface PipelineStage {
  id: string
  /** null means the localized default label for this id. */
  name: string | null
}

export type CaseStatus = 'pending' | 'active' | 'revoked'

export type CaseHistoryAction =
  | 'created'
  | 'accepted'
  | 'assigned'
  | 'stageChanged'
  | 'nextActionChanged'
  | 'collaboratorAdded'
  | 'collaboratorRemoved'
  | 'revoked'

export interface CaseHistoryEntry {
  action: CaseHistoryAction
  actorId: string
  actorRole: Role
  at: Date
  detail: string | null
}

export interface CaseAccessInput {
  id: string
  role: Role
}

export interface CaseAccessRecord {
  clientUserId: string
  assignedAdvisorId: string | null
  collaborators: readonly string[]
  status: CaseStatus
}

export type CaseAccessRole = 'none' | 'client' | 'collaborator' | 'assignedAdvisor' | 'admin'

/**
 * What the given account may do with a case. Admin sees every case; the
 * client owner keeps sight of their own share including after revoking it;
 * advisors only see active or pending cases they are assigned to or that were
 * explicitly shared with them. Revocation hides the case from every advisor on
 * the next request.
 */
export function caseAccessRole(user: CaseAccessInput, record: CaseAccessRecord): CaseAccessRole {
  if (user.role === 'admin') return 'admin'
  if (user.role === 'client' && record.clientUserId === user.id) return 'client'
  if (record.status === 'revoked') return 'none'
  if (user.role === 'advisor' && record.assignedAdvisorId === user.id) return 'assignedAdvisor'
  if (user.role === 'advisor' && record.collaborators.includes(user.id)) return 'collaborator'
  return 'none'
}

export function canViewCase(access: CaseAccessRole): boolean {
  return access !== 'none'
}

export function canManageCase(access: CaseAccessRole): boolean {
  return access === 'admin' || access === 'assignedAdvisor'
}

export function canAcceptCase(access: CaseAccessRole, status: CaseStatus): boolean {
  return access === 'assignedAdvisor' && status === 'pending'
}

export function canRevokeCase(access: CaseAccessRole): boolean {
  return access === 'admin' || access === 'client'
}

export function canManagePipeline(role: Role): boolean {
  return role === 'advisor' || role === 'admin'
}

export function initialStageId(stages: readonly PipelineStage[]): string {
  return stages[0]?.id ?? DEFAULT_PIPELINE_STAGES[0].id
}

const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase())

export const createAdvisorCaseInputSchema = z
  .object({
    mixId: z.string().trim().min(1).max(64),
    advisorEmail: emailSchema,
    clientEmail: emailSchema.optional(),
    consent: z.boolean().optional(),
  })
  .strict()

export const updateAdvisorCaseInputSchema = z
  .object({
    stageId: z.string().regex(STAGE_ID_PATTERN).optional(),
    nextAction: z.string().trim().max(MAX_NEXT_ACTION_LENGTH).optional(),
    assignedAdvisorEmail: emailSchema.optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.stageId !== undefined ||
      value.nextAction !== undefined ||
      value.assignedAdvisorEmail !== undefined,
    { message: 'empty_patch' },
  )

export const addCollaboratorInputSchema = z.object({ advisorEmail: emailSchema }).strict()

export const clientMixesQuerySchema = z.object({ clientEmail: emailSchema }).strict()

export const caseListQuerySchema = z
  .object({
    q: z.string().trim().max(MAX_CASE_SEARCH_LENGTH).optional(),
    page: z.coerce.number().int().min(1).max(MAX_CASE_PAGE).optional(),
    pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).optional(),
    stage: z.string().regex(STAGE_ID_PATTERN).optional(),
  })
  .strict()

export interface CaseListQuery {
  q: string
  page: number
  pageSize: number
  stageId: string | null
}

export function parseCaseListQuery(input: Record<string, unknown>): CaseListQuery | null {
  const parsed = caseListQuerySchema.safeParse(input)
  if (!parsed.success) return null
  const { q, page, pageSize, stage } = parsed.data
  return {
    q: q ?? '',
    page: page ?? 1,
    pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
    stageId: stage ?? null,
  }
}

const pipelineStageInputSchema = z
  .object({
    id: z.string().regex(STAGE_ID_PATTERN).nullable().optional(),
    name: z.string().trim().min(1).max(MAX_STAGE_NAME_LENGTH).nullable(),
  })
  .strict()
  .superRefine((stage, ctx) => {
    if (stage.name === null && !(typeof stage.id === 'string' && isDefaultStageId(stage.id))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'default_stage_name_required',
        path: ['name'],
      })
    }
  })

export const updatePipelineInputSchema = z
  .object({
    stages: z.array(pipelineStageInputSchema).min(1).max(MAX_PIPELINE_STAGES),
  })
  .strict()
  .superRefine((value, ctx) => {
    const seenIds = new Set<string>()
    const seenNames = new Set<string>()
    value.stages.forEach((stage, index) => {
      if (typeof stage.id === 'string') {
        const key = stage.id.toLowerCase()
        if (seenIds.has(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'duplicate_stage_id',
            path: ['stages', index, 'id'],
          })
        }
        seenIds.add(key)
      }
      const label = (stage.name ?? stage.id ?? '').trim().toLowerCase()
      if (label.length > 0) {
        if (seenNames.has(label)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'duplicate_stage_name',
            path: ['stages', index, 'name'],
          })
        }
        seenNames.add(label)
      }
    })
  })

export type CreateAdvisorCaseInput = z.infer<typeof createAdvisorCaseInputSchema>
export type UpdateAdvisorCaseInput = z.infer<typeof updateAdvisorCaseInputSchema>

/** Stage ids present in the previous pipeline and missing from the new one. */
export function removedStageIds(
  previous: readonly PipelineStage[],
  next: readonly PipelineStage[],
): string[] {
  const kept = new Set(next.map((stage) => stage.id))
  return previous.map((stage) => stage.id).filter((id) => !kept.has(id))
}

/** Escapes a user search term for a safe literal RegExp in a Mongo query. */
export function escapeSearchTerm(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

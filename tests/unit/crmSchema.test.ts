import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PIPELINE_STAGES,
  MAX_NEXT_ACTION_LENGTH,
  MAX_PIPELINE_STAGES,
  MAX_STAGE_NAME_LENGTH,
  addCollaboratorInputSchema,
  caseAccessRole,
  canAcceptCase,
  canManageCase,
  canManagePipeline,
  canRevokeCase,
  canViewCase,
  createAdvisorCaseInputSchema,
  defaultPipelineStages,
  escapeSearchTerm,
  initialStageId,
  parseCaseListQuery,
  removedStageIds,
  updateAdvisorCaseInputSchema,
  updatePipelineInputSchema,
} from '@/server/crm/schema'

const RECORD = {
  clientUserId: 'client-1',
  assignedAdvisorId: 'advisor-1',
  collaborators: ['advisor-2'],
  status: 'active' as const,
}

describe('CRM access rules', () => {
  it('grants each role only the access it owns', () => {
    expect(caseAccessRole({ id: 'client-1', role: 'client' }, RECORD)).toBe('client')
    expect(caseAccessRole({ id: 'advisor-1', role: 'advisor' }, RECORD)).toBe('assignedAdvisor')
    expect(caseAccessRole({ id: 'advisor-2', role: 'advisor' }, RECORD)).toBe('collaborator')
    expect(caseAccessRole({ id: 'advisor-3', role: 'advisor' }, RECORD)).toBe('none')
    expect(caseAccessRole({ id: 'admin-1', role: 'admin' }, RECORD)).toBe('admin')
    expect(caseAccessRole({ id: 'other', role: 'client' }, RECORD)).toBe('none')
  })

  it('does not let a client role claim an advisor assignment', () => {
    expect(caseAccessRole({ id: 'advisor-1', role: 'client' }, RECORD)).toBe('none')
  })

  it('hides revoked cases from advisors while keeping the client and admin view', () => {
    const revoked = { ...RECORD, status: 'revoked' as const }
    expect(caseAccessRole({ id: 'advisor-1', role: 'advisor' }, revoked)).toBe('none')
    expect(caseAccessRole({ id: 'advisor-2', role: 'advisor' }, revoked)).toBe('none')
    expect(caseAccessRole({ id: 'client-1', role: 'client' }, revoked)).toBe('client')
    expect(caseAccessRole({ id: 'admin-1', role: 'admin' }, revoked)).toBe('admin')
  })

  it('limits management, acceptance and revocation to the right roles', () => {
    expect(canManageCase('assignedAdvisor')).toBe(true)
    expect(canManageCase('admin')).toBe(true)
    expect(canManageCase('collaborator')).toBe(false)
    expect(canManageCase('client')).toBe(false)
    expect(canManageCase('none')).toBe(false)

    expect(canAcceptCase('assignedAdvisor', 'pending')).toBe(true)
    expect(canAcceptCase('assignedAdvisor', 'active')).toBe(false)
    expect(canAcceptCase('admin', 'pending')).toBe(false)

    expect(canRevokeCase('client')).toBe(true)
    expect(canRevokeCase('admin')).toBe(true)
    expect(canRevokeCase('assignedAdvisor')).toBe(false)
    expect(canViewCase('none')).toBe(false)
    expect(canManagePipeline('advisor')).toBe(true)
    expect(canManagePipeline('client')).toBe(false)
  })
})

describe('pipeline defaults and validation', () => {
  it('returns a fresh default list each time and picks the first stage', () => {
    const first = defaultPipelineStages()
    first[0].name = 'Changed'
    expect(defaultPipelineStages()[0].name).toBeNull()
    expect(initialStageId(defaultPipelineStages())).toBe(DEFAULT_PIPELINE_STAGES[0].id)
    expect(initialStageId([{ id: 'custom', name: 'Custom' }])).toBe('custom')
    expect(initialStageId([])).toBe('new')
  })

  it('computes removed stage ids without counting reordered or renamed stages', () => {
    const previous = defaultPipelineStages()
    const reordered = [...previous].reverse()
    expect(removedStageIds(previous, reordered)).toEqual([])
    const withNew = [
      ...previous.filter((stage) => stage.id !== 'offers'),
      { id: 'custom', name: 'Custom' },
    ]
    expect(removedStageIds(previous, withNew)).toEqual(['offers'])
  })

  it('accepts bounded reorder, rename, add and remove payloads', () => {
    const valid = updatePipelineInputSchema.safeParse({
      stages: [
        { id: 'new', name: null },
        { id: 'documents', name: '  Collect docs  ' },
        { id: null, name: 'Signing' },
        { name: 'Handover' },
      ],
    })
    expect(valid.success).toBe(true)
    if (valid.success) {
      expect(valid.data.stages[1].name).toBe('Collect docs')
    }
  })

  it('rejects empty, oversized, duplicate and unnamed stages', () => {
    expect(updatePipelineInputSchema.safeParse({ stages: [] }).success).toBe(false)
    expect(
      updatePipelineInputSchema.safeParse({
        stages: Array.from({ length: MAX_PIPELINE_STAGES + 1 }, (_, i) => ({
          name: `Stage ${i}`,
        })),
      }).success,
    ).toBe(false)
    expect(
      updatePipelineInputSchema.safeParse({
        stages: [{ id: 'new', name: 'One' }, { id: 'new', name: 'Two' }],
      }).success,
    ).toBe(false)
    expect(
      updatePipelineInputSchema.safeParse({
        stages: [{ name: 'Same' }, { name: ' same ' }],
      }).success,
    ).toBe(false)
    expect(
      updatePipelineInputSchema.safeParse({
        stages: [{ id: 'custom', name: null }],
      }).success,
    ).toBe(false)
    expect(
      updatePipelineInputSchema.safeParse({
        stages: [{ name: '   ' }],
      }).success,
    ).toBe(false)
    expect(
      updatePipelineInputSchema.safeParse({
        stages: [{ name: 'x'.repeat(MAX_STAGE_NAME_LENGTH + 1) }],
      }).success,
    ).toBe(false)
    expect(
      updatePipelineInputSchema.safeParse({
        stages: [{ name: 'Ok' }],
        userId: 'someone-else',
      }).success,
    ).toBe(false)
  })
})

describe('case input schemas', () => {
  it('normalizes emails and rejects unknown keys', () => {
    const parsed = createAdvisorCaseInputSchema.safeParse({
      mixId: 'mix-1',
      advisorEmail: '  Advisor@Example.COM ',
      consent: true,
    })
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.advisorEmail).toBe('advisor@example.com')
    }
    expect(
      createAdvisorCaseInputSchema.safeParse({
        mixId: 'mix-1',
        advisorEmail: 'advisor@example.com',
        consent: true,
        userId: 'other',
      }).success,
    ).toBe(false)
    expect(
      createAdvisorCaseInputSchema.safeParse({
        mixId: '',
        advisorEmail: 'not-an-email',
      }).success,
    ).toBe(false)
  })

  it('requires at least one field in a case patch', () => {
    expect(updateAdvisorCaseInputSchema.safeParse({}).success).toBe(false)
    expect(updateAdvisorCaseInputSchema.safeParse({ stageId: 'new' }).success).toBe(true)
    expect(updateAdvisorCaseInputSchema.safeParse({ nextAction: '   ' }).success).toBe(true)
    expect(
      updateAdvisorCaseInputSchema.safeParse({ nextAction: 'x'.repeat(MAX_NEXT_ACTION_LENGTH + 1) })
        .success,
    ).toBe(false)
    expect(updateAdvisorCaseInputSchema.safeParse({ stageId: 'bad stage' }).success).toBe(false)
    expect(
      updateAdvisorCaseInputSchema.safeParse({
        assignedAdvisorEmail: 'a@example.com',
        extra: true,
      }).success,
    ).toBe(false)
  })

  it('validates collaborator input and list query bounds', () => {
    expect(addCollaboratorInputSchema.safeParse({ advisorEmail: 'a@example.com' }).success).toBe(
      true,
    )
    expect(
      addCollaboratorInputSchema.safeParse({ advisorEmail: 'a@example.com', role: 'admin' })
        .success,
    ).toBe(false)
    expect(parseCaseListQuery({})).toEqual({ q: '', page: 1, pageSize: 10, stageId: null })
    expect(parseCaseListQuery({ q: ' Dana ', page: '2', pageSize: '25', stage: 'new' })).toEqual({
      q: 'Dana',
      page: 2,
      pageSize: 25,
      stageId: 'new',
    })
    expect(parseCaseListQuery({ page: '0' })).toBeNull()
    expect(parseCaseListQuery({ pageSize: '26' })).toBeNull()
    expect(parseCaseListQuery({ page: '1.5' })).toBeNull()
    expect(parseCaseListQuery({ q: 'x'.repeat(101) })).toBeNull()
    expect(parseCaseListQuery({ unknown: '1' })).toBeNull()
    expect(parseCaseListQuery({ stage: 'bad stage' })).toBeNull()
  })

  it('escapes regex characters in a search term', () => {
    expect(escapeSearchTerm('a.b[c](d)*+?^$\\{x}|')).toBe('a\\.b\\[c\\]\\(d\\)\\*\\+\\?\\^\\$\\\\\\{x\\}\\|')
  })
})

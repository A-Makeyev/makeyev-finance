'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { SavedMix } from '@/features/mixes/api'

/**
 * Client access to the CRM endpoints. The server owns authorization, access
 * checks, validation and rate limits; these hooks only carry typed payloads
 * and invalidate the affected queries after a mutation.
 */

export interface PipelineStage {
  id: string
  name: string | null
}

export interface PipelineStageInput {
  id?: string | null
  name: string | null
}

export interface AdvisorCaseHistoryEntry {
  action:
    | 'created'
    | 'accepted'
    | 'assigned'
    | 'stageChanged'
    | 'nextActionChanged'
    | 'collaboratorAdded'
    | 'collaboratorRemoved'
    | 'revoked'
  actorId: string
  actorRole: 'client' | 'advisor' | 'admin'
  at: string
  detail: string | null
}

export interface AdvisorCaseSummary {
  id: string
  status: 'pending' | 'active' | 'revoked'
  stageId: string
  stageName: string | null
  nextAction: string
  mixId: string
  mixLabel: string | null
  clientUserId: string
  clientEmail: string | null
  clientName: string | null
  assignedAdvisorId: string | null
  assignedAdvisorEmail: string | null
  collaborators: Array<{ id: string; email: string | null; name: string | null }>
  createdAt: string
  updatedAt: string
  acceptedAt: string | null
}

export interface AdvisorCaseDetail extends AdvisorCaseSummary {
  mix: SavedMix | null
  pipeline: PipelineStage[]
  history: AdvisorCaseHistoryEntry[]
  access: 'none' | 'client' | 'collaborator' | 'assignedAdvisor' | 'admin'
}

export interface AdvisorCaseList {
  cases: AdvisorCaseSummary[]
  page: number
  pageSize: number
  total: number
  hasMore: boolean
}

export interface ClientCaseShare {
  id: string
  mixId: string
  mixLabel: string | null
  advisorEmail: string | null
  advisorName: string | null
  status: 'pending' | 'active' | 'revoked'
  stageId: string
  createdAt: string
  updatedAt: string
  acceptedAt: string | null
}

export interface CrmCaseNote {
  id: string
  mixId: string
  body: string
  authorId: string
  createdAt: string
  updatedAt: string
  authorIsYou: boolean
  authorIsClient: boolean
}

export interface ClientMixOptions {
  client: { email: string; name: string | null }
  mixes: Array<{ id: string; label: string }>
}

export interface AdvisorCaseQuery {
  q: string
  page: number
  pageSize: number
  stage: string
}

async function errorToken(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null
  return typeof body?.error === 'string' ? body.error : 'unknown'
}

async function jsonRequest<T>(url: string, method: string, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw new Error(await errorToken(response))
  return (await response.json()) as T
}

export const crmKeys = {
  all: ['crm'] as const,
  pipeline: ['crm', 'pipeline'] as const,
  cases: (query: AdvisorCaseQuery) =>
    ['crm', 'cases', query.q, query.page, query.pageSize, query.stage] as const,
  case: (id: string) => ['crm', 'case', id] as const,
  notes: (id: string) => ['crm', 'notes', id] as const,
  clientMixes: (email: string) => ['crm', 'client-mixes', email] as const,
  shares: ['case-shares'] as const,
}

export function useAdvisorPipeline(enabled = true) {
  return useQuery({
    queryKey: crmKeys.pipeline,
    queryFn: async (): Promise<PipelineStage[]> => {
      const result = await jsonRequest<{ stages: PipelineStage[] }>('/api/advisor-pipeline', 'GET')
      return result.stages
    },
    enabled,
    staleTime: 15_000,
  })
}

export function useUpdateAdvisorPipeline() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (stages: PipelineStageInput[]): Promise<PipelineStage[]> => {
      const result = await jsonRequest<{ stages: PipelineStage[] }>(
        '/api/advisor-pipeline',
        'PUT',
        { stages },
      )
      return result.stages
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

function caseListUrl(query: AdvisorCaseQuery): string {
  const params = new URLSearchParams()
  if (query.q.trim()) params.set('q', query.q.trim())
  params.set('page', String(query.page))
  params.set('pageSize', String(query.pageSize))
  if (query.stage) params.set('stage', query.stage)
  return `/api/advisor-cases?${params.toString()}`
}

export function useAdvisorCases(query: AdvisorCaseQuery, enabled = true) {
  return useQuery({
    queryKey: crmKeys.cases(query),
    queryFn: () => jsonRequest<AdvisorCaseList>(caseListUrl(query), 'GET'),
    enabled,
    staleTime: 10_000,
  })
}

export function useAdvisorCase(id: string | null) {
  return useQuery({
    queryKey: crmKeys.case(id ?? ''),
    queryFn: async (): Promise<AdvisorCaseDetail> => {
      const result = await jsonRequest<{ case: AdvisorCaseDetail }>(
        `/api/advisor-cases/${encodeURIComponent(id ?? '')}`,
        'GET',
      )
      return result.case
    },
    enabled: Boolean(id),
    staleTime: 5_000,
  })
}

export function useClientMixOptions(email: string | null) {
  return useQuery({
    queryKey: crmKeys.clientMixes(email ?? ''),
    queryFn: () =>
      jsonRequest<ClientMixOptions>(
        `/api/advisor-cases/client-mixes?clientEmail=${encodeURIComponent(email ?? '')}`,
        'GET',
      ),
    enabled: Boolean(email),
    retry: false,
    staleTime: 0,
  })
}

export interface CreateAdvisorCasePayload {
  mixId: string
  advisorEmail: string
  clientEmail?: string
  consent?: boolean
}

export function useCreateAdvisorCase() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateAdvisorCasePayload) =>
      jsonRequest<{ case: { id: string; status: string; stageId: string } }>(
        '/api/advisor-cases',
        'POST',
        payload,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: crmKeys.all })
      void queryClient.invalidateQueries({ queryKey: crmKeys.shares })
    },
  })
}

export interface UpdateAdvisorCasePayload {
  id: string
  stageId?: string
  nextAction?: string
  assignedAdvisorEmail?: string
}

export function useUpdateAdvisorCase() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: UpdateAdvisorCasePayload) => {
      const { id, ...body } = payload
      const result = await jsonRequest<{
        case: {
          id: string
          stageId: string
          nextAction: string
          assignedAdvisorId: string | null
          changed: boolean
        }
      }>(`/api/advisor-cases/${encodeURIComponent(id)}`, 'PATCH', body)
      return result.case
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: crmKeys.case(result.id) })
      void queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

export function useAcceptAdvisorCase() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      jsonRequest<{ case: { id: string; status: string } }>(
        `/api/advisor-cases/${encodeURIComponent(id)}/accept`,
        'POST',
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

export function useAddCollaborator() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: { id: string; advisorEmail: string }) =>
      jsonRequest<{ ok: boolean; collaboratorId: string }>(
        `/api/advisor-cases/${encodeURIComponent(payload.id)}/collaborators`,
        'POST',
        { advisorEmail: payload.advisorEmail },
      ),
    onSuccess: (_result, payload) => {
      void queryClient.invalidateQueries({ queryKey: crmKeys.case(payload.id) })
      void queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

export function useRemoveCollaborator() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: { id: string; advisorId: string }) =>
      jsonRequest<{ ok: boolean }>(
        `/api/advisor-cases/${encodeURIComponent(payload.id)}/collaborators/${encodeURIComponent(payload.advisorId)}`,
        'DELETE',
      ),
    onSuccess: (_result, payload) => {
      void queryClient.invalidateQueries({ queryKey: crmKeys.case(payload.id) })
      void queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

export function useCrmCaseNotes(caseId: string | null) {
  return useQuery({
    queryKey: crmKeys.notes(caseId ?? ''),
    queryFn: async (): Promise<CrmCaseNote[]> => {
      const result = await jsonRequest<{ notes: CrmCaseNote[] }>(
        `/api/advisor-cases/${encodeURIComponent(caseId ?? '')}/notes`,
        'GET',
      )
      return result.notes
    },
    enabled: Boolean(caseId),
    staleTime: 5_000,
  })
}

export function useAddCrmCaseNote(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: string): Promise<CrmCaseNote> => {
      const result = await jsonRequest<{ note: CrmCaseNote }>(
        `/api/advisor-cases/${encodeURIComponent(caseId ?? '')}/notes`,
        'POST',
        { body },
      )
      return result.note
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: crmKeys.notes(caseId ?? '') })
      void queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

export function useClientCaseShares(enabled = true) {
  return useQuery({
    queryKey: crmKeys.shares,
    queryFn: async (): Promise<ClientCaseShare[]> => {
      const result = await jsonRequest<{ shares: ClientCaseShare[] }>('/api/case-shares', 'GET')
      return result.shares
    },
    enabled,
    staleTime: 10_000,
  })
}

export function useRevokeClientShare() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      jsonRequest<{ ok: boolean; alreadyRevoked: boolean }>(
        `/api/case-shares/${encodeURIComponent(id)}`,
        'DELETE',
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: crmKeys.shares })
      void queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

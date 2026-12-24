'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

/**
 * Client access to case feedback survey endpoints. Access checks, consent,
 * answer validation, concurrency and retention live on the server; these hooks
 * only carry typed payloads and refresh the affected queries.
 */

export type SurveyMilestone =
  | 'intake'
  | 'documents'
  | 'offer'
  | 'submission'
  | 'closing'
  | 'general'

export type SurveyRetentionDays = 30 | 90 | 180 | 365
export type SurveyStatus = 'open' | 'closed'
export type SurveyQuestionType = 'rating' | 'singleChoice' | 'text'
export type ResponseAttribution = 'named' | 'anonymous'

export interface SurveyQuestion {
  id: string
  prompt: string
  type: SurveyQuestionType
  required: boolean
  options: string[]
}

export interface SurveyQuestionInput {
  id: string
  prompt: string
  type: SurveyQuestionType
  required?: boolean
  options?: string[]
}

export interface SurveyView {
  id: string
  caseId: string
  title: string
  intro: string | null
  milestone: SurveyMilestone
  retentionDays: SurveyRetentionDays
  questions: SurveyQuestion[]
  status: SurveyStatus
  closedAt: string | null
  createdAt: string
  updatedAt: string
  responseCount: number | null
  submitted: boolean | null
  canRespond: boolean | null
  canManage: boolean
}

export type SurveyQuestionAggregate =
  | {
      questionId: string
      type: 'rating'
      count: number
      average: number | null
      lowSample: boolean
    }
  | {
      questionId: string
      type: 'singleChoice'
      count: number
      options: Array<{ option: string; count: number }>
      lowSample: boolean
    }
  | {
      questionId: string
      type: 'text'
      count: number
      lowSample: boolean
    }

export interface SurveyResults {
  responseCount: number
  lowSample: boolean
  questions: SurveyQuestionAggregate[]
}

export interface SurveyDetail extends SurveyView {
  aggregate: SurveyResults | null
}

export interface CaseSurveyList {
  surveys: SurveyView[]
  access: 'none' | 'client' | 'collaborator' | 'assignedAdvisor' | 'admin'
  canManage: boolean
}

export interface SurveyAnswer {
  questionId: string
  value: number | string
}

export interface SurveyResponseView {
  id: string
  surveyId: string
  attribution: ResponseAttribution
  attributed: boolean
  clientName: string | null
  clientEmail: string | null
  consentAt: string
  submittedAt: string
  expiresAt: string
  answers: SurveyAnswer[]
}

export interface CreateSurveyPayload {
  title: string
  intro?: string | null
  milestone: SurveyMilestone
  retentionDays?: SurveyRetentionDays
  questions: SurveyQuestionInput[]
}

export interface UpdateSurveyPayload {
  title?: string
  intro?: string | null
  milestone?: SurveyMilestone
  retentionDays?: SurveyRetentionDays
  questions?: SurveyQuestionInput[]
  status?: SurveyStatus
}

export interface SubmitResponsePayload {
  consent: boolean
  attribution: ResponseAttribution
  answers: SurveyAnswer[]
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

export const surveyKeys = {
  caseSurveys: (caseId: string) => ['crm', 'surveys', 'case', caseId] as const,
  survey: (surveyId: string) => ['crm', 'surveys', 'detail', surveyId] as const,
  responses: (surveyId: string) => ['crm', 'surveys', 'responses', surveyId] as const,
  reports: ['advisor-reports'] as const,
}

export function useCaseSurveys(caseId: string | null, enabled = true) {
  return useQuery({
    queryKey: surveyKeys.caseSurveys(caseId ?? ''),
    queryFn: () =>
      jsonRequest<CaseSurveyList>(
        `/api/advisor-cases/${encodeURIComponent(caseId ?? '')}/surveys`,
        'GET',
      ),
    enabled: Boolean(caseId) && enabled,
    staleTime: 5_000,
  })
}

export function useCreateSurvey(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateSurveyPayload): Promise<SurveyView> => {
      const result = await jsonRequest<{ survey: SurveyView }>(
        `/api/advisor-cases/${encodeURIComponent(caseId ?? '')}/surveys`,
        'POST',
        payload,
      )
      return result.survey
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: surveyKeys.caseSurveys(caseId ?? '') })
      void queryClient.invalidateQueries({ queryKey: surveyKeys.reports })
    },
  })
}

export function useUpdateSurvey(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { id: string; patch: UpdateSurveyPayload }) => {
      const { id, patch } = payload
      const result = await jsonRequest<{ survey: SurveyView; changed: boolean }>(
        `/api/surveys/${encodeURIComponent(id)}`,
        'PATCH',
        patch,
      )
      return result.survey
    },
    onSuccess: (_survey, payload) => {
      void queryClient.invalidateQueries({ queryKey: surveyKeys.caseSurveys(caseId ?? '') })
      void queryClient.invalidateQueries({ queryKey: surveyKeys.survey(payload.id) })
      void queryClient.invalidateQueries({ queryKey: surveyKeys.responses(payload.id) })
      void queryClient.invalidateQueries({ queryKey: surveyKeys.reports })
    },
  })
}

export function useDeleteSurvey(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      jsonRequest<{ ok: boolean; surveyId: string }>(
        `/api/surveys/${encodeURIComponent(id)}`,
        'DELETE',
      ),
    onSuccess: (_result, id) => {
      void queryClient.invalidateQueries({ queryKey: surveyKeys.caseSurveys(caseId ?? '') })
      void queryClient.invalidateQueries({ queryKey: surveyKeys.survey(id) })
      void queryClient.invalidateQueries({ queryKey: surveyKeys.responses(id) })
      void queryClient.invalidateQueries({ queryKey: surveyKeys.reports })
    },
  })
}

export function useSurveyDetail(surveyId: string | null) {
  return useQuery({
    queryKey: surveyKeys.survey(surveyId ?? ''),
    queryFn: async (): Promise<SurveyDetail> => {
      const result = await jsonRequest<{ survey: SurveyDetail }>(
        `/api/surveys/${encodeURIComponent(surveyId ?? '')}`,
        'GET',
      )
      return result.survey
    },
    enabled: Boolean(surveyId),
    staleTime: 5_000,
  })
}

export function useSurveyResponses(surveyId: string | null, enabled = true) {
  return useQuery({
    queryKey: surveyKeys.responses(surveyId ?? ''),
    queryFn: async (): Promise<SurveyResponseView[]> => {
      const result = await jsonRequest<{ responses: SurveyResponseView[] }>(
        `/api/surveys/${encodeURIComponent(surveyId ?? '')}/responses`,
        'GET',
      )
      return result.responses
    },
    enabled: Boolean(surveyId) && enabled,
    retry: false,
    staleTime: 5_000,
  })
}

export function useSubmitSurveyResponse(surveyId: string | null, caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: SubmitResponsePayload) =>
      jsonRequest<{
        ok: boolean
        response: { submittedAt: string; expiresAt: string; attribution: ResponseAttribution }
      }>(`/api/surveys/${encodeURIComponent(surveyId ?? '')}/responses`, 'POST', payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: surveyKeys.caseSurveys(caseId ?? '') })
      void queryClient.invalidateQueries({ queryKey: surveyKeys.survey(surveyId ?? '') })
      void queryClient.invalidateQueries({ queryKey: surveyKeys.responses(surveyId ?? '') })
      void queryClient.invalidateQueries({ queryKey: surveyKeys.reports })
    },
  })
}

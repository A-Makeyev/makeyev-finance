'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

/**
 * Client hooks for Step 39 bank letters, package export and the advisor-reported
 * submission log. Authorization, snapshot capture, approval rules and hashing
 * all live on the server; these hooks only carry typed payloads and refresh the
 * affected queries.
 */

export type BankLetterLocale = 'he' | 'en'
export type BankLetterStatus = 'draft' | 'approved'
export type MissingFieldToken =
  | 'clientName'
  | 'mixLabel'
  | 'propertyValue'
  | 'equity'
  | 'income'
  | 'requestedLoan'
  | 'monthlyPayment'
  | 'purpose'
  | 'tracks'
  | 'approvalDate'
  | 'requiredDocuments'
export type SubmissionChannel = 'bank_website' | 'email' | 'branch' | 'other'

export interface BankLetterOfficialLink {
  id: string
  title: string
  url: string
}

export interface BankLetterSnapshotTrack {
  type: string
  amount: number | null
  annualRatePercent: number | null
  years: number | null
}

export interface BankLetterSnapshot {
  capturedAt: string
  clientName: string | null
  mixLabel: string | null
  propertyValue: number | null
  equity: number | null
  income: number | null
  requestedLoan: number | null
  monthlyPayment: number | null
  purpose: 'first' | 'upgrade' | 'investment' | null
  approvalDate: string | null
  rateValidity: {
    status: 'valid' | 'expiring' | 'expired'
    daysRemaining: number
    validUntil: string
  } | null
  tracks: BankLetterSnapshotTrack[]
  checklist: {
    requested: number
    received: number
    needsCorrection: number
    verified: number
    cancelled: number
    requiredMissing: number
  }
}

export interface LetterHistoryEntry {
  action: 'created' | 'regenerated' | 'edited' | 'approved' | 'reopened'
  actorId: string
  actorRole: 'advisor' | 'admin'
  at: string
  detail: string | null
}

export interface BankLetter {
  id: string
  caseId: string
  templateId: string
  templateVersion: string
  locale: BankLetterLocale
  recipient: string
  subject: string
  body: string
  officialLink: BankLetterOfficialLink | null
  snapshot: BankLetterSnapshot
  missingFields: MissingFieldToken[]
  status: BankLetterStatus
  approvedBy: string | null
  approvedAt: string | null
  approvedTemplateVersion: string | null
  snapshotHash: string | null
  contentHash: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
  history: LetterHistoryEntry[]
  canManage: boolean
  canExport: boolean
  previewHtml: string
}

export interface CaseBankLetters {
  letters: BankLetter[]
  access: 'none' | 'client' | 'collaborator' | 'assignedAdvisor' | 'admin'
  canManage: boolean
}

export interface SubmissionEvent {
  id: string
  caseId: string
  letterId: string | null
  channel: SubmissionChannel
  submittedAt: string
  reference: string | null
  note: string | null
  recordedBy: string
  source: 'advisor_reported'
  createdAt: string
}

export interface CaseSubmissionEvents {
  events: SubmissionEvent[]
  access: 'none' | 'client' | 'collaborator' | 'assignedAdvisor' | 'admin'
  canManage: boolean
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

export const bankLetterKeys = {
  letters: (caseId: string) => ['crm', 'bank-letters', caseId] as const,
  submissions: (caseId: string) => ['crm', 'submissions', caseId] as const,
}

export function useCaseBankLetters(caseId: string | null) {
  return useQuery({
    queryKey: bankLetterKeys.letters(caseId ?? ''),
    queryFn: () =>
      jsonRequest<CaseBankLetters>(
        `/api/advisor-cases/${encodeURIComponent(caseId ?? '')}/bank-letters`,
        'GET',
      ),
    enabled: Boolean(caseId),
    staleTime: 5_000,
  })
}

export function useCreateBankLetter(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      locale: BankLetterLocale
      officialLinkId?: string | null
    }): Promise<BankLetter> => {
      const result = await jsonRequest<{ letter: BankLetter }>(
        `/api/advisor-cases/${encodeURIComponent(caseId ?? '')}/bank-letters`,
        'POST',
        input,
      )
      return result.letter
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bankLetterKeys.letters(caseId ?? '') })
    },
  })
}

export function useUpdateBankLetter(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      id: string
      recipient?: string
      subject?: string
      body?: string
      officialLinkId?: string | null
    }): Promise<{ letter: BankLetter; reopened: boolean; changed: boolean }> => {
      const { id, ...body } = payload
      return jsonRequest<{ letter: BankLetter; reopened: boolean; changed: boolean }>(
        `/api/bank-letters/${encodeURIComponent(id)}`,
        'PATCH',
        body,
      )
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bankLetterKeys.letters(caseId ?? '') })
    },
  })
}

export function useRegenerateBankLetter(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string): Promise<BankLetter> => {
      const result = await jsonRequest<{ letter: BankLetter }>(
        `/api/bank-letters/${encodeURIComponent(id)}/regenerate`,
        'POST',
        {},
      )
      return result.letter
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bankLetterKeys.letters(caseId ?? '') })
    },
  })
}

export function useApproveBankLetter(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { id: string; acknowledgeMissing: boolean }): Promise<BankLetter> => {
      const { id, acknowledgeMissing } = payload
      const result = await jsonRequest<{ letter: BankLetter }>(
        `/api/bank-letters/${encodeURIComponent(id)}/approve`,
        'POST',
        { acknowledgeMissing },
      )
      return result.letter
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bankLetterKeys.letters(caseId ?? '') })
    },
  })
}

export function useDeleteBankLetter(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      jsonRequest<{ ok: boolean }>(`/api/bank-letters/${encodeURIComponent(id)}`, 'DELETE'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bankLetterKeys.letters(caseId ?? '') })
      void queryClient.invalidateQueries({ queryKey: bankLetterKeys.submissions(caseId ?? '') })
    },
  })
}

export function useSubmissionEvents(caseId: string | null, enabled = true) {
  return useQuery({
    queryKey: bankLetterKeys.submissions(caseId ?? ''),
    queryFn: () =>
      jsonRequest<CaseSubmissionEvents>(
        `/api/advisor-cases/${encodeURIComponent(caseId ?? '')}/submissions`,
        'GET',
      ),
    enabled: Boolean(caseId) && enabled,
    staleTime: 5_000,
  })
}

export function useCreateSubmissionEvent(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      channel: SubmissionChannel
      submittedAt: string
      reference?: string | null
      note?: string | null
      letterId?: string | null
    }): Promise<SubmissionEvent> => {
      const result = await jsonRequest<{ event: SubmissionEvent }>(
        `/api/advisor-cases/${encodeURIComponent(caseId ?? '')}/submissions`,
        'POST',
        input,
      )
      return result.event
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bankLetterKeys.submissions(caseId ?? '') })
    },
  })
}

export function useDeleteSubmissionEvent(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      jsonRequest<{ ok: boolean }>(`/api/case-submissions/${encodeURIComponent(id)}`, 'DELETE'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bankLetterKeys.submissions(caseId ?? '') })
    },
  })
}

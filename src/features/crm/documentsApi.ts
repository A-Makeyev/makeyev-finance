'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

/**
 * Client access to the private case document vault, checklist and official
 * document library endpoints. Authorization, transitions, file sniffing and
 * caps all live on the server; these hooks only carry typed payloads and
 * refresh the affected queries.
 */

export type DocumentType =
  | 'identity'
  | 'payslip'
  | 'bank_statement'
  | 'tax_assessment'
  | 'property_contract'
  | 'mortgage_statement'
  | 'other'

export type ChecklistStatus =
  | 'requested'
  | 'received'
  | 'needs_correction'
  | 'verified'
  | 'cancelled'

export interface CaseDocumentFile {
  id: string
  checklistItemId: string | null
  docType: DocumentType
  title: string
  filename: string
  contentType: string
  size: number
  uploadedBy: string
  uploadedByRole: 'client' | 'advisor' | 'admin'
  uploadedAt: string
  canDelete: boolean
}

export interface ChecklistHistoryEntry {
  action:
    | 'requested'
    | 'uploaded'
    | 'needsCorrection'
    | 'verified'
    | 'reopened'
    | 'cancelled'
    | 'fileRemoved'
  actorId: string
  actorRole: 'client' | 'advisor' | 'admin'
  at: string
  detail: string | null
}

export interface ChecklistItem {
  id: string
  caseId: string
  title: string
  docType: DocumentType
  required: boolean
  dueDate: string | null
  status: ChecklistStatus
  note: string | null
  requestedBy: string
  reviewerId: string | null
  reviewedAt: string | null
  createdAt: string
  updatedAt: string
  history: ChecklistHistoryEntry[]
  files: CaseDocumentFile[]
  canManage: boolean
}

export interface CaseChecklist {
  items: ChecklistItem[]
  generalFiles: CaseDocumentFile[]
  access: 'none' | 'client' | 'collaborator' | 'assignedAdvisor' | 'admin'
  canManage: boolean
  canUpload: boolean
}

export interface DocumentLibraryItem {
  id: string
  title: string
  publisher: string
  url: string
  language: 'he' | 'en'
  versionLabel: string | null
  effectiveDate: string | null
  reviewedAt: string
  updatedAt: string
}

export interface DocumentLibraryInput {
  title: string
  publisher: string
  url: string
  language: 'he' | 'en'
  versionLabel?: string | null
  effectiveDate?: string | null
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

export const documentKeys = {
  checklist: (caseId: string) => ['crm', 'checklist', caseId] as const,
  library: ['documents', 'library'] as const,
}

export function useCaseChecklist(caseId: string | null) {
  return useQuery({
    queryKey: documentKeys.checklist(caseId ?? ''),
    queryFn: () =>
      jsonRequest<CaseChecklist>(
        `/api/advisor-cases/${encodeURIComponent(caseId ?? '')}/checklist`,
        'GET',
      ),
    enabled: Boolean(caseId),
    staleTime: 5_000,
  })
}

export function useCreateChecklistItem(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      title: string
      docType: DocumentType
      required?: boolean
      dueDate?: string | null
    }): Promise<ChecklistItem> => {
      const result = await jsonRequest<{ item: ChecklistItem }>(
        `/api/advisor-cases/${encodeURIComponent(caseId ?? '')}/checklist`,
        'POST',
        input,
      )
      return result.item
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentKeys.checklist(caseId ?? '') })
    },
  })
}

export function useUpdateChecklistItem(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      id: string
      status?: ChecklistStatus
      note?: string | null
      title?: string
      docType?: DocumentType
      required?: boolean
      dueDate?: string | null
    }): Promise<ChecklistItem> => {
      const { id, ...body } = payload
      const result = await jsonRequest<{ item: ChecklistItem }>(
        `/api/case-checklist/${encodeURIComponent(id)}`,
        'PATCH',
        body,
      )
      return result.item
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentKeys.checklist(caseId ?? '') })
    },
  })
}

export function useDeleteChecklistItem(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      jsonRequest<{ ok: boolean }>(`/api/case-checklist/${encodeURIComponent(id)}`, 'DELETE'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentKeys.checklist(caseId ?? '') })
    },
  })
}

export function useUploadCaseDocument(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      file: File
      checklistItemId?: string | null
      docType?: DocumentType
      title?: string
    }): Promise<CaseDocumentFile> => {
      const form = new FormData()
      form.append('file', input.file)
      if (input.checklistItemId) form.append('checklistItemId', input.checklistItemId)
      if (input.docType) form.append('docType', input.docType)
      if (input.title) form.append('title', input.title)
      const response = await fetch(
        `/api/advisor-cases/${encodeURIComponent(caseId ?? '')}/documents`,
        { method: 'POST', body: form },
      )
      if (!response.ok) throw new Error(await errorToken(response))
      const result = (await response.json()) as { file: CaseDocumentFile }
      return result.file
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentKeys.checklist(caseId ?? '') })
    },
  })
}

export function useDeleteCaseDocumentFile(caseId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      jsonRequest<{ ok: boolean }>(`/api/case-documents/${encodeURIComponent(id)}`, 'DELETE'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentKeys.checklist(caseId ?? '') })
    },
  })
}

export function useDocumentLibrary() {
  return useQuery({
    queryKey: documentKeys.library,
    queryFn: async (): Promise<DocumentLibraryItem[]> => {
      const result = await jsonRequest<{ items: DocumentLibraryItem[] }>(
        '/api/document-library',
        'GET',
      )
      return result.items
    },
    staleTime: 30_000,
  })
}

export function useCreateDocumentLibraryItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: DocumentLibraryInput) => {
      const result = await jsonRequest<{ item: DocumentLibraryItem }>(
        '/api/document-library',
        'POST',
        input,
      )
      return result.item
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentKeys.library })
    },
  })
}

export function useUpdateDocumentLibraryItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { id: string } & DocumentLibraryInput) => {
      const { id, ...body } = payload
      const result = await jsonRequest<{ item: DocumentLibraryItem }>(
        `/api/document-library/${encodeURIComponent(id)}`,
        'PUT',
        body,
      )
      return result.item
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentKeys.library })
    },
  })
}

export function useDeleteDocumentLibraryItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      jsonRequest<{ ok: boolean }>(
        `/api/document-library/${encodeURIComponent(id)}`,
        'DELETE',
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentKeys.library })
    },
  })
}

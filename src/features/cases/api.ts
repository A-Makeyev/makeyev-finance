'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { SharedCaseSnapshot } from '@/features/advisor/dealOverview'

/**
 * Client access to case notes and support tickets. Thin on purpose: the server
 * owns validation, ownership and rate limits, and rebuilds shared case data
 * from the caller's own saved mix.
 */

export interface CaseNote {
  id: string
  mixId: string
  body: string
  createdAt: string
  updatedAt: string
  /** False for notes written by an advisor on a shared case. */
  canEdit?: boolean
}

export interface SupportTicket {
  id: string
  subject: string
  body: string
  sharedCase: SharedCaseSnapshot | null
  createdAt: string
  deliveredAt: string | null
}

async function errorToken(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null
  return typeof body?.error === 'string' ? body.error : 'unknown'
}

export function caseNotesKey(mixId: string) {
  return ['case-notes', mixId] as const
}

export async function fetchCaseNotes(mixId: string): Promise<CaseNote[]> {
  const response = await fetch(`/api/cases/${encodeURIComponent(mixId)}/notes`)
  if (!response.ok) throw new Error(await errorToken(response))
  const result = (await response.json()) as { notes: CaseNote[] }
  return result.notes
}

export function useCaseNotes(mixId: string, enabled: boolean) {
  return useQuery({
    queryKey: caseNotesKey(mixId),
    queryFn: () => fetchCaseNotes(mixId),
    enabled: enabled && Boolean(mixId),
    staleTime: 15_000,
  })
}

export function useAddCaseNote(mixId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: string): Promise<CaseNote> => {
      const response = await fetch(`/api/cases/${encodeURIComponent(mixId)}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      })
      if (!response.ok) throw new Error(await errorToken(response))
      const result = (await response.json()) as { note: CaseNote }
      return result.note
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: caseNotesKey(mixId) })
    },
  })
}

export function useUpdateCaseNote(mixId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; body: string }): Promise<CaseNote> => {
      const response = await fetch(`/api/case-notes/${encodeURIComponent(input.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: input.body }),
      })
      if (!response.ok) throw new Error(await errorToken(response))
      const result = (await response.json()) as { note: CaseNote }
      return result.note
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: caseNotesKey(mixId) })
    },
  })
}

export function useDeleteCaseNote(mixId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const response = await fetch(`/api/case-notes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!response.ok) throw new Error(await errorToken(response))
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: caseNotesKey(mixId) })
    },
  })
}

export const SUPPORT_TICKETS_KEY = ['support-tickets'] as const

export function useSupportTickets(enabled: boolean) {
  return useQuery({
    queryKey: SUPPORT_TICKETS_KEY,
    queryFn: async (): Promise<SupportTicket[]> => {
      const response = await fetch('/api/support-tickets')
      if (!response.ok) throw new Error(await errorToken(response))
      const result = (await response.json()) as { tickets: SupportTicket[] }
      return result.tickets
    },
    enabled,
    staleTime: 15_000,
  })
}

export interface CreateSupportTicketPayload {
  subject: string
  body: string
  includeCase: boolean
  mixId: string | null
  consent: boolean
}

export function useCreateSupportTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      payload: CreateSupportTicketPayload,
    ): Promise<{ ticket: SupportTicket; notified: boolean }> => {
      const response = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!response.ok) throw new Error(await errorToken(response))
      return (await response.json()) as { ticket: SupportTicket; notified: boolean }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUPPORT_TICKETS_KEY })
    },
  })
}

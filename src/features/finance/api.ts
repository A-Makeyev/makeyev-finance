'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { FinancialProfile, FinancialProfilePayload } from './types'

/**
 * Client access to /api/financial-profile. Thin on purpose: the server owns
 * validation, ownership and provenance, so a UI bug cannot bypass them.
 */

export const FINANCIAL_PROFILE_QUERY_KEY = ['financial-profile'] as const

interface FinancialProfileResponse {
  profile: FinancialProfile | null
}

async function errorToken(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null
  return typeof body?.error === 'string' ? body.error : 'unknown'
}

async function fetchFinancialProfile(): Promise<FinancialProfile | null> {
  const response = await fetch('/api/financial-profile')
  if (!response.ok) throw new Error(await errorToken(response))
  const data = (await response.json()) as FinancialProfileResponse
  return data.profile
}

export function useFinancialProfile(enabled: boolean) {
  return useQuery({
    queryKey: FINANCIAL_PROFILE_QUERY_KEY,
    queryFn: fetchFinancialProfile,
    enabled,
    staleTime: 30_000,
  })
}

export function useSaveFinancialProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: FinancialProfilePayload): Promise<FinancialProfile> => {
      const response = await fetch('/api/financial-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!response.ok) throw new Error(await errorToken(response))
      const result = (await response.json()) as FinancialProfileResponse
      if (!result.profile) throw new Error('invalid_response')
      return result.profile
    },
    onSuccess: (profile) => {
      queryClient.setQueryData<FinancialProfile | null>(FINANCIAL_PROFILE_QUERY_KEY, profile)
    },
  })
}

export function useDeleteFinancialProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<void> => {
      const response = await fetch('/api/financial-profile', { method: 'DELETE' })
      if (!response.ok) throw new Error(await errorToken(response))
    },
    onSuccess: () => {
      queryClient.setQueryData<FinancialProfile | null>(FINANCIAL_PROFILE_QUERY_KEY, null)
    },
  })
}

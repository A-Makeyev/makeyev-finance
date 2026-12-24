'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  AdminReferralStatus,
  Partner,
  PartnerInput,
  PartnerReferral,
} from './types'

/**
 * Client access to the partner directory and referral endpoints. The server
 * owns authorization, consent checks, validation and rate limits; these hooks
 * only carry typed payloads and invalidate the affected queries.
 */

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

export const partnerKeys = {
  all: ['partners'] as const,
  directory: ['partners', 'directory'] as const,
  admin: ['partners', 'admin'] as const,
  referralAll: ['partner-referrals'] as const,
  myReferrals: ['partner-referrals', 'mine'] as const,
  adminReferrals: ['partner-referrals', 'all'] as const,
}

export function usePartners(enabled = true) {
  return useQuery({
    queryKey: partnerKeys.directory,
    queryFn: async (): Promise<Partner[]> => {
      const result = await jsonRequest<{ partners: Partner[] }>('/api/partners', 'GET')
      return result.partners
    },
    enabled,
    staleTime: 30_000,
  })
}

export interface ReferralRequestInput {
  partnerId: string
  consent: boolean
  contactEmail: string
  phone: string | null
  note: string | null
}

export function useRequestReferral() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: ReferralRequestInput): Promise<PartnerReferral> => {
      const result = await jsonRequest<{ referral: PartnerReferral }>(
        '/api/partner-referrals',
        'POST',
        input,
      )
      return result.referral
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: partnerKeys.referralAll })
    },
  })
}

export function useMyReferrals(enabled = true) {
  return useQuery({
    queryKey: partnerKeys.myReferrals,
    queryFn: async (): Promise<PartnerReferral[]> => {
      const result = await jsonRequest<{ referrals: PartnerReferral[] }>(
        '/api/partner-referrals',
        'GET',
      )
      return result.referrals
    },
    enabled,
    staleTime: 15_000,
  })
}

export function useWithdrawReferral() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string): Promise<PartnerReferral> => {
      const result = await jsonRequest<{ referral: PartnerReferral; changed: boolean }>(
        `/api/partner-referrals/${encodeURIComponent(id)}`,
        'DELETE',
      )
      return result.referral
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: partnerKeys.referralAll })
    },
  })
}

export function useAdminPartners(enabled = true) {
  return useQuery({
    queryKey: partnerKeys.admin,
    queryFn: async (): Promise<Partner[]> => {
      const result = await jsonRequest<{ partners: Partner[] }>('/api/partners/admin', 'GET')
      return result.partners
    },
    enabled,
    staleTime: 15_000,
  })
}

export function useCreatePartner() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: PartnerInput): Promise<Partner> => {
      const result = await jsonRequest<{ partner: Partner }>('/api/partners', 'POST', input)
      return result.partner
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: partnerKeys.all })
    },
  })
}

export function useUpdatePartner() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { id: string } & PartnerInput): Promise<Partner> => {
      const { id, ...body } = payload
      const result = await jsonRequest<{ partner: Partner }>(
        `/api/partners/${encodeURIComponent(id)}`,
        'PATCH',
        body,
      )
      return result.partner
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: partnerKeys.all })
    },
  })
}

export function useDeletePartner() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      jsonRequest<{ ok: boolean }>(`/api/partners/${encodeURIComponent(id)}`, 'DELETE'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: partnerKeys.all })
    },
  })
}

export function useAdminReferrals(enabled = true) {
  return useQuery({
    queryKey: partnerKeys.adminReferrals,
    queryFn: async (): Promise<PartnerReferral[]> => {
      const result = await jsonRequest<{ referrals: PartnerReferral[] }>(
        '/api/partner-referrals?scope=all',
        'GET',
      )
      return result.referrals
    },
    enabled,
    staleTime: 15_000,
  })
}

export function useUpdateReferralStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      id: string
      status: AdminReferralStatus
    }): Promise<PartnerReferral> => {
      const result = await jsonRequest<{ referral: PartnerReferral }>(
        `/api/partner-referrals/${encodeURIComponent(payload.id)}`,
        'PATCH',
        { status: payload.status },
      )
      return result.referral
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: partnerKeys.referralAll })
    },
  })
}

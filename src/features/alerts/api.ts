'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  AlertPreferences,
  RateSubscription,
  RateSubscriptionPayload,
} from './types'

/**
 * Client access to the Step 41 alert endpoints. The server owns validation,
 * ownership, consent timestamps, rate limits and mail delivery; these hooks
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

export const alertKeys = {
  subscriptions: ['rate-subscriptions'] as const,
  preferences: ['alert-preferences'] as const,
}

export function useRateSubscriptions(enabled = true) {
  return useQuery({
    queryKey: alertKeys.subscriptions,
    queryFn: async (): Promise<RateSubscription[]> => {
      const result = await jsonRequest<{ subscriptions: RateSubscription[] }>(
        '/api/rate-subscriptions',
        'GET',
      )
      return result.subscriptions
    },
    enabled,
    staleTime: 15_000,
  })
}

export function useSubscribeRateAlerts() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: RateSubscriptionPayload): Promise<RateSubscription> => {
      const result = await jsonRequest<{ subscription: RateSubscription }>(
        '/api/rate-subscriptions',
        'POST',
        payload,
      )
      return result.subscription
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: alertKeys.subscriptions })
    },
  })
}

export function useUnsubscribeRateAlert() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string): Promise<RateSubscription> => {
      const result = await jsonRequest<{ subscription: RateSubscription }>(
        `/api/rate-subscriptions/${encodeURIComponent(id)}`,
        'DELETE',
      )
      return result.subscription
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: alertKeys.subscriptions })
    },
  })
}

export function useAlertPreferences(enabled = true) {
  return useQuery({
    queryKey: alertKeys.preferences,
    queryFn: async (): Promise<AlertPreferences> => {
      const result = await jsonRequest<{ preferences: AlertPreferences }>(
        '/api/alert-preferences',
        'GET',
      )
      return result.preferences
    },
    enabled,
    staleTime: 15_000,
  })
}

export function useUpdateAlertPreferences() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (offerExpiryEmails: boolean): Promise<AlertPreferences> => {
      const result = await jsonRequest<{ preferences: AlertPreferences }>(
        '/api/alert-preferences',
        'PUT',
        { offerExpiryEmails },
      )
      return result.preferences
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(alertKeys.preferences, preferences)
    },
  })
}

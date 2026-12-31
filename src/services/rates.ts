import { useQuery } from '@tanstack/react-query'
import type { AverageRatesResponse } from '@/lib/averageRates'
import type { TrackDefaultRatesResponse } from '@/lib/trackDefaultRates'

/**
 * Client-side access to the Bank of Israel rate data.
 *
 * The browser only sees the normalized rows/rates served by our own routes.
 * Upstream workbooks, parsing and caching stay on the server.
 */

export const AVERAGE_RATES_URL = '/api/rates/average'

export async function fetchAverageRates(signal?: AbortSignal): Promise<AverageRatesResponse> {
  const response = await fetch(AVERAGE_RATES_URL, { signal })
  if (!response.ok) {
    throw new Error(`Average rates request failed: ${response.status}`)
  }
  return (await response.json()) as AverageRatesResponse
}

export function useAverageRates() {
  return useQuery({
    queryKey: ['rates', 'average'],
    queryFn: ({ signal }) => fetchAverageRates(signal),
    retry: false,
    refetchOnWindowFocus: false,
    // The source changes about once a month; an hour of client cache is
    // plenty, while a manual retry after an error still refetches.
    staleTime: 60 * 60 * 1000,
  })
}

export const TRACK_DEFAULT_RATES_URL = '/api/rates/defaults'

export async function fetchTrackDefaultRates(
  signal?: AbortSignal,
): Promise<TrackDefaultRatesResponse> {
  const response = await fetch(TRACK_DEFAULT_RATES_URL, { signal })
  if (!response.ok) {
    throw new Error(`Default rates request failed: ${response.status}`)
  }
  return (await response.json()) as TrackDefaultRatesResponse
}

/**
 * Shared hook for the live track-type default rates. Calculator, compare and
 * the home preview subscribe to the same query key, so one request serves the
 * whole client session.
 */
export function useTrackDefaultRates() {
  return useQuery({
    queryKey: ['rates', 'defaults'],
    queryFn: ({ signal }) => fetchTrackDefaultRates(signal),
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 60 * 60 * 1000,
  })
}

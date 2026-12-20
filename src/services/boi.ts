import type { PrimeRateSnapshot } from '@/lib/primeRate'

/**
 * Client access to the verified prime-rate anchor.
 *
 * The browser reads the normalized snapshot from our own rate route; the
 * upstream Bank of Israel API is fetched and cached on the server.
 */
export const PRIME_RATE_URL = '/api/rates/prime'

export async function fetchPrimeRateSnapshot(
  signal?: AbortSignal,
): Promise<PrimeRateSnapshot> {
  const response = await fetch(PRIME_RATE_URL, { signal })
  if (!response.ok) {
    throw new Error(`Prime rate request failed: ${response.status}`)
  }
  return (await response.json()) as PrimeRateSnapshot
}

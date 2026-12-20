import type { PrimeRateSnapshot } from '@/lib/primeRate'
import { PrimeRateService } from './PrimeRateService'

/**
 * Internal API for GET /api/rates/prime.
 *
 * Thin wrapper over the service, mirroring the average-rates handler so the
 * route contract is testable without booting Next. Upstream failures are
 * represented in the snapshot (`stale` or `unavailable`) inside a 200 response.
 */

export interface PrimeRateServiceLike {
  getSnapshot(): Promise<PrimeRateSnapshot>
}

export interface PrimeRateResult {
  status: number
  body: PrimeRateSnapshot | { error: string }
}

let service: PrimeRateServiceLike | null = null

function getService(): PrimeRateServiceLike {
  if (!service) service = new PrimeRateService()
  return service
}

export function setPrimeRateService(next: PrimeRateServiceLike | null): void {
  service = next
}

export async function handlePrimeRate(): Promise<PrimeRateResult> {
  try {
    const snapshot = await getService().getSnapshot()
    return { status: 200, body: snapshot }
  } catch {
    return { status: 500, body: { error: 'rates unavailable' } }
  }
}

import type { TrackDefaultRatesResponse } from '@/lib/trackDefaultRates'
import { TrackDefaultRatesService } from './TrackDefaultRatesService'

/**
 * Internal API for GET /api/rates/defaults.
 *
 * Thin wrapper over the service so the contract can be tested without booting
 * Next. Upstream BOI failures are reported per table inside a 200 response;
 * only an unexpected service failure is a 500.
 */

export interface TrackDefaultRatesServiceLike {
  getSnapshot(): Promise<TrackDefaultRatesResponse>
}

export interface TrackDefaultRatesResult {
  status: number
  body: TrackDefaultRatesResponse | { error: string }
}

let service: TrackDefaultRatesServiceLike | null = null

function getService(): TrackDefaultRatesServiceLike {
  if (!service) service = new TrackDefaultRatesService()
  return service
}

export function setTrackDefaultRatesService(next: TrackDefaultRatesServiceLike | null): void {
  service = next
}

export async function handleTrackDefaultRates(): Promise<TrackDefaultRatesResult> {
  try {
    const snapshot = await getService().getSnapshot()
    return { status: 200, body: snapshot }
  } catch {
    return { status: 500, body: { error: 'rates unavailable' } }
  }
}

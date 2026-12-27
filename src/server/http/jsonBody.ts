/**
 * Bounded JSON body reading for route handlers.
 *
 * Next's `request.json()` has no size cap, so a public write route could be
 * forced to buffer an arbitrarily large body before any validation runs. This
 * helper refuses a declared or actual body over the cap (413) and malformed
 * JSON (400) without changing the response shape for valid input.
 */

export type JsonBodyFailure = {
  ok: false
  status: 400 | 413
  error: 'invalid' | 'too_large'
}

export type JsonBodyResult = { ok: true; value: unknown } | JsonBodyFailure

/** Form-like public JSON routes (contact, alerts, cancellation, analytics). */
export const FORM_JSON_MAX_BYTES = 16 * 1024

/** Checkout carries a cart plus a delivery address, still small. */
export const CHECKOUT_JSON_MAX_BYTES = 64 * 1024

export async function readJsonBody(
  request: Request,
  maxBytes: number,
): Promise<JsonBodyResult> {
  const declared = Number(request.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, status: 413, error: 'too_large' }
  }
  const stream = request.body
  if (!stream) return { ok: false, status: 400, error: 'invalid' }

  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined)
        return { ok: false, status: 413, error: 'too_large' }
      }
      chunks.push(value)
    }
  } catch {
    return { ok: false, status: 400, error: 'invalid' }
  }

  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  let value: unknown
  try {
    value = JSON.parse(new TextDecoder().decode(bytes)) as unknown
  } catch {
    return { ok: false, status: 400, error: 'invalid' }
  }
  return { ok: true, value }
}

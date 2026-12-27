import { describe, expect, it } from 'vitest'
import {
  CHECKOUT_JSON_MAX_BYTES,
  FORM_JSON_MAX_BYTES,
  readJsonBody,
} from '@/server/http/jsonBody'

function jsonRequest(body: string, headers: Record<string, string> = {}) {
  return new Request('https://shop.test/api/example', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body,
  })
}

describe('readJsonBody', () => {
  it('returns parsed JSON under the cap', async () => {
    const result = await readJsonBody(jsonRequest('{"ok":true,"n":2}'), FORM_JSON_MAX_BYTES)
    expect(result).toEqual({ ok: true, value: { ok: true, n: 2 } })
  })

  it('accepts a body exactly at the cap', async () => {
    const body = JSON.stringify({ a: 'x'.repeat(16) })
    const result = await readJsonBody(jsonRequest(body), body.length)
    expect(result.ok).toBe(true)
  })

  it('rejects a body over the cap while streaming, without a declared length', async () => {
    const body = JSON.stringify({ data: 'x'.repeat(100) })
    const result = await readJsonBody(jsonRequest(body), 50)
    expect(result).toEqual({ ok: false, status: 413, error: 'too_large' })
  })

  it('rejects a declared content-length over the cap before reading', async () => {
    const request = new Request('https://shop.test/api/example', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': '999999' },
      body: '{}',
    })
    const result = await readJsonBody(request, EXAMPLE_CAP)
    expect(result).toEqual({ ok: false, status: 413, error: 'too_large' })
  })

  it('rejects malformed JSON with 400', async () => {
    const result = await readJsonBody(jsonRequest('{not json'), FORM_JSON_MAX_BYTES)
    expect(result).toEqual({ ok: false, status: 400, error: 'invalid' })
  })

  it('rejects a request with no body with 400', async () => {
    const request = new Request('https://shop.test/api/example', { method: 'POST' })
    const result = await readJsonBody(request, FORM_JSON_MAX_BYTES)
    expect(result).toEqual({ ok: false, status: 400, error: 'invalid' })
  })

  it('sizes the form cap at 16 KB and the checkout cap at 64 KB', () => {
    expect(FORM_JSON_MAX_BYTES).toBe(16 * 1024)
    expect(CHECKOUT_JSON_MAX_BYTES).toBe(64 * 1024)
  })
})

const EXAMPLE_CAP = 1024

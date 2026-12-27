import { formatPayPalAmount, type PayPalConfig } from './config'
import type { ShopShippingAddress } from './types'

/**
 * Server-only PayPal Orders v2 client.
 *
 * The browser never sees the client secret, and it never sees an amount it
 * could change: the order is created here from the validated request and the
 * configured price. Capture also happens here, so "paid" is decided by
 * PayPal's response, never by the buyer returning to a thank-you page.
 *
 * All network calls accept an injectable fetch so the request shapes and
 * parsing are unit-tested without touching PayPal.
 */

export type FetchLike = typeof fetch

export class PayPalError extends Error {
  readonly status: number

  constructor(status: number, message = 'paypal_request_failed') {
    super(message)
    this.name = 'PayPalError'
    this.status = status
  }
}

interface TokenCacheEntry {
  token: string
  expiresAt: number
}

const tokenCache = new Map<string, TokenCacheEntry>()

function cacheKey(config: PayPalConfig): string {
  return `${config.baseUrl}:${config.clientId}`
}

async function accessToken(config: PayPalConfig, fetchImpl: FetchLike): Promise<string> {
  const key = cacheKey(config)
  const cached = tokenCache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.token

  const basic = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64')
  const response = await fetchImpl(`${config.baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new PayPalError(response.status)

  const payload = (await response.json()) as { access_token?: unknown; expires_in?: unknown }
  if (typeof payload.access_token !== 'string' || payload.access_token === '') {
    throw new PayPalError(response.status, 'paypal_token_missing')
  }
  const expiresIn = typeof payload.expires_in === 'number' ? payload.expires_in : 300
  tokenCache.set(key, {
    token: payload.access_token,
    // Refresh a minute early so a call never starts with an expired token.
    expiresAt: Date.now() + Math.max(30, expiresIn - 60) * 1000,
  })
  return payload.access_token
}

async function paypalFetch(
  config: PayPalConfig,
  fetchImpl: FetchLike,
  path: string,
  init: RequestInit,
): Promise<Response> {
  const token = await accessToken(config, fetchImpl)
  return fetchImpl(`${config.baseUrl}${path}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(15_000),
  })
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

function numberValue(value: unknown): number | null {
  const text = stringValue(value)
  if (text === null) return null
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : null
}

export interface PayPalBreakdown {
  /** Sum of the lines after sale prices, in ILS. */
  itemTotal: number
  /** Shipping after any free-shipping code, in ILS. */
  shipping: number
  /** The discount taken off the items, in ILS. */
  discount: number
}

export interface PayPalShippingAddress {
  fullName: string
  street: string
  apartment: string
  city: string
  postalCode: string
  countryCode: string
}

export interface CreatePayPalOrderInput {
  config: PayPalConfig
  referenceId: string
  amount: number
  description: string
  returnUrl: string
  cancelUrl: string
  /** The buyer-entered delivery address, fixed for this order. */
  shipping: PayPalShippingAddress
  /** Sent as PayPal's amount.breakdown so its total matches ours. */
  breakdown?: PayPalBreakdown
  fetchImpl?: FetchLike
}

export interface PayPalOrderCreated {
  id: string
  approvalUrl: string
}

/** Creates a CAPTURE order and returns PayPal's approval link. */
export async function createPayPalOrder(input: CreatePayPalOrderInput): Promise<PayPalOrderCreated> {
  const fetchImpl = input.fetchImpl ?? fetch
  const response = await paypalFetch(input.config, fetchImpl, '/v2/checkout/orders', {
    method: 'POST',
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [
        {
          reference_id: input.referenceId,
          description: input.description,
          shipping: {
            name: { full_name: input.shipping.fullName },
            address: {
              address_line_1: input.shipping.street,
              ...(input.shipping.apartment
                ? { address_line_2: input.shipping.apartment }
                : {}),
              admin_area_2: input.shipping.city,
              postal_code: input.shipping.postalCode,
              country_code: input.shipping.countryCode,
            },
          },
          amount: {
            currency_code: 'ILS',
            value: formatPayPalAmount(input.amount),
            ...(input.breakdown
              ? {
                  breakdown: {
                    item_total: {
                      currency_code: 'ILS',
                      value: formatPayPalAmount(input.breakdown.itemTotal),
                    },
                    shipping: {
                      currency_code: 'ILS',
                      value: formatPayPalAmount(input.breakdown.shipping),
                    },
                    discount: {
                      currency_code: 'ILS',
                      value: formatPayPalAmount(input.breakdown.discount),
                    },
                  },
                }
              : {}),
          },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            return_url: input.returnUrl,
            cancel_url: input.cancelUrl,
            user_action: 'PAY_NOW',
            // The order ships to the address validated here, not to whatever
            // PayPal's wallet happens to contain.
            shipping_preference: 'SET_PROVIDED_ADDRESS',
          },
        },
      },
    }),
  })
  if (!response.ok) throw new PayPalError(response.status)

  const payload = record(await response.json())
  const id = stringValue(payload?.id)
  if (!id) throw new PayPalError(response.status, 'paypal_order_id_missing')

  const links = Array.isArray(payload?.links) ? payload.links : []
  let approvalUrl: string | null = null
  for (const link of links) {
    const item = record(link)
    const rel = stringValue(item?.rel)
    const href = stringValue(item?.href)
    // Newer payment_source orders label the redirect "payer-action"; classic
    // orders use "approve". Either is the buyer-facing link.
    if (href && (rel === 'approve' || rel === 'payer-action')) {
      approvalUrl = href
      break
    }
  }
  if (!approvalUrl) throw new PayPalError(response.status, 'paypal_approval_link_missing')

  return { id, approvalUrl }
}

export interface PayPalCaptureResult {
  orderId: string
  /** COMPLETED means the money was captured; anything else is not paid yet. */
  status: string
  captureId: string | null
  amount: number | null
  currency: string | null
  payerEmail: string | null
  shippingAddress: ShopShippingAddress | null
}

function shippingAddressOf(payload: Record<string, unknown> | null): ShopShippingAddress | null {
  const units = Array.isArray(payload?.purchase_units) ? payload.purchase_units : []
  const shipping = record(record(units[0])?.shipping)
  if (!shipping) return null
  const name = record(shipping.name)
  const address = record(shipping.address)
  if (!name && !address) return null
  return {
    name: stringValue(name?.full_name),
    line1: stringValue(address?.address_line_1),
    line2: stringValue(address?.address_line_2),
    city: stringValue(address?.admin_area_2),
    postalCode: stringValue(address?.postal_code),
    countryCode: stringValue(address?.country_code),
  }
}

function parseCapturePayload(payload: unknown, orderId: string): PayPalCaptureResult {
  const root = record(payload)
  const status = stringValue(root?.status) ?? 'UNKNOWN'
  const units = Array.isArray(root?.purchase_units) ? root.purchase_units : []
  const payments = record(record(units[0])?.payments)
  const captures = Array.isArray(payments?.captures) ? payments.captures : []
  const capture = record(captures[0])
  const captureAmount = record(capture?.amount)
  const payer = record(root?.payer)

  return {
    orderId: stringValue(root?.id) ?? orderId,
    status,
    captureId: stringValue(capture?.id),
    amount: numberValue(captureAmount?.value),
    currency: stringValue(captureAmount?.currency_code),
    payerEmail: stringValue(payer?.email_address),
    shippingAddress: shippingAddressOf(root),
  }
}

export interface CapturePayPalOrderInput {
  config: PayPalConfig
  orderId: string
  fetchImpl?: FetchLike
}

/** Fetches the current order; used to reconcile an already-captured order. */
export async function getPayPalOrder(input: CapturePayPalOrderInput): Promise<PayPalCaptureResult> {
  const fetchImpl = input.fetchImpl ?? fetch
  const response = await paypalFetch(
    input.config,
    fetchImpl,
    `/v2/checkout/orders/${encodeURIComponent(input.orderId)}`,
    { method: 'GET' },
  )
  if (!response.ok) throw new PayPalError(response.status)
  return parseCapturePayload(await response.json(), input.orderId)
}

/**
 * Captures an approved order. An order that was already captured is not an
 * error: it is fetched and returned so a retried return or webhook can settle
 * the same order idempotently.
 */
export async function capturePayPalOrder(
  input: CapturePayPalOrderInput,
): Promise<PayPalCaptureResult> {
  const fetchImpl = input.fetchImpl ?? fetch
  const response = await paypalFetch(
    input.config,
    fetchImpl,
    `/v2/checkout/orders/${encodeURIComponent(input.orderId)}/capture`,
    {
      method: 'POST',
      headers: {
        // PayPal treats the same idempotency key as the same capture.
        'PayPal-Request-Id': `capture-${input.orderId}`,
      },
      body: '{}',
    },
  )
  if (response.status === 422) {
    // ORDER_ALREADY_CAPTURED (or a race with another capture): read the truth.
    return getPayPalOrder(input)
  }
  if (!response.ok) throw new PayPalError(response.status)
  return parseCapturePayload(await response.json(), input.orderId)
}

export interface RefundPayPalCaptureInput {
  config: PayPalConfig
  captureId: string
  /** Amount to refund in ILS. Must be positive and no more than the capture. */
  amount: number
  /** Unique PayPal-Request-Id for this attempt, so a retry returns the same refund. */
  requestId: string
  fetchImpl?: FetchLike
}

export interface PayPalRefundResult {
  id: string
  status: string
  amount: number | null
  currency: string | null
}

/**
 * Refunds an explicit amount of the captured payment through PayPal.
 *
 * Partial refunds are supported by sending the amount in the request body.
 * The caller supplies a request id that is unique per attempt, so a double
 * click or a retry after a dropped response asks PayPal for the same refund
 * instead of a second one. PayPal returns the original result for a repeated
 * id.
 */
export async function refundPayPalCapture(
  input: RefundPayPalCaptureInput,
): Promise<PayPalRefundResult> {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error('invalid_paypal_refund_amount')
  }
  if (typeof input.requestId !== 'string' || input.requestId.length === 0) {
    throw new Error('missing_paypal_refund_request_id')
  }
  const fetchImpl = input.fetchImpl ?? fetch
  const response = await paypalFetch(
    input.config,
    fetchImpl,
    `/v2/payments/captures/${encodeURIComponent(input.captureId)}/refund`,
    {
      method: 'POST',
      headers: { 'PayPal-Request-Id': input.requestId },
      body: JSON.stringify({
        amount: {
          value: formatPayPalAmount(input.amount),
          currency_code: 'ILS',
        },
      }),
    },
  )
  if (!response.ok) throw new PayPalError(response.status)

  const payload = record(await response.json())
  const id = stringValue(payload?.id)
  if (!id) throw new PayPalError(response.status, 'paypal_refund_id_missing')
  const amount = record(payload?.amount)
  return {
    id,
    status: stringValue(payload?.status) ?? 'UNKNOWN',
    amount: numberValue(amount?.value),
    currency: stringValue(amount?.currency_code),
  }
}

export interface VerifyPayPalWebhookInput {
  config: PayPalConfig
  headers: Headers
  event: unknown
  fetchImpl?: FetchLike
}

/**
 * Asks PayPal whether a webhook delivery is authentic. The webhook id is
 * configured per app; without it no delivery can be trusted, so the caller
 * must refuse the request rather than process unverified events.
 */
export async function verifyPayPalWebhook(input: VerifyPayPalWebhookInput): Promise<boolean> {
  const { config, headers } = input
  if (!config.webhookId) return false
  const transmissionId = headers.get('paypal-transmission-id')
  const transmissionTime = headers.get('paypal-transmission-time')
  const certUrl = headers.get('paypal-cert-url')
  const authAlgo = headers.get('paypal-auth-algo')
  const transmissionSig = headers.get('paypal-transmission-sig')
  if (!transmissionId || !transmissionTime || !certUrl || !authAlgo || !transmissionSig) {
    return false
  }

  const fetchImpl = input.fetchImpl ?? fetch
  const response = await paypalFetch(
    config,
    fetchImpl,
    '/v1/notifications/verify-webhook-signature',
    {
      method: 'POST',
      body: JSON.stringify({
        auth_algo: authAlgo,
        cert_url: certUrl,
        transmission_id: transmissionId,
        transmission_sig: transmissionSig,
        transmission_time: transmissionTime,
        webhook_id: config.webhookId,
        webhook_event: input.event,
      }),
    },
  )
  if (!response.ok) return false
  const payload = record(await response.json())
  return stringValue(payload?.verification_status) === 'SUCCESS'
}

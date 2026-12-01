/**
 * Registers the shop's PayPal webhook, once, for the selected environment.
 *
 * This is a deliberate write to the PayPal app, so it only runs when the URL is
 * passed explicitly. It reuses the doctor's credential and base-URL rules,
 * prints the new webhook id, and does not modify `.env`: add that id to the
 * deployment as PAYPAL_WEBHOOK_ID.
 *
 * Usage:
 *   npm run paypal:webhook -- --url=https://shop.example/api/shop/paypal/webhook
 *   PAYPAL_WEBHOOK_URL=https://... npm run paypal:webhook
 *
 * The only event the route settles is PAYMENT.CAPTURE.COMPLETED; other events
 * are acknowledged but not acted on, so none are subscribed here.
 */
import { pathToFileURL } from 'node:url'
import { paypalBaseUrl, paypalCredentials } from './paypal-doctor.mjs'

export const WEBHOOK_EVENT_TYPES = [{ name: 'PAYMENT.CAPTURE.COMPLETED' }]

function argumentUrl(argv, env) {
  const fromArg = argv.find((arg) => arg.startsWith('--url='))?.slice('--url='.length)
  return (fromArg ?? env.PAYPAL_WEBHOOK_URL ?? '').trim()
}

async function accessToken({ baseUrl, clientId, clientSecret }) {
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
  const response = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) return null
  const payload = await response.json()
  return typeof payload.access_token === 'string' ? payload.access_token : null
}

async function listWebhooks(baseUrl, token) {
  const response = await fetch(`${baseUrl}/v1/notifications/webhooks`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`list failed (${response.status})`)
  const payload = await response.json()
  return Array.isArray(payload.webhooks) ? payload.webhooks : []
}

async function createWebhook(baseUrl, token, url) {
  const response = await fetch(`${baseUrl}/v1/notifications/webhooks`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ url, event_types: WEBHOOK_EVENT_TYPES }),
    signal: AbortSignal.timeout(15_000),
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok || typeof payload?.id !== 'string') {
    throw new Error(`create failed (${response.status})`)
  }
  return payload.id
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  const url = argumentUrl(argv, env)
  if (!url) {
    console.error(
      '[paypal-webhook] pass --url=https://<site>/api/shop/paypal/webhook (or set PAYPAL_WEBHOOK_URL).',
    )
    return 1
  }
  if (!/^https:\/\//i.test(url)) {
    console.error('[paypal-webhook] PayPal requires an HTTPS URL.')
    return 1
  }

  const credentials = paypalCredentials(env)
  const baseUrl = paypalBaseUrl(credentials.mode)
  if (!credentials.clientId || !credentials.clientSecret) {
    console.error('[paypal-webhook] PayPal credentials are not configured.')
    return 1
  }

  const token = await accessToken({ baseUrl, ...credentials })
  if (!token) {
    console.error('[paypal-webhook] PayPal rejected the credentials for this environment.')
    return 1
  }

  let existing
  try {
    existing = await listWebhooks(baseUrl, token)
  } catch (error) {
    console.error(`[paypal-webhook] could not list the app's webhooks: ${error.message}`)
    return 1
  }
  const match = existing.find((webhook) => webhook.url === url)
  if (match) {
    console.log(`[paypal-webhook] already registered: ${match.id}`)
    console.log('[paypal-webhook] set PAYPAL_WEBHOOK_ID to that id if it is not already set.')
    return 0
  }

  try {
    const id = await createWebhook(baseUrl, token, url)
    console.log(`[paypal-webhook] registered ${url}`)
    console.log(`[paypal-webhook] webhook id: ${id}`)
    console.log('[paypal-webhook] add PAYPAL_WEBHOOK_ID=<id> to the deployment and redeploy.')
    return 0
  } catch (error) {
    console.error(`[paypal-webhook] ${error.message}`)
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main()
}

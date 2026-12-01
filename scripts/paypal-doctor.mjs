/**
 * PayPal doctor: answers "why is checkout not working?" without printing a
 * secret.
 *
 * It checks, in order:
 *  1. the credential pair, including the `paypal demo` aliases
 *     PAYPAL_MODE / PAYPAL_SECRET_KEY;
 *  2. the selected environment (sandbox unless the mode is exactly "live");
 *  3. whether PayPal accepts the credentials (OAuth token);
 *  4. the configured webhook id and the webhooks actually registered on the
 *     app, so a missing or stale id is visible before a payment is lost.
 *
 * It only reads. Registering or changing a webhook is a separate, explicit
 * action in the PayPal dashboard.
 *
 * Usage:
 *   npm run paypal:doctor
 *   node --env-file=.env scripts/paypal-doctor.mjs
 */
import { pathToFileURL } from 'node:url'

export const SANDBOX_BASE_URL = 'https://api-m.sandbox.paypal.com'
export const LIVE_BASE_URL = 'https://api-m.paypal.com'

/** Pure: the API base URL for a mode, with anything but "live" staying sandbox. */
export function paypalBaseUrl(mode) {
  return String(mode ?? '').trim().toLowerCase() === 'live'
    ? LIVE_BASE_URL
    : SANDBOX_BASE_URL
}

/** Pure: which credential names are present. Never returns the values. */
export function paypalCredentials(env) {
  return {
    clientId: env.PAYPAL_CLIENT_ID?.trim() || '',
    clientSecret:
      env.PAYPAL_CLIENT_SECRET?.trim() || env.PAYPAL_SECRET_KEY?.trim() || '',
    mode: (env.PAYPAL_ENV ?? env.PAYPAL_MODE ?? 'sandbox').trim().toLowerCase(),
    webhookId: env.PAYPAL_WEBHOOK_ID?.trim() || '',
  }
}

/** Pure: the webhook result, kept separate so it is easy to read and test. */
export function webhookVerdict({ configuredId, registeredIds, origin }) {
  const expectedUrl = origin ? `${origin.replace(/\/+$/, '')}/api/shop/paypal/webhook` : null
  if (!configuredId) {
    return {
      level: 'warn',
      text: `PAYPAL_WEBHOOK_ID is not set. Register ${expectedUrl ?? '<origin>/api/shop/paypal/webhook'} on this PayPal app and set the id. Until then the return/capture path still works, but a missed return relies on reconciliation.`,
    }
  }
  if (registeredIds === null) {
    return {
      level: 'warn',
      text: `PAYPAL_WEBHOOK_ID is set, but the app's webhooks could not be listed.`,
    }
  }
  if (!registeredIds.includes(configuredId)) {
    return {
      level: 'error',
      text: `PAYPAL_WEBHOOK_ID is not one of this app's registered webhooks. Re-copy it from the dashboard.`,
    }
  }
  return { level: 'ok', text: 'the configured webhook id is registered on this app' }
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
  if (!response.ok) return null
  const payload = await response.json()
  return Array.isArray(payload.webhooks) ? payload.webhooks : []
}

export async function main(env = process.env) {
  const credentials = paypalCredentials(env)
  const baseUrl = paypalBaseUrl(credentials.mode)
  const origin =
    env.SHOP_PUBLIC_ORIGIN?.trim() ||
    env.SITE_URL?.trim() ||
    env.RENDER_EXTERNAL_URL?.trim() ||
    null

  console.log(
    `[paypal-doctor] mode: ${credentials.mode === 'live' ? 'LIVE' : 'sandbox'} (${baseUrl})`,
  )
  console.log(
    `[paypal-doctor] PAYPAL_CLIENT_ID: ${credentials.clientId ? 'set' : 'ABSENT'}`,
  )
  console.log(
    `[paypal-doctor] secret: ${
      env.PAYPAL_CLIENT_SECRET?.trim()
        ? 'PAYPAL_CLIENT_SECRET set'
        : env.PAYPAL_SECRET_KEY?.trim()
          ? 'PAYPAL_SECRET_KEY set (demo alias)'
          : 'ABSENT'
    }`,
  )

  if (!credentials.clientId || !credentials.clientSecret) {
    console.error(
      '[paypal-doctor] checkout is DISABLED: set PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET (or PAYPAL_SECRET_KEY).',
    )
    return 1
  }

  let token
  try {
    token = await accessToken({ baseUrl, ...credentials })
  } catch (error) {
    console.error(`[paypal-doctor] token request failed: ${error?.name ?? 'unknown'}`)
    return 1
  }
  if (!token) {
    console.error(
      '[paypal-doctor] PayPal rejected the credentials for this environment. Check the app, the mode, and whether the pair belongs to sandbox or live.',
    )
    return 1
  }
  console.log('[paypal-doctor] credentials: ACCEPTED')

  let registered = null
  try {
    registered = await listWebhooks(baseUrl, token)
  } catch {
    registered = null
  }
  if (registered === null) {
    console.log('[paypal-doctor] webhooks: could not be listed')
  } else {
    console.log(`[paypal-doctor] webhooks on this app: ${registered.length}`)
    for (const webhook of registered) {
      const events = Array.isArray(webhook.event_types)
        ? webhook.event_types.map((type) => type.name).join(', ')
        : 'no event types'
      console.log(`[paypal-doctor]   ${webhook.id}  ${webhook.url}  [${events}]`)
    }
  }

  const verdict = webhookVerdict({
    configuredId: credentials.webhookId,
    registeredIds: registered ? registered.map((webhook) => webhook.id) : null,
    origin,
  })
  console.log(`[paypal-doctor] webhook: ${verdict.level.toUpperCase()}: ${verdict.text}`)
  return verdict.level === 'error' ? 1 : 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main()
}

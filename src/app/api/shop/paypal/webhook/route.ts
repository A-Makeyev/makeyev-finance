import { NextResponse } from 'next/server'
import { getPayPalConfig } from '@/server/shop/config'
import { verifyPayPalWebhook } from '@/server/shop/paypal'
import { settleOrderCapture } from '@/server/shop/settle'

/**
 * PayPal webhook for completed captures.
 *
 * Every delivery is verified with PayPal before it is trusted. The capture
 * amount is compared with the stored order inside `settleOrderCapture`, so a
 * verified event for the wrong amount cannot mark an order paid. A non-2xx
 * response asks PayPal to retry; verified events we do not handle get a 200.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function payloadRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
}

function orderIdOf(event: unknown): string | null {
  const root = payloadRecord(event)
  const resource = payloadRecord(root?.resource)
  const supplementary = payloadRecord(resource?.supplementary_data)
  const related = payloadRecord(supplementary?.related_ids)
  const orderId = related?.order_id
  return typeof orderId === 'string' && orderId !== '' ? orderId : null
}

export async function POST(request: Request) {
  const config = getPayPalConfig()
  if (!config?.webhookId) {
    console.error('[shop] PayPal webhook received but PAYPAL_WEBHOOK_ID is not configured')
    return NextResponse.json({ ok: false }, { status: 503 })
  }

  let event: unknown
  try {
    event = await request.json()
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  let verified = false
  try {
    verified = await verifyPayPalWebhook({ config, headers: request.headers, event })
  } catch (error) {
    console.error(
      `[shop] webhook verification failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return NextResponse.json({ ok: false }, { status: 500 })
  }
  if (!verified) return NextResponse.json({ ok: false }, { status: 400 })

  const root = payloadRecord(event)
  if (root?.event_type !== 'PAYMENT.CAPTURE.COMPLETED') {
    return NextResponse.json({ ok: true })
  }

  const orderId = orderIdOf(event)
  if (!orderId) return NextResponse.json({ ok: true })

  try {
    const result = await settleOrderCapture({ config, orderId })
    if (!result.ok && result.reason !== 'not_found') {
      // Keep the delivery retryable when the capture could not be reconciled.
      console.error(`[shop] webhook did not settle order: ${result.reason}`)
      return NextResponse.json({ ok: false }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error(
      `[shop] webhook capture failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}

import { describe, expect, it } from 'vitest'
import { decideEmailPrefill } from '@/features/shop/checkoutEmail'

describe('decideEmailPrefill', () => {
  it('offers the account email when the draft is empty', () => {
    expect(decideEmailPrefill('buyer@example.com', '', null)).toEqual({
      prefill: 'buyer@example.com',
      offered: 'buyer@example.com',
    })
  })

  it('does not put the account email back after the buyer clears it', () => {
    const offered = decideEmailPrefill('buyer@example.com', '', null).offered
    expect(decideEmailPrefill('buyer@example.com', '', offered)).toEqual({
      prefill: null,
      offered: 'buyer@example.com',
    })
  })

  it('keeps a manual draft and never injects the account email afterwards', () => {
    const manual = decideEmailPrefill('buyer@example.com', 'other@example.com', null)
    expect(manual).toEqual({ prefill: null, offered: 'buyer@example.com' })
    expect(decideEmailPrefill('buyer@example.com', '', manual.offered)).toEqual({
      prefill: null,
      offered: 'buyer@example.com',
    })
  })

  it('does nothing when there is no account email', () => {
    expect(decideEmailPrefill(null, '', null)).toEqual({ prefill: null, offered: null })
  })
})

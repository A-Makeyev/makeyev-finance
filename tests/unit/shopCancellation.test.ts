import { describe, expect, it } from 'vitest'
import {
  isCancellationHoneypot,
  MAX_CANCELLATION_NAME,
  MAX_CANCELLATION_REASON,
  MAX_CANCELLATION_REFERENCE,
  parseShopCancellationRequest,
} from '@/features/shop/cancellation'

const VALID = {
  name: 'Dana Levi',
  idNumber: '012345678',
  referenceId: '123e4567-e89b-12d3-a456-426614174000',
  reason: 'Wrong size',
  locale: 'he',
}

describe('parseShopCancellationRequest', () => {
  it('accepts a complete notice and trims values', () => {
    expect(
      parseShopCancellationRequest({
        ...VALID,
        name: '  Dana Levi  ',
        referenceId: ` ${VALID.referenceId} `,
        reason: '  Too small  ',
      }),
    ).toEqual({
      ...VALID,
      name: 'Dana Levi',
      reason: 'Too small',
    })
  })

  it('fills defaults for an omitted reason and locale', () => {
    const { reason: _reason, locale: _locale, ...rest } = VALID
    expect(parseShopCancellationRequest(rest)).toEqual({
      ...rest,
      reason: '',
      locale: 'he',
    })
  })

  it('strips spaces and hyphens from the ID number and keeps leading zeros', () => {
    expect(
      parseShopCancellationRequest({ ...VALID, idNumber: ' 012-345 678 ' })?.idNumber,
    ).toBe('012345678')
  })

  it('accepts the minimum and maximum lengths and ID digit counts', () => {
    expect(
      parseShopCancellationRequest({
        ...VALID,
        name: 'אב',
        idNumber: '12345',
        referenceId: '12345678',
        reason: '',
      }),
    ).not.toBeNull()
    expect(
      parseShopCancellationRequest({
        ...VALID,
        name: 'x'.repeat(MAX_CANCELLATION_NAME),
        idNumber: '123456789',
        referenceId: 'r'.repeat(MAX_CANCELLATION_REFERENCE),
        reason: 'x'.repeat(MAX_CANCELLATION_REASON),
      }),
    ).not.toBeNull()
  })

  it('refuses names, IDs, references and reasons that are too short or too long', () => {
    expect(parseShopCancellationRequest({ ...VALID, name: 'A' })).toBeNull()
    expect(
      parseShopCancellationRequest({ ...VALID, name: 'x'.repeat(MAX_CANCELLATION_NAME + 1) }),
    ).toBeNull()
    expect(parseShopCancellationRequest({ ...VALID, idNumber: '1234' })).toBeNull()
    expect(parseShopCancellationRequest({ ...VALID, idNumber: '1234567890' })).toBeNull()
    expect(parseShopCancellationRequest({ ...VALID, idNumber: '12345abc' })).toBeNull()
    expect(parseShopCancellationRequest({ ...VALID, referenceId: '1234567' })).toBeNull()
    expect(
      parseShopCancellationRequest({
        ...VALID,
        referenceId: 'r'.repeat(MAX_CANCELLATION_REFERENCE + 1),
      }),
    ).toBeNull()
    expect(parseShopCancellationRequest({ ...VALID, referenceId: 'ref 12345' })).toBeNull()
    expect(
      parseShopCancellationRequest({
        ...VALID,
        reason: 'x'.repeat(MAX_CANCELLATION_REASON + 1),
      }),
    ).toBeNull()
  })

  it('refuses control characters, markup, wrong types, unknown keys and invalid locales', () => {
    expect(parseShopCancellationRequest({ ...VALID, name: 'Dana <script>' })).toBeNull()
    expect(parseShopCancellationRequest({ ...VALID, name: 'Dana\nLevi' })).toBeNull()
    expect(parseShopCancellationRequest({ ...VALID, reason: 'bad\u0000' })).toBeNull()
    expect(parseShopCancellationRequest({ ...VALID, name: 42 })).toBeNull()
    expect(parseShopCancellationRequest({ ...VALID, locale: 'fr' })).toBeNull()
    expect(parseShopCancellationRequest({ ...VALID, extra: 'x' })).toBeNull()
    expect(parseShopCancellationRequest(null)).toBeNull()
    expect(parseShopCancellationRequest('string')).toBeNull()
  })

  it('accepts new lines in the reason and refuses angle brackets there too', () => {
    expect(
      parseShopCancellationRequest({ ...VALID, reason: 'line one\nline two' })?.reason,
    ).toBe('line one\nline two')
    expect(parseShopCancellationRequest({ ...VALID, reason: 'a < b' })).toBeNull()
  })

  it('keeps the honeypot separate from the notice check', () => {
    const parsed = parseShopCancellationRequest({ ...VALID, website: '' })
    expect(parsed).not.toBeNull()
    expect(isCancellationHoneypot(parsed!)).toBe(false)

    const bot = parseShopCancellationRequest({ ...VALID, website: 'http://spam.example' })
    expect(bot).not.toBeNull()
    expect(isCancellationHoneypot(bot!)).toBe(true)
  })
})

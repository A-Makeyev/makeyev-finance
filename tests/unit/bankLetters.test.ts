import { describe, expect, it } from 'vitest'
import {
  MISSING_FIELD_TOKENS,
  buildBankLetterSnapshot,
  canonicalJson,
  computeMissingLetterFields,
  sha256Hex,
  snapshotHashOf,
  type BankLetterSnapshot,
} from '@/server/crm/lettersSchema'
import {
  buildDefaultLetterContent,
  escapeLetterHtml,
  missingFieldLabel,
  renderBankLetterHtml,
  renderBankPackageHtml,
} from '@/server/crm/letterHtml'
import type { SavedMix } from '@/server/mixes/repo'
import type { SavedMixScenario } from '@/stores/calculatorStore'

const NOW = new Date('2026-12-23T10:00:00.000Z')

function scenario(overrides: Partial<SavedMixScenario> = {}): SavedMixScenario {
  return {
    startingAmountText: '1,500,000',
    propertyValueText: '2,000,000',
    capitalText: '500,000',
    incomeText: '25,000',
    purpose: 'first',
    realtorPercentText: '2',
    lawyerPercentText: '0.5',
    appraiserFeeText: '0',
    renovationAmountText: '0',
    otherExpenses: [],
    ptiThresholdPercent: 33,
    approvalDateText: '2026-12-20',
    ...overrides,
  }
}

function mix(overrides: Partial<SavedMix> = {}): Pick<SavedMix, 'id' | 'label' | 'tracks' | 'scenario'> {
  return {
    id: 'mix-1',
    label: 'First home',
    tracks: [
      {
        type: 'fixed',
        amountText: '1,000,000',
        yearsText: '20',
        rateText: '4',
        method: 'spitzer',
      },
      {
        type: 'prime',
        amountText: '500,000',
        yearsText: '20',
        rateText: '5.5',
        method: 'spitzer',
      },
    ],
    scenario: scenario(),
    ...overrides,
  }
}

describe('bank letter snapshot', () => {
  it('captures the known client and deal values with checklist counts', () => {
    const snapshot = buildBankLetterSnapshot({
      capturedAt: NOW,
      clientName: '  Dana Cohen  ',
      mix: mix(),
      checklist: [
        { status: 'requested', required: true },
        { status: 'received', required: false },
        { status: 'needs_correction', required: true },
        { status: 'verified', required: true },
        { status: 'cancelled', required: true },
      ],
    })

    expect(snapshot.clientName).toBe('Dana Cohen')
    expect(snapshot.mixLabel).toBe('First home')
    expect(snapshot.propertyValue).toBe(2_000_000)
    expect(snapshot.equity).toBe(500_000)
    expect(snapshot.income).toBe(25_000)
    expect(snapshot.requestedLoan).toBe(1_500_000)
    expect(snapshot.monthlyPayment).toBeGreaterThan(0)
    expect(snapshot.purpose).toBe('first')
    expect(snapshot.approvalDate).toBe('2026-12-20')
    expect(snapshot.rateValidity).toEqual({
      status: 'valid',
      daysRemaining: 21,
      validUntil: '2027-01-13',
    })
    expect(snapshot.tracks).toHaveLength(2)
    expect(snapshot.tracks[0]).toEqual({
      type: 'fixed',
      amount: 1_000_000,
      annualRatePercent: 4,
      years: 20,
    })
    expect(snapshot.checklist).toEqual({
      requested: 1,
      received: 1,
      needsCorrection: 1,
      verified: 1,
      cancelled: 1,
      requiredMissing: 2,
    })
    expect(computeMissingLetterFields(snapshot)).toEqual(['requiredDocuments'])
  })

  it('keeps absent values null instead of zero', () => {
    const snapshot = buildBankLetterSnapshot({
      capturedAt: NOW,
      clientName: null,
      mix: mix({
        scenario: scenario({
          propertyValueText: '',
          capitalText: '',
          incomeText: '',
          approvalDateText: '',
        }),
      }),
      checklist: [],
    })

    expect(snapshot.propertyValue).toBeNull()
    expect(snapshot.equity).toBeNull()
    expect(snapshot.income).toBeNull()
    expect(snapshot.purpose).toBe('first')
    expect(snapshot.approvalDate).toBeNull()
    expect(snapshot.rateValidity).toBeNull()
    expect(snapshot.requestedLoan).toBe(1_500_000)
    expect(snapshot.monthlyPayment).toBeGreaterThan(0)
    expect(computeMissingLetterFields(snapshot)).toEqual([
      'clientName',
      'propertyValue',
      'equity',
      'income',
      'approvalDate',
    ])
  })

  it('flags every field when the case has no mix and no client name', () => {
    const snapshot = buildBankLetterSnapshot({
      capturedAt: NOW,
      clientName: '   ',
      mix: null,
      checklist: [],
    })

    expect(snapshot.clientName).toBeNull()
    expect(snapshot.mixLabel).toBeNull()
    expect(snapshot.requestedLoan).toBeNull()
    expect(snapshot.monthlyPayment).toBeNull()
    expect(snapshot.tracks).toEqual([])
    expect(computeMissingLetterFields(snapshot)).toEqual([
      'clientName',
      'mixLabel',
      'propertyValue',
      'equity',
      'income',
      'requestedLoan',
      'monthlyPayment',
      'purpose',
      'tracks',
      'approvalDate',
    ])
  })

  it('ignores an invalid approval date', () => {
    const snapshot = buildBankLetterSnapshot({
      capturedAt: NOW,
      clientName: 'Dana',
      mix: mix({ scenario: scenario({ approvalDateText: '2026-02-30' }) }),
      checklist: [],
    })
    expect(snapshot.approvalDate).toBeNull()
    expect(snapshot.rateValidity).toBeNull()
    expect(computeMissingLetterFields(snapshot)).toContain('approvalDate')
  })
})

describe('bank letter template and render', () => {
  const snapshot = buildBankLetterSnapshot({
    capturedAt: NOW,
    clientName: 'Dana Cohen',
    mix: mix(),
    checklist: [{ status: 'verified', required: true }],
  })

  it('builds editable default text in both locales and shows markers for gaps', () => {
    const en = buildDefaultLetterContent(snapshot, 'en')
    expect(en.subject).toBe('Mortgage application cover letter ~ First home')
    expect(en.body).toContain('Dana Cohen')
    expect(en.body).toContain('2,000,000')
    expect(en.body).toContain('1,500,000')
    expect(en.body).toContain('Track 1 (Fixed non-indexed)')
    expect(en.body).not.toContain('[missing]')

    const he = buildDefaultLetterContent(snapshot, 'he')
    expect(he.subject).toBe('מכתב מלווה לבקשת משכנתא ~ First home')
    expect(he.body).toContain('Dana Cohen')
    expect(he.body).toContain('מסלול 1 (קבועה לא צמודה)')
  })

  it('writes the missing marker instead of a guessed value', () => {
    const empty = buildBankLetterSnapshot({
      capturedAt: NOW,
      clientName: null,
      mix: mix({ scenario: scenario({ propertyValueText: '', incomeText: '' }) }),
      checklist: [],
    })
    const en = buildDefaultLetterContent(empty, 'en')
    expect(en.body).toContain('[missing]')
    expect(en.body).toContain('Property value: [missing]')

    const he = buildDefaultLetterContent(empty, 'he')
    expect(he.body).toContain('[חסר]')
    expect(he.body).toContain('שווי הנכס: [חסר]')
  })

  it('renders the same inputs to byte-identical HTML and hashes', () => {
    const content = buildDefaultLetterContent(snapshot, 'en')
    const input = {
      recipient: 'Bank Leumi',
      subject: content.subject,
      body: content.body,
      locale: 'en' as const,
      snapshot,
      templateVersion: 'v1',
      approvedAt: '2026-12-23T11:00:00.000Z',
    }
    const first = renderBankLetterHtml(input)
    const second = renderBankLetterHtml(input)
    expect(second).toBe(first)
    expect(first).toContain('dir="ltr"')
    expect(first).toContain('Bank Leumi')
    expect(first).toContain('Template v1')

    expect(snapshotHashOf(snapshot)).toBe(snapshotHashOf(JSON.parse(JSON.stringify(snapshot))))
    expect(sha256Hex(canonicalJson({ b: 1, a: 2 }))).toBe(sha256Hex(canonicalJson({ a: 2, b: 1 })))
    expect(snapshotHashOf(snapshot)).not.toBe(
      snapshotHashOf({ ...snapshot, income: snapshot.income! + 1 }),
    )

    const changed = renderBankLetterHtml({ ...input, body: `${content.body}\n\nExtra line.` })
    expect(sha256Hex(changed)).not.toBe(sha256Hex(first))
  })

  it('escapes untrusted text and uses RTL for Hebrew', () => {
    const content = buildDefaultLetterContent(snapshot, 'he')
    const html = renderBankLetterHtml({
      recipient: '<b>Bank</b>',
      subject: '<script>alert(1)</script>',
      body: `${content.body}\n<img src=x onerror=alert(1)>`,
      locale: 'he',
      snapshot,
      templateVersion: 'v1',
      approvedAt: null,
    })
    expect(html).toContain('dir="rtl"')
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;script&gt;')
    expect(escapeLetterHtml(`"'&<>`)).toBe('&quot;&#39;&amp;&lt;&gt;')
  })

  it('renders a package with summary, checklist, links and evidence wording', () => {
    const content = buildDefaultLetterContent(snapshot, 'en')
    const html = renderBankPackageHtml({
      recipient: 'Bank Leumi',
      subject: content.subject,
      body: content.body,
      locale: 'en',
      snapshot,
      templateVersion: 'v1',
      approvedAt: '2026-12-23T11:00:00.000Z',
      snapshotHash: snapshotHashOf(snapshot),
      contentHash: sha256Hex('letter'),
      officialLink: { id: 'lib-1', title: 'Leumi mortgage portal', url: 'https://mortgage.leumi.co.il/' },
    })
    expect(html).toContain('Bank submission package')
    expect(html).toContain('Deal summary')
    expect(html).toContain('Document checklist summary')
    expect(html).toContain('Dana Cohen')
    expect(html).toContain('https://mortgage.leumi.co.il/')
    expect(html).toContain('does not submit to the bank')
    expect(html).toContain('advisor-reported only')
    expect(html).toContain('Approved Dec 23, 2026')
    expect(html).not.toContain('\u2014')

    const missingHtml = renderBankPackageHtml({
      recipient: '',
      subject: 'Subject',
      body: 'Body',
      locale: 'en',
      snapshot: { ...snapshot, propertyValue: null } as BankLetterSnapshot,
      templateVersion: 'v1',
      approvedAt: null,
      snapshotHash: null,
      contentHash: null,
      officialLink: null,
    })
    expect(missingHtml).toContain('[missing]')
  })

  it('has a translated label for every missing field token in both locales', () => {
    for (const locale of ['he', 'en'] as const) {
      for (const token of MISSING_FIELD_TOKENS) {
        const label = missingFieldLabel(locale, token)
        expect(label).not.toBe(`missing.labels.${token}`)
        expect(label.length).toBeGreaterThan(0)
      }
    }
    expect(missingFieldLabel('en', 'propertyValue')).toBe('Property value')
    expect(missingFieldLabel('he', 'propertyValue')).toBe('שווי הנכס')
  })
})

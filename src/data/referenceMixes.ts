import type { TrackType } from '@/lib/amortization'
import { formatGroupedNumber } from '@/lib/format'
import type { SavedTrackInput } from '@/stores/calculatorStore'

/**
 * Mix tables published by Mashkanta Guru on 29/11/2026 (captured in the
 * `examples/` screenshots). Each table lists its tracks' amount, term, annual
 * rate, repayment method and first-month payment; the totals row is the sum of
 * the tracks.
 *
 * These are published EXAMPLE mixes, not recommendations by this site. They
 * exist because they cover track combinations the bank pre-approval quotes in
 * `sampleQuotes.ts` do not: CPI-linked fixed and variable tracks, a 2.5-year
 * reset, a 30-year term, and mixes with four or five tracks.
 *
 * What is verified: the first-month payment. The tables' "highest payment" and
 * lifetime-total rows price an assumed future rate path that the app does not
 * project without explicit reset-step input, so they are not reproduced here.
 * The printed first payment is priced at today's index, and the engine applies
 * no indexation in month 1, so it matches an indexed track's first payment too;
 * `tests/unit/referenceMixes.test.ts` asserts both statements.
 *
 * The 798,300 table (captured 00_49_39) is loaded as its three loans,
 * 738,300 in total: the 60,000 line is a Ministry of Housing grant that pays no
 * monthly amount and is not repaid, and the engine has no grant concept. Its
 * printed first payment (3,983.81) is the sum of the three loan tracks, and the
 * printed 5+5 track payment (893.15) sits 1.95 above what 203,490 at its
 * printed 3.3% over 360 months prices to (891.20); the entry keeps the printed
 * figure and widens only its own tolerance, documented at the entry.
 *
 * The source's margin column (מ-0.15 and similar) is not used: it does not
 * reconcile with the printed annual rate in every row, and the app stores the
 * annual rate only.
 */
export interface ReferenceMixTrack extends SavedTrackInput {
  /** The first-month payment this track pays in the published table. */
  payment: number
  /** Optional per-track slack where a published row disagrees with its rate. */
  paymentTolerance?: number
}

export interface ReferenceMix {
  id: string
  /** Capture date of the source table (DD/MM/YYYY). */
  date: string
  /** Source image under `examples/`. */
  image: string
  /** Total loan the loaded tracks add up to, in shekels. */
  loan: number
  /** The published combined first-month payment. */
  firstPayment: number
  /** Optional per-mix slack where a published total carries a row's drift. */
  firstPaymentTolerance?: number
  tracks: ReferenceMixTrack[]
}

function track(
  type: TrackType,
  amount: number,
  months: number,
  rate: number,
  payment: number,
  resetMonths = 0,
): ReferenceMixTrack {
  return {
    type,
    amountText: formatGroupedNumber(amount),
    yearsText: String(months / 12),
    rateText: rate.toFixed(2),
    resetMonths,
    graceMonths: 0,
    graceMode: 'interestOnly',
    marginText: '',
    method: 'spitzer',
    payment,
  }
}

export const REFERENCE_MIXES: ReferenceMix[] = [
  {
    id: 'mix-915k',
    date: '29/11/2026',
    image:
      '2026-11-29 00_49_18-תמהיל משכנתא מומלץ 1.5 מיליון ש_ח - בדקו החזר חודשי! - משכנתא גורו.jpg',
    loan: 915_000,
    firstPayment: 6_547.56,
    tracks: [
      track('fixed', 305_000, 144, 4.37, 2_725.5),
      // משתנה לא צמודה כל שנה על בסיס מק"מ
      track('variable', 65_000, 252, 4.47, 398.12, 12),
      // משתנה לא צמודה כל 2.5 שנים על בסיס אג"ח ממשלתי
      track('variable', 300_000, 240, 4.68, 1_927.23, 30),
      track('prime', 150_000, 228, 5.0, 1_020.42),
      // משתנה צמודה כל שנה על בסיס אג"ח ממשלתי
      track('variableIndexed', 95_000, 360, 4.41, 476.29, 12),
    ],
  },
  {
    id: 'mix-850k',
    date: '29/11/2026',
    image:
      '2026-11-29 00_49_27-תמהיל משכנתא מומלץ 1.5 מיליון ש_ח - בדקו החזר חודשי! - משכנתא גורו.jpg',
    loan: 850_000,
    firstPayment: 3_588.85,
    tracks: [
      track('fixedIndexed', 146_090, 360, 2.8, 600.28),
      // משתנה כל שנתיים על בסיס אג"ח ממשלתי
      track('variable', 350_000, 360, 2.18, 1_325.4, 24),
      track('fixed', 200_000, 360, 4.7, 1_037.28),
      // "זכאות מסובסדת": the Ministry of Housing eligibility loan. It is a
      // fixed-rate CPI-linked loan by law, priced 0.5% under the Bank of Israel
      // average for CPI-linked mortgages and capped at 3% (Bank Hapoalim and
      // Discount Bank product terms; current 25+ year eligibility rates are
      // 2.69-2.73%, matching the printed 2.72%). Hence fixedIndexed, not fixed.
      track('fixedIndexed', 153_910, 360, 2.72, 625.89),
    ],
  },
  {
    id: 'mix-1050k',
    date: '29/11/2026',
    image:
      '2026-11-29 00_49_34-תמהיל משכנתא מומלץ 1.5 מיליון ש_ח - בדקו החזר חודשי! - משכנתא גורו.jpg',
    loan: 1_050_000,
    firstPayment: 6_007.98,
    tracks: [
      track('fixed', 367_500, 192, 4.5, 2_688.55),
      track('prime', 367_500, 360, 4.6, 1_883.97),
      // משתנה צמודה כל 5 שנים על בסיס אג"ח ממשלתי
      track('variableIndexed5y', 262_500, 360, 3.43, 1_168.51, 60),
      track('variableIndexed5y', 52_500, 360, 4.53, 266.95, 60),
    ],
  },
  {
    id: 'mix-2700k',
    date: '29/11/2026',
    image:
      '2026-11-29 00_49_46-תמהיל משכנתא מומלץ 1.5 מיליון ש_ח - בדקו החזר חודשי! - משכנתא גורו.jpg',
    loan: 2_700_000,
    firstPayment: 12_268.22,
    tracks: [
      // משתנה צמודה כל שנתיים על בסיס אג"ח ממשלתי
      track('variableIndexed', 1_100_000, 360, 3.63, 5_019.67, 24),
      track('prime', 500_000, 360, 5.05, 2_699.41),
      track('fixedIndexed', 1_100_000, 360, 2.85, 4_549.14),
    ],
  },
  {
    id: 'mix-600k',
    date: '29/11/2026',
    image:
      '2026-11-29 00_49_59-תמהיל משכנתא מומלץ 1.5 מיליון ש_ח - בדקו החזר חודשי! - משכנתא גורו.jpg',
    loan: 600_000,
    firstPayment: 3_116.75,
    tracks: [
      track('fixed', 200_000, 360, 4.9, 1_061.46),
      // משתנה לא צמודה כל שנה על בסיס מק"מ
      track('variable', 340_000, 360, 4.85, 1_794.16, 12),
      // משתנה צמודה כל שנה על בסיס אג"ח ממשלתי
      track('variableIndexed', 60_000, 360, 3.25, 261.13, 12),
    ],
  },
  {
    id: 'mix-798k',
    date: '29/11/2026',
    image:
      '2026-11-29 00_49_39-תמהיל משכנתא מומלץ 1.5 מיליון ש_ח - בדקו החזר חודשי! - משכנתא גורו.jpg',
    // 738,300 of loans: the published 798,300 total includes a 60,000 grant
    // that is not loaded (not a repayment track).
    loan: 738_300,
    firstPayment: 3_983.81,
    // The printed total carries the 5+5 track's 1.95 drift; see that track.
    firstPaymentTolerance: 2.5,
    tracks: [
      // פריים דיור - דיור: ריבית בסיס 4.75% פחות 0.3% = 4.45% נומינלי.
      track('prime', 239_490, 360, 4.45, 1_206.35),
      // ריבית קבועה לא צמודה - דיור.
      track('fixed', 295_320, 240, 4.6, 1_884.31),
      // 5+5 צמוד מדד שפיצר (עוגן אג"ח) - דיור: נומינלית 3.3% (בסיס 0.58%
      // + 2.72%). Printed payment is 893.15 while 203,490 at 3.3% over 360
      // months prices to 891.20; kept as printed with a documented tolerance.
      {
        ...track('variableIndexed5y', 203_490, 360, 3.3, 893.15, 60),
        paymentTolerance: 2.5,
      },
    ],
  },
]

/**
 * The longest track term, so the calculator's shared term covers every track.
 * A 30-year track lands exactly on MAX_YEARS.
 */
export function referenceMixTermYears(mix: ReferenceMix): number {
  return Math.max(...mix.tracks.map((entry) => Number(entry.yearsText) || 0))
}

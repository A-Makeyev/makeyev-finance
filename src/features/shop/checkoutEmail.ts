export interface EmailPrefill {
  /** Account email to write into the draft, if it should be offered now. */
  prefill: string | null
  /** Account email that has now been offered, or null when there is none. */
  offered: string | null
}

/**
 * Offers the signed-in buyer's email once per account.
 *
 * The checkout draft survives reloads, so it is the source of truth for what
 * the buyer typed. The account email only fills an empty draft, and once it has
 * been offered, clearing the field must leave it empty instead of putting the
 * account email back.
 */
export function decideEmailPrefill(
  defaultEmail: string | null,
  draftEmail: string,
  offeredEmail: string | null,
): EmailPrefill {
  if (!defaultEmail || offeredEmail === defaultEmail) {
    return { prefill: null, offered: offeredEmail }
  }
  if (draftEmail.trim() !== '') {
    return { prefill: null, offered: defaultEmail }
  }
  return { prefill: defaultEmail, offered: defaultEmail }
}

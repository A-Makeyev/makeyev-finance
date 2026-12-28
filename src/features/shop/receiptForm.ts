/**
 * State of the admin "send the buyer receipt" form. The message is a short key
 * the client turns into translated copy. Success shows the sent note from the
 * refreshed order card, so it needs no message.
 */
export interface ReceiptActionState {
  ok: boolean
  message: '' | 'forbidden' | 'invalid' | 'not_found' | 'failed'
}

export const EMPTY_RECEIPT_ACTION_STATE: ReceiptActionState = {
  ok: false,
  message: '',
}

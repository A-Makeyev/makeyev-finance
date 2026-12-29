/**
 * State of the admin partial-refund form. The message is a short key the
 * client turns into translated copy. Success shows the updated card from the
 * refreshed order, so it needs no message.
 */
export type RefundActionMessage =
  | ''
  | 'forbidden'
  | 'invalid'
  | 'not_found'
  | 'no_capture'
  | 'exceeds_remaining'
  | 'not_configured'
  | 'failed'

export interface RefundActionState {
  ok: boolean
  message: RefundActionMessage
}

export const EMPTY_REFUND_ACTION_STATE: RefundActionState = {
  ok: false,
  message: '',
}

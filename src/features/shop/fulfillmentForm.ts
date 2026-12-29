/**
 * State of the admin fulfilment form. The message is a short key the client
 * turns into translated copy. Success shows the updated card from the
 * refreshed order, so it needs no message.
 */
export type FulfillmentActionMessage =
  | ''
  | 'forbidden'
  | 'invalid'
  | 'not_found'
  | 'failed'

export interface FulfillmentActionState {
  ok: boolean
  message: FulfillmentActionMessage
}

export const EMPTY_FULFILLMENT_ACTION_STATE: FulfillmentActionState = {
  ok: false,
  message: '',
}

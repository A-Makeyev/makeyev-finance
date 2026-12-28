/**
 * State of the admin "email all subscribers" form. The message is a short key
 * the client turns into translated copy; the counts are shown only after a send.
 */
export interface SubscriberActionState {
  ok: boolean
  message:
    | ''
    | 'forbidden'
    | 'invalid_subject'
    | 'invalid_message'
    | 'invalid_image'
    | 'unconfigured'
    | 'empty'
    | 'sent'
    | 'busy'
    | 'failed'
  sent: number
  failed: number
}

export const EMPTY_SUBSCRIBER_ACTION_STATE: SubscriberActionState = {
  ok: false,
  message: '',
  sent: 0,
  failed: 0,
}

export const SUBSCRIBER_SUBJECT_MAX = 120
export const SUBSCRIBER_MESSAGE_MAX = 4000

/**
 * State of an admin review/question moderation form. The message is a short
 * key the client turns into translated copy. Success shows the updated card
 * from the refreshed list, so it needs no message.
 */
export type ModerationActionMessage =
  | ''
  | 'forbidden'
  | 'invalid'
  | 'not_found'
  | 'blocked'
  | 'failed'

export interface ModerationActionState {
  ok: boolean
  message: ModerationActionMessage
}

export const EMPTY_MODERATION_ACTION_STATE: ModerationActionState = {
  ok: false,
  message: '',
}

export type ModerationAction = (
  state: ModerationActionState,
  formData: FormData,
) => Promise<ModerationActionState>

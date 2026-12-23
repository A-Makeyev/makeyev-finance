import { errorResponse } from './http'
import type { LetterFailure } from './lettersRepo'

/** Maps a bank letter repository failure to the API error token and status. */
export function letterFailureResponse(reason: LetterFailure) {
  switch (reason) {
    case 'not_found':
      return errorResponse('not_found', 404)
    case 'forbidden':
      return errorResponse('forbidden', 403)
    case 'letter_limit':
    case 'event_limit':
      return errorResponse(reason, 409)
    case 'acknowledge_required':
    case 'not_approved':
    case 'invalid_transition':
    case 'link_not_found':
      return errorResponse(reason, 400)
    default:
      return errorResponse('invalid', 400)
  }
}

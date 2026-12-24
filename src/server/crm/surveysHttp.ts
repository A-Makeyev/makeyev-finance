import { errorResponse } from './http'
import type { SurveyFailure } from './surveysRepo'

/** Maps a survey repository failure to the API error token and status. */
export function surveyFailureResponse(reason: SurveyFailure) {
  switch (reason) {
    case 'not_found':
      return errorResponse('not_found', 404)
    case 'forbidden':
      return errorResponse('forbidden', 403)
    case 'survey_limit':
    case 'locked':
    case 'already_responded':
      return errorResponse(reason, 409)
    case 'closed':
    case 'consent_required':
    case 'missing_required':
    case 'invalid_answer':
      return errorResponse(reason, 400)
    default:
      return errorResponse('invalid', 400)
  }
}

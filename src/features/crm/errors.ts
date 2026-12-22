const ERROR_KEYS: Record<string, string> = {
  invalid: 'crm.errors.invalid',
  forbidden: 'crm.errors.forbidden',
  not_found: 'crm.errors.notFound',
  rate_limited: 'crm.errors.rateLimited',
  consent_required: 'crm.errors.consentRequired',
  advisor_not_found: 'crm.errors.advisorNotFound',
  already_shared: 'crm.errors.alreadyShared',
  already_collaborator: 'crm.errors.alreadyCollaborator',
  invalid_target: 'crm.errors.invalidTarget',
  client_not_found: 'crm.errors.clientNotFound',
  invalid_stage: 'crm.errors.invalidStage',
  stage_in_use: 'crm.errors.stageInUse',
  not_pending: 'crm.errors.notPending',
  unauthenticated: 'crm.errors.unauthenticated',
}

/** Turns a server error token (or any thrown value) into an i18n key. */
export function crmErrorKey(error: unknown): string {
  const token = error instanceof Error ? error.message : ''
  return ERROR_KEYS[token] ?? 'crm.errors.generic'
}

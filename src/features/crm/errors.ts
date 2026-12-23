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
  owner_not_found: 'crm.errors.ownerNotFound',
  invalid_owner: 'crm.errors.invalidOwner',
  reminder_requires_due: 'crm.errors.reminderRequiresDue',
  template_not_found: 'crm.errors.templateNotFound',
  template_limit: 'crm.errors.templateLimit',
  template_empty: 'crm.errors.templateEmpty',
  item_limit: 'crm.errors.itemLimit',
  file_limit: 'crm.errors.fileLimit',
  case_limit: 'crm.errors.caseLimit',
  case_quota: 'crm.errors.caseQuota',
  invalid_transition: 'crm.errors.invalidTransition',
  item_not_found: 'crm.errors.itemNotFound',
  too_large: 'crm.errors.tooLarge',
  unsupported: 'crm.errors.unsupportedFile',
  empty: 'crm.errors.emptyFile',
  invalid_status: 'crm.errors.invalidStatus',
  letter_limit: 'crm.errors.letterLimit',
  acknowledge_required: 'crm.errors.acknowledgeRequired',
  not_approved: 'crm.errors.notApproved',
  link_not_found: 'crm.errors.linkNotFound',
  event_limit: 'crm.errors.eventLimit',
}

/** Turns a server error token (or any thrown value) into an i18n key. */
export function crmErrorKey(error: unknown): string {
  const token = error instanceof Error ? error.message : ''
  return ERROR_KEYS[token] ?? 'crm.errors.generic'
}

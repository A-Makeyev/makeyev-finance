export const DEFAULT_STAGE_IDS = [
  'new',
  'documents',
  'offers',
  'submitted',
  'approved',
  'closed',
] as const

export function isDefaultStageId(id: string): boolean {
  return (DEFAULT_STAGE_IDS as readonly string[]).includes(id)
}

/**
 * Custom stages carry their own name; untouched default stages use the
 * localized default label; an unknown legacy stage id falls back to the id.
 */
export function stageLabel(
  stageId: string,
  stageName: string | null,
  t: (key: string) => string,
): string {
  if (stageName && stageName.trim().length > 0) return stageName
  if (isDefaultStageId(stageId)) return t(`crm.defaultStages.${stageId}`)
  return stageId
}

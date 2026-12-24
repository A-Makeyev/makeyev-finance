/**
 * Insurance policy type allowlist shared by the server schema and the client
 * form model (Step 40). Kept in `src/lib` so client code does not import
 * server modules for a constant.
 */
export const INSURANCE_POLICY_TYPES = [
  'life',
  'mortgage_life',
  'structure',
  'contents',
  'health',
  'disability',
  'other',
] as const
export type InsurancePolicyType = (typeof INSURANCE_POLICY_TYPES)[number]

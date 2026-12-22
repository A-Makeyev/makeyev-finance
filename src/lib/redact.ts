/**
 * Masks an email address before it reaches a log line. The first character of
 * the local part and the domain stay so a human can still tell which account
 * triggered a security event without the log becoming a list of addresses.
 */
export function redactEmail(value: string): string {
  const at = value.lastIndexOf('@')
  if (at <= 0 || at === value.length - 1) return '[redacted]'
  const local = value.slice(0, at)
  const domain = value.slice(at + 1)
  return `${local.slice(0, 1)}***@${domain}`
}

import type { MailTransport } from '../mail/client'
import { sendMail } from '../mail/client'
import { canSendMail, contactRecipient, getMailConfig } from '../mail/config'
import { isEmailLike } from '../mail/contact'
import { headerSafe } from '../mail/html'
import { buildSupportTicketEmail } from '../mail/supportTicket'
import { markSupportTicketDelivered, type SupportTicket } from './tickets'

/**
 * Emails a support ticket to the site's own inbox.
 *
 * Delivery is best-effort and never blocks storing the ticket: without a
 * configured mailer, or when the provider fails, the ticket stays saved and
 * the caller reports `notified: false`. The delivered stamp is written only
 * after the provider accepts the message.
 */
export async function notifySupportTicket(
  userId: string,
  ticket: SupportTicket,
  account: { name: string; email: string },
  transport?: MailTransport,
): Promise<boolean> {
  if (!canSendMail()) {
    console.warn('[support] ticket email skipped: mail is not configured')
    return false
  }

  const content = buildSupportTicketEmail({
    accountName: account.name ?? '',
    accountEmail: account.email ?? '',
    subject: ticket.subject,
    body: ticket.body,
    sharedCase: ticket.sharedCase,
  })
  const replyTo = isEmailLike(account.email ?? '') ? headerSafe(account.email) : undefined

  try {
    await sendMail(
      { to: contactRecipient(getMailConfig()), ...content, replyTo },
      transport,
    )
  } catch {
    // sendMail already logged a short, secret-free error code.
    return false
  }

  await markSupportTicketDelivered(userId, ticket.id)
  return true
}

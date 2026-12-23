import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import type { TaskLocale, TaskPriority } from '@/server/crm/tasks'

/**
 * One task reminder email: the task title, due time in the task's time zone
 * and locale, and a link to the advisor workspace. It never includes client
 * financial data, case notes or any other task.
 */

export interface TaskReminderEmailParams {
  locale: TaskLocale
  priority: TaskPriority
  title: string
  dueAt: Date
  timeZone: string
  link: string
}

export interface TaskReminderEmailContent {
  subject: string
  html: string
  text: string
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function formatTaskDue(dueAt: Date, timeZone: string, locale: TaskLocale): string {
  const intlLocale = locale === 'en' ? 'en-US' : 'he-IL'
  try {
    return new Intl.DateTimeFormat(intlLocale, {
      timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(dueAt)
  } catch {
    return new Intl.DateTimeFormat(intlLocale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(dueAt)
  }
}

export function buildTaskReminderEmail(params: TaskReminderEmailParams): TaskReminderEmailContent {
  const copy = params.locale === 'en' ? en.translation.tasks.email : he.translation.tasks.email
  const dir = params.locale === 'en' ? 'ltr' : 'rtl'
  const lang = params.locale
  const due = formatTaskDue(params.dueAt, params.timeZone, params.locale)
  const priorityLabels = params.locale === 'en'
    ? en.translation.tasks.priorityLabels
    : he.translation.tasks.priorityLabels
  const priority = priorityLabels[params.priority]
  const subject = copy.subject.replace('{{title}}', params.title)
  const title = escapeHtml(params.title)
  const dueText = escapeHtml(due)
  const priorityText = escapeHtml(priority)
  const link = escapeHtml(params.link)

  const html = [
    `<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(copy.heading)}</title></head>`,
    '<body style="margin:0;padding:24px;background:#f5f6f8;font-family:system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#1b1f24;">',
    `<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e3e6ea;border-radius:14px;padding:24px;">`,
    `<h1 style="margin:0 0 12px;font-size:20px;">${escapeHtml(copy.heading)}</h1>`,
    `<p style="margin:0 0 8px;font-size:15px;line-height:1.5;">${escapeHtml(copy.intro)}</p>`,
    `<p style="margin:0 0 16px;font-size:16px;font-weight:600;line-height:1.5;">${title}</p>`,
    `<p style="margin:0 0 8px;font-size:14px;line-height:1.6;"><strong>${escapeHtml(copy.dueLabel)}:</strong> ${dueText}</p>`,
    `<p style="margin:0 0 16px;font-size:14px;line-height:1.6;"><strong>${escapeHtml(copy.priorityLabel)}:</strong> ${priorityText}</p>`,
    `<p style="margin:0 0 4px;"><a href="${link}" rel="noopener noreferrer" style="color:#1b4b8f;font-size:14px;">${escapeHtml(copy.openAdvisor)}</a></p>`,
    `<p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#5b6470;">${escapeHtml(copy.footer)}</p>`,
    '</div></body></html>',
  ].join('')

  const text = [
    copy.heading,
    '',
    copy.intro,
    params.title,
    '',
    `${copy.dueLabel}: ${due}`,
    `${copy.priorityLabel}: ${priority}`,
    `${copy.openAdvisor}: ${params.link}`,
    '',
    copy.footer,
  ].join('\n')

  return { subject, html, text }
}

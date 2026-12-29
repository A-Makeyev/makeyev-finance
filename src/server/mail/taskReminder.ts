import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import type { TaskLocale, TaskPriority } from '@/server/crm/tasks'
import {
  MAIL_THEME,
  mailButton,
  mailDirection,
  mailHeading,
  renderMailShell,
} from './theme'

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
  const due = formatTaskDue(params.dueAt, params.timeZone, params.locale)
  const priorityLabels = params.locale === 'en'
    ? en.translation.tasks.priorityLabels
    : he.translation.tasks.priorityLabels
  const priority = priorityLabels[params.priority]
  const subject = copy.subject.replace('{{title}}', params.title)
  const title = escapeHtml(params.title)
  const dueText = escapeHtml(due)
  const priorityText = escapeHtml(priority)

  const html = renderMailShell({
    lang: params.locale,
    dir: mailDirection(params.locale),
    title: copy.heading,
    content: [
      mailHeading(copy.heading),
      `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;">${escapeHtml(copy.intro)}</p>`,
      `<div style="margin:0 0 20px;padding:16px 18px;background-color:${MAIL_THEME.soft};border:1px solid ${MAIL_THEME.line};border-radius:12px;">`,
      `<p style="margin:0 0 12px;font-size:16px;line-height:1.45;font-weight:700;color:${MAIL_THEME.ink};">${title}</p>`,
      `<p style="margin:0 0 6px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};"><strong style="color:${MAIL_THEME.ink};">${escapeHtml(copy.dueLabel)}:</strong> ${dueText}</p>`,
      `<p style="margin:0;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};"><strong style="color:${MAIL_THEME.ink};">${escapeHtml(copy.priorityLabel)}:</strong> ${priorityText}</p>`,
      '</div>',
      `<p style="margin:0 0 20px;">${mailButton(params.link, copy.openAdvisor)}</p>`,
      `<p style="margin:0;font-size:12px;line-height:1.5;color:${MAIL_THEME.subtle};">${escapeHtml(copy.footer)}</p>`,
    ].join(''),
  })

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

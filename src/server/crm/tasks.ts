import { z } from 'zod'

/**
 * Pure shapes, limits, validation and report math for advisor tasks,
 * reminders and workflow templates.
 *
 * Access is recomputed from the case record on every request (see tasksRepo),
 * so these helpers only describe values and time rules, never trust a client
 * id, and never duplicate deal or calculation data.
 */

export const ADVISOR_TASKS_COLLECTION = 'advisor_tasks'
export const ADVISOR_TASK_TEMPLATES_COLLECTION = 'advisor_task_templates'

export const MAX_TASK_TITLE_LENGTH = 120
export const MAX_TASK_NOTES_LENGTH = 2000
export const MAX_TEMPLATE_NAME_LENGTH = 80
export const MAX_TEMPLATE_ITEMS = 30
export const MAX_TEMPLATES_PER_ADVISOR = 20
export const MAX_TEMPLATE_OFFSET_DAYS = 365
export const DEFAULT_TASK_TIME_ZONE = 'Asia/Jerusalem'
export const DEFAULT_TASK_PAGE_SIZE = 10
export const MAX_TASK_PAGE_SIZE = 25
export const MAX_TASK_PAGE = 10_000
export const DUE_SOON_DAYS = 7
export const COMPLETED_REPORT_DAYS = 30

export const TASK_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 60 } as const
export const TASK_TEMPLATE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const

export type TaskStatus = 'open' | 'done' | 'cancelled'
export type TaskPriority = 'low' | 'normal' | 'high'
export type TaskLocale = 'he' | 'en'
export type ReminderState = 'none' | 'pending' | 'sending' | 'sent' | 'failed' | 'cancelled'
export type TaskFilter = 'all' | 'overdue' | 'dueSoon' | 'open' | 'done'

export const TASK_STATUSES: readonly TaskStatus[] = ['open', 'done', 'cancelled']
export const TASK_PRIORITIES: readonly TaskPriority[] = ['low', 'normal', 'high']

export function isValidTimeZone(value: string): boolean {
  if (!value || value.length > 64) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format(new Date(0))
    return true
  } catch {
    return false
  }
}

const timeZoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(isValidTimeZone, { message: 'invalid_time_zone' })

const localeSchema = z.enum(['he', 'en'])
const prioritySchema = z.enum(['low', 'normal', 'high'])
const statusSchema = z.enum(['open', 'done', 'cancelled'])
const stageIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/)
const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase())

function parseInstant(value: unknown): Date | null {
  if (value === null) return null
  if (typeof value !== 'string') return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  if (Math.abs(date.getTime()) > 8.64e15) return null
  return date
}

const instantSchema = z
  .union([z.string().datetime({ offset: true }), z.string().datetime()])
  .refine((value) => parseInstant(value) !== null, { message: 'invalid_date' })
  .transform((value) => parseInstant(value) as Date)

const notesSchema = z.string().trim().max(MAX_TASK_NOTES_LENGTH).nullable()

export const createTaskInputSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_TASK_TITLE_LENGTH),
    notes: notesSchema.optional(),
    stageId: stageIdSchema.nullable().optional(),
    ownerEmail: emailSchema.optional(),
    dueAt: instantSchema.nullable().optional(),
    remindAt: instantSchema.nullable().optional(),
    priority: prioritySchema.optional(),
    timeZone: timeZoneSchema.optional(),
    locale: localeSchema.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.remindAt !== undefined && value.remindAt !== null && !value.dueAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'reminder_requires_due',
        path: ['remindAt'],
      })
    }
  })

export const updateTaskInputSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_TASK_TITLE_LENGTH).optional(),
    notes: notesSchema.optional(),
    stageId: stageIdSchema.nullable().optional(),
    ownerEmail: emailSchema.optional(),
    dueAt: instantSchema.nullable().optional(),
    remindAt: instantSchema.nullable().optional(),
    priority: prioritySchema.optional(),
    status: statusSchema.optional(),
    timeZone: timeZoneSchema.optional(),
    locale: localeSchema.optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.title !== undefined ||
      value.notes !== undefined ||
      value.stageId !== undefined ||
      value.ownerEmail !== undefined ||
      value.dueAt !== undefined ||
      value.remindAt !== undefined ||
      value.priority !== undefined ||
      value.status !== undefined ||
      value.timeZone !== undefined ||
      value.locale !== undefined,
    { message: 'empty_patch' },
  )

export const taskListQuerySchema = z
  .object({
    filter: z.enum(['all', 'overdue', 'dueSoon', 'open', 'done']).optional(),
    page: z.coerce.number().int().min(1).max(MAX_TASK_PAGE).optional(),
    pageSize: z.coerce.number().int().min(1).max(MAX_TASK_PAGE_SIZE).optional(),
  })
  .strict()

export interface TaskListQuery {
  filter: TaskFilter
  page: number
  pageSize: number
}

export function parseTaskListQuery(input: Record<string, unknown>): TaskListQuery | null {
  const parsed = taskListQuerySchema.safeParse(input)
  if (!parsed.success) return null
  return {
    filter: parsed.data.filter ?? 'all',
    page: parsed.data.page ?? 1,
    pageSize: parsed.data.pageSize ?? DEFAULT_TASK_PAGE_SIZE,
  }
}

const templateItemSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_TASK_TITLE_LENGTH),
    notes: z.string().trim().max(MAX_TASK_NOTES_LENGTH).optional(),
    dueOffsetDays: z.number().int().min(0).max(MAX_TEMPLATE_OFFSET_DAYS),
    priority: prioritySchema.optional(),
    stageId: stageIdSchema.nullable().optional(),
  })
  .strict()

export const taskTemplateInputSchema = z
  .object({
    name: z.string().trim().min(1).max(MAX_TEMPLATE_NAME_LENGTH),
    items: z.array(templateItemSchema).min(1).max(MAX_TEMPLATE_ITEMS),
  })
  .strict()

export const applyTemplateInputSchema = z
  .object({
    templateId: z.string().trim().min(1).max(64),
    timeZone: timeZoneSchema.optional(),
    locale: localeSchema.optional(),
  })
  .strict()

export type CreateTaskInput = z.infer<typeof createTaskInputSchema>
export type UpdateTaskInput = z.infer<typeof updateTaskInputSchema>
export type TaskTemplateInput = z.infer<typeof taskTemplateInputSchema>
export type ApplyTemplateInput = z.infer<typeof applyTemplateInputSchema>

/** A task's reminder should only fire while the task is open and has a time. */
export function shouldArmReminder(status: TaskStatus, remindAt: Date | null): boolean {
  return status === 'open' && remindAt !== null
}

/** Reminders older than this are skipped instead of sending stale mail. */
export const REMINDER_CATCH_UP_MS = 24 * 60 * 60 * 1000
export const REMINDER_CLAIM_TTL_MS = 15 * 60 * 1000
export const REMINDER_MAX_ATTEMPTS = 3

/**
 * Stable provider idempotency key for one task reminder. The same task and
 * reminder instant always produce the same key, so retries and overlapping
 * sweeps cannot deliver the same reminder twice.
 */
export function reminderIdempotencyKey(taskId: string, remindAt: Date): string {
  return `task-reminder-${taskId}-${remindAt.getTime()}`
}

function zonedParts(instant: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const map: Record<string, number> = {}
  for (const part of formatter.formatToParts(instant)) {
    if (part.type !== 'literal') map[part.type] = Number(part.value)
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour,
    minute: map.minute,
    second: map.second,
  }
}

function zoneOffsetMs(instantMs: number, timeZone: string): number {
  const parts = zonedParts(new Date(instantMs), timeZone)
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  )
  return asUtc - instantMs
}

/**
 * Converts a wall-clock time in a named time zone to a UTC instant. The second
 * pass resolves offsets around a DST change. Handles the common case where the
 * local time exists; the helper is only used for the template 09:00 due time.
 */
export function zonedDateTimeToUtc(
  parts: { year: number; month: number; day: number; hour: number; minute: number },
  timeZone: string,
): Date {
  const wallAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, 0)
  let instant = wallAsUtc - zoneOffsetMs(wallAsUtc, timeZone)
  instant = wallAsUtc - zoneOffsetMs(instant, timeZone)
  return new Date(instant)
}

/** Local calendar date in the given time zone. */
export function localDateInZone(instant: Date, timeZone: string): {
  year: number
  month: number
  day: number
} {
  const parts = zonedParts(instant, timeZone)
  return { year: parts.year, month: parts.month, day: parts.day }
}

/** Calendar date plus whole days, keeping date-only arithmetic in UTC. */
export function addCalendarDays(
  date: { year: number; month: number; day: number },
  days: number,
): { year: number; month: number; day: number } {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + days))
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  }
}

/** Template due time: local 09:00 on the apply date plus the item offset. */
export function templateDueAt(
  now: Date,
  dueOffsetDays: number,
  timeZone: string,
): Date {
  const today = localDateInZone(now, timeZone)
  const target = addCalendarDays(today, dueOffsetDays)
  return zonedDateTimeToUtc({ ...target, hour: 9, minute: 0 }, timeZone)
}

export interface TaskReportEntry {
  ownerId: string
  status: TaskStatus
  dueAt: Date | null
  completedAt: Date | null
  caseRevoked: boolean
}

export interface TaskReportCounts {
  open: number
  overdue: number
  dueSoon: number
  completedLast30Days: number
}

export function emptyTaskReportCounts(): TaskReportCounts {
  return { open: 0, overdue: 0, dueSoon: 0, completedLast30Days: 0 }
}

/**
 * Counts the same buckets for every personal dashboard and team workload row.
 * Overdue and due soon are open tasks only. Completed counts use completedAt
 * inside the last 30 days. Tasks on revoked cases are ignored entirely.
 */
export function summarizeTaskRecords(
  entries: readonly TaskReportEntry[],
  now: Date,
): TaskReportCounts {
  const nowMs = now.getTime()
  const soonMs = nowMs + DUE_SOON_DAYS * 24 * 60 * 60 * 1000
  const completedMs = nowMs - COMPLETED_REPORT_DAYS * 24 * 60 * 60 * 1000
  const counts = emptyTaskReportCounts()
  for (const entry of entries) {
    if (entry.caseRevoked) continue
    if (entry.status === 'open') {
      counts.open += 1
      if (entry.dueAt) {
        const dueMs = entry.dueAt.getTime()
        if (dueMs < nowMs) counts.overdue += 1
        else if (dueMs <= soonMs) counts.dueSoon += 1
      }
    } else if (entry.status === 'done' && entry.completedAt) {
      const doneMs = entry.completedAt.getTime()
      if (doneMs >= completedMs && doneMs <= nowMs) counts.completedLast30Days += 1
    }
  }
  return counts
}

export interface TaskReportRow extends TaskReportCounts {
  advisorId: string
  name: string | null
  email: string | null
}

export function buildWorkloadRows(
  advisors: ReadonlyArray<{ id: string; name: string | null; email: string | null }>,
  entries: readonly TaskReportEntry[],
  now: Date,
): TaskReportRow[] {
  const byOwner = new Map<string, TaskReportEntry[]>()
  for (const entry of entries) {
    const list = byOwner.get(entry.ownerId) ?? []
    list.push(entry)
    byOwner.set(entry.ownerId, list)
  }
  return advisors
    .map((advisor) => ({
      advisorId: advisor.id,
      name: advisor.name,
      email: advisor.email,
      ...summarizeTaskRecords(byOwner.get(advisor.id) ?? [], now),
    }))
    .sort((a, b) => b.open - a.open || b.overdue - a.overdue)
}

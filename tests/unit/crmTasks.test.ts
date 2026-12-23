import { describe, expect, it } from 'vitest'
import {
  COMPLETED_REPORT_DAYS,
  DUE_SOON_DAYS,
  MAX_TASK_NOTES_LENGTH,
  MAX_TASK_TITLE_LENGTH,
  MAX_TEMPLATE_ITEMS,
  applyTemplateInputSchema,
  buildWorkloadRows,
  createTaskInputSchema,
  isValidTimeZone,
  parseTaskListQuery,
  reminderIdempotencyKey,
  summarizeTaskRecords,
  taskTemplateInputSchema,
  templateDueAt,
  updateTaskInputSchema,
  zonedDateTimeToUtc,
  type TaskReportEntry,
} from '@/server/crm/tasks'

const NOW = new Date('2026-03-10T12:00:00.000Z')
const DUE = '2026-03-11T10:00:00.000Z'
const REMIND = '2026-03-11T08:00:00.000Z'

describe('task input validation', () => {
  it('accepts a full task and the exact length boundaries', () => {
    const valid = createTaskInputSchema.safeParse({
      title: 'x'.repeat(MAX_TASK_TITLE_LENGTH),
      notes: 'y'.repeat(MAX_TASK_NOTES_LENGTH),
      stageId: 'documents',
      ownerEmail: 'Advisor@Example.com',
      dueAt: DUE,
      remindAt: REMIND,
      priority: 'high',
      timeZone: 'Asia/Jerusalem',
      locale: 'he',
    })
    expect(valid.success).toBe(true)
    if (valid.success) {
      expect(valid.data.ownerEmail).toBe('advisor@example.com')
      expect(valid.data.dueAt?.toISOString()).toBe(DUE)
      expect(valid.data.remindAt?.toISOString()).toBe(REMIND)
    }

    expect(
      createTaskInputSchema.safeParse({
        title: 'Task',
        dueAt: null,
        remindAt: null,
        priority: 'low',
      }).success,
    ).toBe(true)
  })

  it('rejects bad titles, unknown keys, bad time zones and reminders without a due date', () => {
    expect(createTaskInputSchema.safeParse({ title: '' }).success).toBe(false)
    expect(createTaskInputSchema.safeParse({ title: 'x'.repeat(MAX_TASK_TITLE_LENGTH + 1) }).success).toBe(false)
    expect(createTaskInputSchema.safeParse({ title: 'Task', notes: 'y'.repeat(MAX_TASK_NOTES_LENGTH + 1) }).success).toBe(false)
    expect(createTaskInputSchema.safeParse({ title: 'Task', extra: true }).success).toBe(false)
    expect(createTaskInputSchema.safeParse({ title: 'Task', priority: 'urgent' }).success).toBe(false)
    expect(createTaskInputSchema.safeParse({ title: 'Task', status: 'done' }).success).toBe(false)
    expect(createTaskInputSchema.safeParse({ title: 'Task', timeZone: 'Mars/Olympus' }).success).toBe(false)
    expect(createTaskInputSchema.safeParse({ title: 'Task', dueAt: 'not-a-date' }).success).toBe(false)
    expect(createTaskInputSchema.safeParse({ title: 'Task', remindAt: REMIND }).success).toBe(false)
    expect(
      createTaskInputSchema.safeParse({ title: 'Task', dueAt: null, remindAt: REMIND }).success,
    ).toBe(false)
    expect(isValidTimeZone('Asia/Jerusalem')).toBe(true)
    expect(isValidTimeZone('')).toBe(false)
  })

  it('requires at least one field on an update and validates status values', () => {
    expect(updateTaskInputSchema.safeParse({}).success).toBe(false)
    expect(updateTaskInputSchema.safeParse({ status: 'done' }).success).toBe(true)
    expect(updateTaskInputSchema.safeParse({ status: 'open', notes: null }).success).toBe(true)
    expect(updateTaskInputSchema.safeParse({ status: 'archived' }).success).toBe(false)
    expect(updateTaskInputSchema.safeParse({ dueAt: null, remindAt: null }).success).toBe(true)
  })

  it('parses list queries with safe defaults and caps', () => {
    expect(parseTaskListQuery({})).toEqual({ filter: 'all', page: 1, pageSize: 10 })
    expect(parseTaskListQuery({ filter: 'overdue', page: '2', pageSize: '25' })).toEqual({
      filter: 'overdue',
      page: 2,
      pageSize: 25,
    })
    expect(parseTaskListQuery({ pageSize: '26' })).toBeNull()
    expect(parseTaskListQuery({ filter: 'soon' })).toBeNull()
    expect(parseTaskListQuery({ page: '0' })).toBeNull()
  })

  it('validates template bounds, offsets and apply input', () => {
    const item = { title: 'Collect payslips', dueOffsetDays: 0 }
    expect(taskTemplateInputSchema.safeParse({ name: 'Docs', items: [item] }).success).toBe(true)
    expect(
      taskTemplateInputSchema.safeParse({
        name: 'Docs',
        items: [item, { title: 'Offer', dueOffsetDays: 365 }],
      }).success,
    ).toBe(true)
    expect(taskTemplateInputSchema.safeParse({ name: 'Docs', items: [] }).success).toBe(false)
    expect(
      taskTemplateInputSchema.safeParse({
        name: 'Docs',
        items: Array.from({ length: MAX_TEMPLATE_ITEMS + 1 }, (_, i) => ({
          title: `Task ${i}`,
          dueOffsetDays: i,
        })),
      }).success,
    ).toBe(false)
    expect(taskTemplateInputSchema.safeParse({ name: 'Docs', items: [{ ...item, dueOffsetDays: 366 }] }).success).toBe(false)
    expect(taskTemplateInputSchema.safeParse({ name: 'Docs', items: [{ ...item, dueOffsetDays: -1 }] }).success).toBe(false)
    expect(taskTemplateInputSchema.safeParse({ name: 'Docs', items: [{ ...item, dueOffsetDays: 1.5 }] }).success).toBe(false)
    expect(applyTemplateInputSchema.safeParse({ templateId: 'abc' }).success).toBe(true)
    expect(applyTemplateInputSchema.safeParse({ templateId: 'abc', timeZone: 'UTC' }).success).toBe(true)
    expect(applyTemplateInputSchema.safeParse({ templateId: 'abc', timeZone: 'Nowhere/City' }).success).toBe(false)
    expect(applyTemplateInputSchema.safeParse({ templateId: '' }).success).toBe(false)
  })
})

describe('task time helpers and reminder key', () => {
  it('converts Jerusalem wall times across both DST changes', () => {
    // Israel Standard Time is UTC+2; Israel Daylight Time is UTC+3.
    expect(
      zonedDateTimeToUtc({ year: 2026, month: 3, day: 26, hour: 9, minute: 0 }, 'Asia/Jerusalem').toISOString(),
    ).toBe('2026-03-26T07:00:00.000Z')
    // DST starts on 2026-03-27 at 02:00 local.
    expect(
      zonedDateTimeToUtc({ year: 2026, month: 3, day: 27, hour: 9, minute: 0 }, 'Asia/Jerusalem').toISOString(),
    ).toBe('2026-03-27T06:00:00.000Z')
    // DST ends on 2026-10-25 at 02:00 local.
    expect(
      zonedDateTimeToUtc({ year: 2026, month: 10, day: 24, hour: 9, minute: 0 }, 'Asia/Jerusalem').toISOString(),
    ).toBe('2026-10-24T06:00:00.000Z')
    expect(
      zonedDateTimeToUtc({ year: 2026, month: 10, day: 25, hour: 9, minute: 0 }, 'Asia/Jerusalem').toISOString(),
    ).toBe('2026-10-25T07:00:00.000Z')
  })

  it('computes template due times from the apply date at local 09:00', () => {
    const now = new Date('2026-03-26T10:00:00.000Z') // 12:00 in Jerusalem
    expect(templateDueAt(now, 0, 'Asia/Jerusalem').toISOString()).toBe('2026-03-26T07:00:00.000Z')
    expect(templateDueAt(now, 1, 'Asia/Jerusalem').toISOString()).toBe('2026-03-27T06:00:00.000Z')
    // Late UTC evening is already the next calendar day in Jerusalem.
    const lateUtc = new Date('2026-03-26T22:30:00.000Z') // 00:30 on 27 March in Jerusalem
    expect(templateDueAt(lateUtc, 0, 'Asia/Jerusalem').toISOString()).toBe('2026-03-27T06:00:00.000Z')
    expect(templateDueAt(new Date('2026-03-26T22:30:00.000Z'), 0, 'UTC').toISOString()).toBe(
      '2026-03-26T09:00:00.000Z',
    )
  })

  it('builds a stable idempotency key per task and reminder instant', () => {
    const remind = new Date(REMIND)
    expect(reminderIdempotencyKey('abc123', remind)).toBe(
      `task-reminder-abc123-${remind.getTime()}`,
    )
    expect(reminderIdempotencyKey('abc123', new Date(REMIND))).toBe(
      reminderIdempotencyKey('abc123', remind),
    )
    expect(reminderIdempotencyKey('abc123', new Date(REMIND))).not.toBe(
      reminderIdempotencyKey('abc123', new Date('2026-03-11T09:00:00.000Z')),
    )
  })
})

describe('task report reconciliation', () => {
  const day = 24 * 60 * 60 * 1000
  const entries: TaskReportEntry[] = [
    // open, overdue by 1ms
    { ownerId: 'a', status: 'open', dueAt: new Date(NOW.getTime() - 1), completedAt: null, caseRevoked: false },
    // open, due exactly now: not overdue, counts as due soon
    { ownerId: 'a', status: 'open', dueAt: new Date(NOW.getTime()), completedAt: null, caseRevoked: false },
    // open, due at the 7-day boundary: due soon
    { ownerId: 'a', status: 'open', dueAt: new Date(NOW.getTime() + DUE_SOON_DAYS * day), completedAt: null, caseRevoked: false },
    // open, 1ms beyond due soon and no due date
    { ownerId: 'a', status: 'open', dueAt: new Date(NOW.getTime() + DUE_SOON_DAYS * day + 1), completedAt: null, caseRevoked: false },
    { ownerId: 'a', status: 'open', dueAt: null, completedAt: null, caseRevoked: false },
    // done exactly at the 30-day boundary and one ms before it
    { ownerId: 'b', status: 'done', dueAt: null, completedAt: new Date(NOW.getTime() - COMPLETED_REPORT_DAYS * day), caseRevoked: false },
    { ownerId: 'b', status: 'done', dueAt: null, completedAt: new Date(NOW.getTime() - COMPLETED_REPORT_DAYS * day - 1), caseRevoked: false },
    // completed in the future does not count
    { ownerId: 'b', status: 'done', dueAt: null, completedAt: new Date(NOW.getTime() + 1), caseRevoked: false },
    // cancelled and revoked-case tasks are ignored
    { ownerId: 'b', status: 'cancelled', dueAt: null, completedAt: null, caseRevoked: false },
    { ownerId: 'a', status: 'open', dueAt: new Date(NOW.getTime() - 1), completedAt: null, caseRevoked: true },
  ]

  it('counts open, overdue, due-soon and completed buckets at the boundaries', () => {
    expect(summarizeTaskRecords(entries, NOW)).toEqual({
      open: 5,
      overdue: 1,
      dueSoon: 2,
      completedLast30Days: 1,
    })
  })

  it('builds workload rows per advisor from the same reducer and sorts by open then overdue', () => {
    const rows = buildWorkloadRows(
      [
        { id: 'a', name: 'Avi', email: 'avi@example.test' },
        { id: 'b', name: 'Dana', email: 'dana@example.test' },
        { id: 'c', name: 'Empty', email: 'empty@example.test' },
      ],
      entries,
      NOW,
    )
    expect(rows.map((row) => row.advisorId)).toEqual(['a', 'b', 'c'])
    expect(rows[0]).toEqual({
      advisorId: 'a',
      name: 'Avi',
      email: 'avi@example.test',
      open: 5,
      overdue: 1,
      dueSoon: 2,
      completedLast30Days: 0,
    })
    expect(rows[1]).toEqual({
      advisorId: 'b',
      name: 'Dana',
      email: 'dana@example.test',
      open: 0,
      overdue: 0,
      dueSoon: 0,
      completedLast30Days: 1,
    })
    expect(rows[2]).toMatchObject({ open: 0, overdue: 0, dueSoon: 0, completedLast30Days: 0 })
  })
})

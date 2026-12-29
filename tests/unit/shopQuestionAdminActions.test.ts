import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({ requireAdminSession: vi.fn() }))
const questions = vi.hoisted(() => ({
  answerShopQuestion: vi.fn(),
  hideShopQuestion: vi.fn(),
  unhideShopQuestion: vi.fn(),
  softDeleteShopQuestion: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))
const cache = vi.hoisted(() => ({ revalidatePath: vi.fn() }))

vi.mock('@/server/auth/admin', () => auth)
vi.mock('@/server/shop/questions', () => questions)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))
vi.mock('next/cache', () => cache)

import { EMPTY_MODERATION_ACTION_STATE } from '@/features/shop/moderationForm'
import {
  answerShopQuestionAction,
  deleteShopQuestionAction,
  hideShopQuestionAction,
  unhideShopQuestionAction,
} from '@/server/shop/adminActions'

function form(fields: Record<string, string>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(fields)) data.set(key, value)
  return data
}

const QUESTION_ID = '507f1f77bcf86cd799439099'
const ANSWER_BODY = 'This design fits true to size.'
const QUESTION_BODY = 'Does this fit true to size?'

beforeEach(() => {
  auth.requireAdminSession.mockReset()
  questions.answerShopQuestion.mockReset()
  questions.hideShopQuestion.mockReset()
  questions.unhideShopQuestion.mockReset()
  questions.softDeleteShopQuestion.mockReset()
  audit.recordAuditEvent.mockReset()
  cache.revalidatePath.mockReset()

  auth.requireAdminSession.mockResolvedValue({
    ok: true,
    session: { user: { id: 'admin-1', email: 'admin@example.test', role: 'admin' } },
  })
  questions.answerShopQuestion.mockResolvedValue('answered')
  questions.hideShopQuestion.mockResolvedValue(true)
  questions.unhideShopQuestion.mockResolvedValue(true)
  questions.softDeleteShopQuestion.mockResolvedValue(true)
})

describe('question admin actions', () => {
  it('refuses a signed-out or non-admin caller before touching a question', async () => {
    auth.requireAdminSession.mockResolvedValue({ ok: false, reason: 'forbidden' })

    await expect(
      answerShopQuestionAction(
        EMPTY_MODERATION_ACTION_STATE,
        form({ id: QUESTION_ID, body: ANSWER_BODY }),
      ),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })
    await expect(
      hideShopQuestionAction(EMPTY_MODERATION_ACTION_STATE, form({ id: QUESTION_ID })),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })
    await expect(
      unhideShopQuestionAction(EMPTY_MODERATION_ACTION_STATE, form({ id: QUESTION_ID })),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })
    await expect(
      deleteShopQuestionAction(EMPTY_MODERATION_ACTION_STATE, form({ id: QUESTION_ID })),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })

    expect(questions.answerShopQuestion).not.toHaveBeenCalled()
    expect(questions.hideShopQuestion).not.toHaveBeenCalled()
    expect(questions.unhideShopQuestion).not.toHaveBeenCalled()
    expect(questions.softDeleteShopQuestion).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
  })

  it('rejects a missing id and invalid or blocked answers', async () => {
    await expect(
      answerShopQuestionAction(
        EMPTY_MODERATION_ACTION_STATE,
        form({ body: ANSWER_BODY }),
      ),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    await expect(
      answerShopQuestionAction(
        EMPTY_MODERATION_ACTION_STATE,
        form({ id: QUESTION_ID, body: '   ' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    await expect(
      answerShopQuestionAction(
        EMPTY_MODERATION_ACTION_STATE,
        form({ id: QUESTION_ID, body: 'a'.repeat(1001) }),
      ),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    await expect(
      answerShopQuestionAction(
        EMPTY_MODERATION_ACTION_STATE,
        form({ id: QUESTION_ID, body: 'what the shit' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'blocked' })
    await expect(
      hideShopQuestionAction(EMPTY_MODERATION_ACTION_STATE, form({})),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    await expect(
      unhideShopQuestionAction(EMPTY_MODERATION_ACTION_STATE, form({})),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    await expect(
      deleteShopQuestionAction(EMPTY_MODERATION_ACTION_STATE, form({})),
    ).resolves.toEqual({ ok: false, message: 'invalid' })

    expect(questions.answerShopQuestion).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
  })

  it('stores the answer and audits only the id and edited flag', async () => {
    await expect(
      answerShopQuestionAction(
        EMPTY_MODERATION_ACTION_STATE,
        form({ id: QUESTION_ID, body: `  ${ANSWER_BODY}  ` }),
      ),
    ).resolves.toEqual({ ok: true, message: '' })

    expect(questions.answerShopQuestion).toHaveBeenCalledWith(
      QUESTION_ID,
      'admin@example.test',
      ANSWER_BODY,
    )
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'shop.question.answer',
        targetType: 'shop_question',
        targetId: QUESTION_ID,
        metadata: { edited: false },
      }),
    )
    const record = JSON.stringify(audit.recordAuditEvent.mock.calls[0][0])
    expect(record).not.toContain(ANSWER_BODY)
    expect(record).not.toContain(QUESTION_BODY)
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/questions')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/en/admin/questions')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/inbox')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/en/admin/inbox')
  })

  it('marks an edited answer without storing either text in the audit log', async () => {
    questions.answerShopQuestion.mockResolvedValue('edited')

    await answerShopQuestionAction(
      EMPTY_MODERATION_ACTION_STATE,
      form({ id: QUESTION_ID, body: 'Updated reply.' }),
    )

    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'shop.question.answer',
        metadata: { edited: true },
      }),
    )
    expect(JSON.stringify(audit.recordAuditEvent.mock.calls[0][0])).not.toContain(
      'Updated reply.',
    )
  })

  it('reports a stale or missing question without auditing or refreshing', async () => {
    questions.answerShopQuestion.mockResolvedValue('not_found')
    await expect(
      answerShopQuestionAction(
        EMPTY_MODERATION_ACTION_STATE,
        form({ id: QUESTION_ID, body: ANSWER_BODY }),
      ),
    ).resolves.toEqual({ ok: false, message: 'not_found' })

    questions.hideShopQuestion.mockResolvedValue(false)
    await expect(
      hideShopQuestionAction(EMPTY_MODERATION_ACTION_STATE, form({ id: QUESTION_ID })),
    ).resolves.toEqual({ ok: false, message: 'not_found' })

    questions.unhideShopQuestion.mockResolvedValue(false)
    await expect(
      unhideShopQuestionAction(EMPTY_MODERATION_ACTION_STATE, form({ id: QUESTION_ID })),
    ).resolves.toEqual({ ok: false, message: 'not_found' })

    questions.softDeleteShopQuestion.mockResolvedValue(false)
    await expect(
      deleteShopQuestionAction(EMPTY_MODERATION_ACTION_STATE, form({ id: QUESTION_ID })),
    ).resolves.toEqual({ ok: false, message: 'not_found' })
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
    expect(cache.revalidatePath).not.toHaveBeenCalled()
  })

  it('hides with only a flagged boolean in the audit record', async () => {
    await expect(
      hideShopQuestionAction(
        EMPTY_MODERATION_ACTION_STATE,
        form({ id: QUESTION_ID, reason: '  spam link  ' }),
      ),
    ).resolves.toEqual({ ok: true, message: '' })

    expect(questions.hideShopQuestion).toHaveBeenCalledWith(
      QUESTION_ID,
      'admin@example.test',
      'spam link',
    )
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'shop.question.hide',
        targetType: 'shop_question',
        targetId: QUESTION_ID,
        metadata: { flagged: true },
      }),
    )
    expect(JSON.stringify(audit.recordAuditEvent.mock.calls[0][0])).not.toContain(
      'spam link',
    )
  })

  it('unhides and soft-deletes with id-only audit records', async () => {
    await expect(
      unhideShopQuestionAction(EMPTY_MODERATION_ACTION_STATE, form({ id: QUESTION_ID })),
    ).resolves.toEqual({ ok: true, message: '' })
    expect(questions.unhideShopQuestion).toHaveBeenCalledWith(QUESTION_ID)
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'shop.question.unhide',
        targetType: 'shop_question',
        targetId: QUESTION_ID,
      }),
    )

    await expect(
      deleteShopQuestionAction(EMPTY_MODERATION_ACTION_STATE, form({ id: QUESTION_ID })),
    ).resolves.toEqual({ ok: true, message: '' })
    expect(questions.softDeleteShopQuestion).toHaveBeenCalledWith(QUESTION_ID)
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'shop.question.delete',
        targetType: 'shop_question',
        targetId: QUESTION_ID,
      }),
    )
    for (const call of audit.recordAuditEvent.mock.calls) {
      const record = JSON.stringify(call[0])
      expect(record).not.toContain(QUESTION_BODY)
    }
  })
})

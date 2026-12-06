import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn(async () => ({ id: 'u1', role: 'USER', email: 'a@b.com' })) }))
vi.mock('@/lib/quiz/attempts', () => ({ submitAttempt: vi.fn() }))

import { submitAttempt } from '@/lib/quiz/attempts'
import { record } from '@/lib/analytics'
import { POST } from './route'

const call = (body: object) =>
  POST(new Request('http://localhost', { method: 'POST', body: JSON.stringify({ answers: [], ...body }) }), {
    params: Promise.resolve({ attemptId: 't1' }),
  })

describe('POST /api/attempts/[attemptId]/submit analytics', () => {
  test('submitted by the user: quiz_submitted, trigger manual', async () => {
    vi.mocked(submitAttempt).mockResolvedValue({ ok: true, quizId: 'q1', score: 7, maxScore: 10, seconds: 412 })
    await call({})
    expect(record).toHaveBeenCalledWith(
      'quiz_submitted',
      { quizId: 'q1', attemptId: 't1', score: 7, maxScore: 10, seconds: 412, trigger: 'manual' },
      { userId: 'u1' },
    )
  })

  test('submitted by the timer: trigger timer', async () => {
    vi.mocked(submitAttempt).mockResolvedValue({ ok: true, quizId: 'q1', score: 7, maxScore: 10, seconds: 600 })
    await call({ trigger: 'timer' })
    expect(vi.mocked(record).mock.calls[0][1]).toMatchObject({ trigger: 'timer' })
  })

  test('an unknown trigger value is treated as manual; a refused submit records nothing', async () => {
    vi.mocked(submitAttempt).mockResolvedValue({ ok: true, quizId: 'q1', score: 1, maxScore: 1, seconds: 1 })
    await call({ trigger: 'hacker' })
    expect(vi.mocked(record).mock.calls[0][1]).toMatchObject({ trigger: 'manual' })
    vi.mocked(submitAttempt).mockResolvedValue({ ok: false, status: 409, error: 'x' })
    await call({})
    expect(record).toHaveBeenCalledTimes(1)
  })
})

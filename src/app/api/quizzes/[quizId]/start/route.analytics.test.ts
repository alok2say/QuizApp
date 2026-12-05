import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn(async () => ({ id: 'u1', role: 'USER', email: 'a@b.com' })) }))
vi.mock('@/lib/quiz/attempts', () => ({ startAttempt: vi.fn() }))

import { startAttempt } from '@/lib/quiz/attempts'
import { record } from '@/lib/analytics'
import { POST } from './route'

const call = () => POST(new Request('http://localhost', { method: 'POST' }), { params: Promise.resolve({ quizId: 'q1' }) })

describe('POST /api/quizzes/[quizId]/start analytics', () => {
  test('new attempt: quiz_started', async () => {
    vi.mocked(startAttempt).mockResolvedValue({ ok: true, attemptId: 't1' })
    await call()
    expect(record).toHaveBeenCalledWith('quiz_started', { quizId: 'q1', attemptId: 't1' }, { userId: 'u1' })
  })

  test('unfinished single attempt: quiz_resumed', async () => {
    vi.mocked(startAttempt).mockResolvedValue({ ok: false, status: 409, error: 'x', attemptId: 't1', resume: true })
    await call()
    expect(record).toHaveBeenCalledWith('quiz_resumed', { quizId: 'q1', attemptId: 't1' }, { userId: 'u1' })
  })

  test('already submitted, or not found: nothing', async () => {
    vi.mocked(startAttempt).mockResolvedValue({ ok: false, status: 409, error: 'x', attemptId: 't1', resume: false })
    await call()
    vi.mocked(startAttempt).mockResolvedValue({ ok: false, status: 404, error: 'x' })
    await call()
    expect(record).not.toHaveBeenCalled()
  })
})

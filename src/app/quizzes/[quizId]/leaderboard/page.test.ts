import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn(async () => ({ id: 'u1', role: 'USER', email: 'a@b.com' })) }))
vi.mock('@/lib/quiz/queries', () => ({ getLeaderboard: vi.fn() }))
vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
  redirect: vi.fn(() => { throw new Error('NEXT_REDIRECT') }),
}))

import { getLeaderboard } from '@/lib/quiz/queries'
import { record } from '@/lib/analytics'
import LeaderboardPage from './page'

const view = () => LeaderboardPage({ params: Promise.resolve({ quizId: 'q1' }) })

describe('leaderboard page analytics', () => {
  test('viewing a leaderboard: leaderboard_viewed', async () => {
    vi.mocked(getLeaderboard).mockResolvedValue({ ok: true } as never)
    await view()
    expect(record).toHaveBeenCalledWith('leaderboard_viewed', { quizId: 'q1' }, { userId: 'u1' })
  })

  test('unknown quiz: nothing recorded', async () => {
    vi.mocked(getLeaderboard).mockResolvedValue({ ok: false } as never)
    await expect(view()).rejects.toThrow('NEXT_NOT_FOUND')
    expect(record).not.toHaveBeenCalled()
  })
})

import { describe, expect, test, vi } from 'vitest'
import { getQuizHistory, summarizeHistory, type HistoryRow } from './history'

vi.mock('@/lib/prisma', () => ({ prisma: { attempt: { findMany: vi.fn(async () => []) } } }))

import { prisma } from '@/lib/prisma'

const d = (day: number) => new Date(Date.UTC(2026, 11, day))
const row = (quizId: string, day: number, submitted: boolean, score = 0): HistoryRow => ({
  quizId,
  quiz: { title: `Quiz ${quizId}` },
  startedAt: d(day),
  submittedAt: submitted ? d(day) : null,
  score,
})

describe('summarizeHistory', () => {
  test('no attempts, no rows', () => {
    expect(summarizeHistory([])).toEqual([])
  })

  test('one row per quiz, newest first, with count, best and last attempted', () => {
    const result = summarizeHistory([row('a', 1, true, 3), row('b', 4, true, 2), row('a', 3, true, 5), row('a', 2, true, 4)])
    expect(result).toEqual([
      { quizId: 'b', title: 'Quiz b', status: 'completed', attempts: 1, bestScore: 2, lastAttemptedAt: d(4) },
      { quizId: 'a', title: 'Quiz a', status: 'completed', attempts: 3, bestScore: 5, lastAttemptedAt: d(3) },
    ])
  })

  test('a retake in progress shows In progress but keeps the earlier best score', () => {
    const [summary] = summarizeHistory([row('a', 1, true, 7), row('a', 2, false)])
    expect(summary.status).toBe('inProgress')
    expect(summary.bestScore).toBe(7)
    expect(summary.lastAttemptedAt).toEqual(d(2))
  })

  test('never submitted: no best score', () => {
    expect(summarizeHistory([row('a', 1, false)])[0].bestScore).toBeNull()
  })
})

describe('getQuizHistory', () => {
  test('reads only this user’s attempts', async () => {
    await getQuizHistory('u1')
    expect(vi.mocked(prisma.attempt.findMany).mock.calls[0][0]?.where).toEqual({ userId: 'u1' })
  })
})

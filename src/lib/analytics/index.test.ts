import { afterEach, describe, expect, test, vi } from 'vitest'

// The real module, not the stand-in from src/test/setup.ts
vi.unmock('@/lib/analytics')
vi.mock('@alok2say/analytics/next', () => ({ trackAfter: vi.fn(), identifyAfter: vi.fn() }))
vi.mock('@alok2say/analytics', async (importOriginal) => {
  const real = await importOriginal<typeof import('@alok2say/analytics')>()
  return { ...real, createAnalytics: vi.fn(real.createAnalytics) }
})

import { createAnalytics } from '@alok2say/analytics'
import { identifyAfter, trackAfter } from '@alok2say/analytics/next'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

const load = async () => import('./index')
const destinations = () => vi.mocked(createAnalytics).mock.calls.at(-1)![0].destinations.map((d) => d.name)

describe('the quiz app analytics', () => {
  test('development: Postgres and the console; app name quiz-app', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    await load()
    expect(destinations()).toEqual(['postgres', 'console'])
    expect(vi.mocked(createAnalytics).mock.calls.at(-1)![0].app).toBe('quiz-app')
  })

  test('production: Postgres only', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    await load()
    expect(destinations()).toEqual(['postgres'])
  })

  test('record and linkVisitor go through trackAfter / identifyAfter with the app analytics', async () => {
    const { analytics, record, linkVisitor } = await load()
    record('quiz_started', { quizId: 'q1', attemptId: 't1' }, { userId: 'u1' })
    linkVisitor('u1')
    expect(trackAfter).toHaveBeenCalledWith(analytics, 'quiz_started', { quizId: 'q1', attemptId: 't1' }, { userId: 'u1' })
    expect(identifyAfter).toHaveBeenCalledWith(analytics, 'u1')
  })
})

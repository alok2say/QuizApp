import { describe, expect, test, vi } from 'vitest'

// The real endpoint wired to the real app analytics (only track is replaced)
vi.unmock('@/lib/analytics')
vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn(async () => ({ id: 'u1', role: 'USER', email: 'a@b.com' })) }))

import { analytics } from '@/lib/analytics'
import { POST } from './route'

const send = (events: unknown[]) =>
  POST(new Request('http://localhost/api/analytics', {
    method: 'POST',
    body: JSON.stringify({ events }),
    headers: { cookie: 'an_aid=anon-1', 'x-forwarded-for': '9.9.9.9' },
  }))

describe('POST /api/analytics (app wiring)', () => {
  test('a page view is tracked for the logged-in user, query string removed', async () => {
    const track = vi.spyOn(analytics, 'track').mockResolvedValue()
    expect((await send([{ name: 'page_viewed', props: { path: '/login?email=a@b.com' }, path: '/login?email=a@b.com' }])).status).toBe(204)
    expect(track).toHaveBeenCalledWith('page_viewed', { path: '/login?email=a@b.com' }, expect.objectContaining({ userId: 'u1', anonymousId: 'anon-1', path: '/login' }))
  })

  test('server-only events from the browser are ignored', async () => {
    const track = vi.spyOn(analytics, 'track').mockResolvedValue()
    await send([{ name: 'quiz_submitted', props: { quizId: 'q', attemptId: 'a', score: 100, maxScore: 1, seconds: 1, trigger: 'manual' } }])
    await send([{ name: 'login_succeeded', props: { method: 'email' } }])
    expect(track).not.toHaveBeenCalled()
  })
})

import { beforeEach, describe, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { browserEvent, defineEvents } from '../defineEvents.ts'
import { createAnalyticsRoute } from './route.ts'

const events = defineEvents({
  page_viewed: browserEvent(z.object({ path: z.string() })),
  quiz_submitted: z.object({ quizId: z.string() }),
})
const track = vi.fn<(...args: unknown[]) => Promise<void>>(async () => {})
const analytics = { track } as never
const NOW = new Date('2026-12-05T10:00:00Z')

const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api/analytics', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: {
      cookie: 'an_aid=anon-1; an_sid=sess-1',
      'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148',
      ...headers,
    },
  })

const page = (extra: object = {}) => ({ name: 'page_viewed', props: { path: '/quizzes' }, path: '/quizzes?x=1', ...extra })

beforeEach(() => vi.clearAllMocks())

describe('createAnalyticsRoute', () => {
  const POST = createAnalyticsRoute({ analytics, events, getUserId: async () => 'u1', now: () => NOW })

  test('tracks a browser event with the server-side who and where', async () => {
    const res = await POST(req({ events: [page({ id: '5b0e8f2a-3c1d-4e5f-9a7b-1c2d3e4f5a6b', occurredAt: '2026-12-05T09:59:00Z' })] }))
    expect(res.status).toBe(204)
    expect(track).toHaveBeenCalledWith('page_viewed', { path: '/quizzes' }, {
      id: '5b0e8f2a-3c1d-4e5f-9a7b-1c2d3e4f5a6b',
      occurredAt: new Date('2026-12-05T09:59:00Z'),
      userId: 'u1',
      anonymousId: 'anon-1',
      sessionId: 'sess-1',
      device: 'mobile',
      path: '/quizzes',
    })
  })

  test('a server-only event sent from the browser is ignored', async () => {
    const res = await POST(req({ events: [{ name: 'quiz_submitted', props: { quizId: 'q1' } }, page()] }))
    expect(res.status).toBe(204)
    expect(track).toHaveBeenCalledTimes(1)
    expect(track.mock.calls[0][0]).toBe('page_viewed')
  })

  test('the user id comes from the session, never from the body', async () => {
    await POST(req({ events: [page({ userId: 'someone-else' })] }))
    expect(track.mock.calls[0][2]).toMatchObject({ userId: 'u1' })
  })

  test('logged out: no user id', async () => {
    const anon = createAnalyticsRoute({ analytics, events, getUserId: () => null, now: () => NOW })
    await anon(req({ events: [page()] }))
    expect(track.mock.calls[0][2]).toMatchObject({ userId: null })
  })

  test('getUserId failing does not lose the event', async () => {
    const broken = createAnalyticsRoute({ analytics, events, getUserId: async () => { throw new Error('x') }, now: () => NOW })
    expect((await broken(req({ events: [page()] }))).status).toBe(204)
    expect(track.mock.calls[0][2]).toMatchObject({ userId: null })
  })

  test('bad JSON or wrong shape: 400', async () => {
    expect((await POST(req('not json'))).status).toBe(400)
    expect((await POST(req({ nope: 1 }))).status).toBe(400)
    expect(track).not.toHaveBeenCalled()
  })

  test('over 20 events or over 32 KB: 413', async () => {
    expect((await POST(req({ events: Array.from({ length: 21 }, () => page()) }))).status).toBe(413)
    expect((await POST(req({ events: [page({ props: { path: 'x'.repeat(40_000) } })] }))).status).toBe(413)
    expect(track).not.toHaveBeenCalled()
  })

  test('malformed items are skipped; one throwing track does not stop the rest', async () => {
    track.mockRejectedValueOnce(new Error('strict: wrong details'))
    const res = await POST(req({ events: [page(), 'junk', { name: 42 }, page()] }))
    expect(res.status).toBe(204)
    expect(track).toHaveBeenCalledTimes(2)
  })

  test('sendBeacon posts text/plain: still read', async () => {
    const res = await POST(req({ events: [page()] }, { 'content-type': 'text/plain;charset=UTF-8' }))
    expect(res.status).toBe(204)
    expect(track).toHaveBeenCalledTimes(1)
  })
})

describe('rate limit per IP', () => {
  const fromIp = (ip: string) => req({ events: [page()] }, { 'x-forwarded-for': `${ip}, 10.0.0.1` })

  test('over the limit in the window: 429 and nothing tracked', async () => {
    let t = NOW.getTime()
    const POST = createAnalyticsRoute({ analytics, events, getUserId: () => null, now: () => new Date(t), rateLimit: { max: 3, windowMs: 60_000 } })
    for (let i = 0; i < 3; i++) expect((await POST(fromIp('1.1.1.1'))).status).toBe(204)
    expect((await POST(fromIp('1.1.1.1'))).status).toBe(429)
    expect(track).toHaveBeenCalledTimes(3)
    // another address is not affected
    expect((await POST(fromIp('2.2.2.2'))).status).toBe(204)
    // the window passes
    t += 60_001
    expect((await POST(fromIp('1.1.1.1'))).status).toBe(204)
  })

  test('on by default: 60 a minute', async () => {
    const POST = createAnalyticsRoute({ analytics, events, getUserId: () => null, now: () => NOW })
    for (let i = 0; i < 60; i++) await POST(fromIp('3.3.3.3'))
    expect((await POST(fromIp('3.3.3.3'))).status).toBe(429)
  })

  test('can be turned off', async () => {
    const POST = createAnalyticsRoute({ analytics, events, getUserId: () => null, now: () => NOW, rateLimit: false })
    for (let i = 0; i < 70; i++) expect((await POST(fromIp('4.4.4.4'))).status).toBe(204)
  })
})

describe('body size in bytes', () => {
  const POST = createAnalyticsRoute({ analytics, events, getUserId: () => null, now: () => NOW, rateLimit: false })

  test('multi-byte text over 32 KB is refused even when under 32 K characters', async () => {
    // 12,000 × "€" = 12,000 characters but 36,000 bytes
    const res = await POST(req({ events: [page({ props: { path: '€'.repeat(12_000) } })] }))
    expect(res.status).toBe(413)
    expect(track).not.toHaveBeenCalled()
  })

  test('a streamed body with no declared size is cut off at the limit', async () => {
    let pulled = 0
    const chunk = new TextEncoder().encode('x'.repeat(8 * 1024))
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1
        if (pulled > 100) controller.close()
        else controller.enqueue(chunk)
      },
    })
    const res = await POST(new Request('http://localhost/api/analytics', { method: 'POST', body, duplex: 'half' } as RequestInit))
    expect(res.status).toBe(413)
    // stopped soon after 32 KB instead of reading all 800 KB
    expect(pulled).toBeLessThan(10)
  })
})

import { describe, expect, test, vi } from 'vitest'

vi.mock('next/server', () => ({ after: vi.fn((task: () => unknown) => void task()) }))
vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: (name: string) => ({ an_aid: { value: 'anon-1' }, an_sid: { value: 'sess-1' } })[name] })),
  headers: vi.fn(async () => new Headers({ 'user-agent': 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)' })),
}))

import { after } from 'next/server'
import { identifyAfter, requestContext, trackAfter } from './server.ts'

describe('requestContext', () => {
  test('reads the visitor and session cookies and the device', async () => {
    expect(await requestContext()).toEqual({ anonymousId: 'anon-1', sessionId: 'sess-1', device: 'tablet' })
  })
})

describe('trackAfter', () => {
  test('schedules track to run after the response, with the request context', async () => {
    const track = vi.fn(async () => {})
    trackAfter({ track } as never, 'quiz_submitted' as never, { quizId: 'q1' } as never, { userId: 'u1' })
    expect(after).toHaveBeenCalledTimes(1)
    await vi.waitFor(() => expect(track).toHaveBeenCalled())
    expect(track).toHaveBeenCalledWith('quiz_submitted', { quizId: 'q1' }, {
      anonymousId: 'anon-1', sessionId: 'sess-1', device: 'tablet', userId: 'u1',
    })
  })

  test('outside a request (no cookies), it still tracks', async () => {
    const { cookies } = await import('next/headers')
    vi.mocked(cookies).mockRejectedValueOnce(new Error('outside request scope'))
    const track = vi.fn(async () => {})
    trackAfter({ track } as never, 'x' as never, {} as never)
    await vi.waitFor(() => expect(track).toHaveBeenCalledWith('x', {}, {}))
  })
})

describe('identifyAfter', () => {
  test("links the request's visitor cookie to the user, after the response", async () => {
    const identify = vi.fn(async () => {})
    identifyAfter({ identify } as never, 'u1')
    await vi.waitFor(() => expect(identify).toHaveBeenCalledWith('anon-1', 'u1'))
  })
})

describe('outside Next (scripts, tests)', () => {
  test('after() throwing: the event is still tracked, nothing thrown', async () => {
    vi.mocked(after).mockImplementationOnce(() => {
      throw new Error('after was called outside a request scope')
    })
    const track = vi.fn(async () => {})
    expect(() => trackAfter({ track } as never, 'x' as never, {} as never)).not.toThrow()
    await vi.waitFor(() => expect(track).toHaveBeenCalled())
  })
})

describe('outside Next, a failing track', () => {
  test('is reported, not an unhandled rejection that would kill a script', async () => {
    vi.mocked(after).mockImplementationOnce(() => {
      throw new Error('after was called outside a request scope')
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    const track = vi.fn(async () => {
      throw new Error('Event "x" has wrong details')
    })
    trackAfter({ track } as never, 'x' as never, {} as never)
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringMatching(/\[analytics\].*wrong details/)))
    await new Promise((r) => setTimeout(r, 0))
    expect(unhandled).not.toHaveBeenCalled()
    process.off('unhandledRejection', unhandled)
    warn.mockRestore()
  })
})

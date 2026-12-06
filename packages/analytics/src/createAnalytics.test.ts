import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { createAnalytics, type CreateAnalyticsOptions } from './createAnalytics'
import { defineEvents } from './defineEvents'
import type { AnalyticsEvent, Destination } from './types'

const events = defineEvents({
  quiz_submitted: z.object({ quizId: z.string(), score: z.number() }),
  password_changed: z.object({}),
})

const NOW = new Date('2026-12-05T10:12:04Z')

function memory(): Destination & { received: AnalyticsEvent[] } {
  const received: AnalyticsEvent[] = []
  return { name: 'memory', received, send: async (batch) => void received.push(...batch) }
}

function setup(options: Partial<CreateAnalyticsOptions<typeof events>> = {}) {
  const dest = memory()
  const onError = vi.fn()
  const analytics = createAnalytics({
    app: 'quiz-app',
    events,
    destinations: [dest],
    onError,
    strict: false,
    now: () => NOW,
    newId: () => 'evt-1',
    ...options,
  })
  return { analytics, dest, onError }
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe('track', () => {
  test('builds the envelope and sends it', async () => {
    const { analytics, dest } = setup()
    await analytics.track('quiz_submitted', { quizId: 'q1', score: 7 }, { userId: 'u1', path: '/quizzes/q1', device: 'mobile' })
    expect(dest.received).toEqual([
      {
        id: 'evt-1',
        app: 'quiz-app',
        name: 'quiz_submitted',
        userId: 'u1',
        anonymousId: null,
        sessionId: null,
        occurredAt: NOW,
        path: '/quizzes/q1',
        device: 'mobile',
        props: { quizId: 'q1', score: 7 },
      },
    ])
  })

  test('drops details that are not in the definition (keeps personal data out)', async () => {
    const { analytics, dest } = setup()
    await analytics.track('quiz_submitted', { quizId: 'q1', score: 7, email: 'a@b.com' } as never)
    expect(dest.received[0].props).toEqual({ quizId: 'q1', score: 7 })
  })

  test('each event gets a fresh id and time by default', async () => {
    const dest = memory()
    const analytics = createAnalytics({ app: 'a', events, destinations: [dest], strict: false })
    await analytics.track('password_changed', {})
    await analytics.track('password_changed', {})
    const [a, b] = dest.received
    expect(a.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(a.id).not.toBe(b.id)
    expect(a.occurredAt).toBeInstanceOf(Date)
  })
})

describe('malformed events', () => {
  test('not strict: an unknown event is dropped and reported', async () => {
    const { analytics, dest, onError } = setup()
    await analytics.track('quiz_submited' as never, {} as never)
    expect(dest.received).toEqual([])
    expect(onError.mock.calls[0][0].message).toMatch(/unknown event "quiz_submited"/i)
  })

  test('not strict: wrong details are dropped and reported', async () => {
    const { analytics, dest, onError } = setup()
    await analytics.track('quiz_submitted', { quizId: 'q1' } as never)
    expect(dest.received).toEqual([])
    expect(onError.mock.calls[0][0].message).toMatch(/quiz_submitted[\s\S]*score/i)
  })

  test('strict: a malformed event throws so it is noticed while building', async () => {
    const { analytics, dest } = setup({ strict: true })
    await expect(analytics.track('quiz_submitted', { quizId: 'q1' } as never)).rejects.toThrow(/score/)
    await expect(analytics.track('nope' as never, {} as never)).rejects.toThrow(/unknown event/i)
    expect(dest.received).toEqual([])
  })

  test('strict by default outside production, not strict in production', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const dev = createAnalytics({ app: 'a', events, destinations: [], onError: vi.fn() })
    await expect(dev.track('nope' as never, {} as never)).rejects.toThrow()

    vi.stubEnv('NODE_ENV', 'production')
    const prod = createAnalytics({ app: 'a', events, destinations: [], onError: vi.fn() })
    await expect(prod.track('nope' as never, {} as never)).resolves.toBeUndefined()
  })
})

describe('on/off switch', () => {
  test('enabled: false sends nothing, even a malformed event', async () => {
    const { analytics, dest, onError } = setup({ enabled: false, strict: true })
    await analytics.track('quiz_submitted', { quizId: 'q1', score: 1 })
    await analytics.track('nope' as never, {} as never)
    expect(dest.received).toEqual([])
    expect(onError).not.toHaveBeenCalled()
  })

  test.each(['false', 'FALSE', '0', 'off', ' no '])('ANALYTICS_ENABLED=%s turns it off', async (value) => {
    vi.stubEnv('ANALYTICS_ENABLED', value)
    const { analytics, dest } = setup()
    await analytics.track('password_changed', {})
    expect(dest.received).toEqual([])
  })

  test.each([undefined, '', 'true', '1', 'yes'])('ANALYTICS_ENABLED=%s leaves it on', async (value) => {
    if (value !== undefined) vi.stubEnv('ANALYTICS_ENABLED', value)
    const { analytics, dest } = setup()
    await analytics.track('password_changed', {})
    expect(dest.received).toHaveLength(1)
  })
})

describe('destinations', () => {
  test('a failing destination is retried once, then reported; the others still get the event', async () => {
    const good = memory()
    const send = vi.fn().mockRejectedValue(new Error('db down'))
    const { analytics, onError } = setup({ destinations: [{ name: 'flaky', send }, good] })
    await expect(analytics.track('password_changed', {})).resolves.toBeUndefined()
    expect(send).toHaveBeenCalledTimes(2)
    expect(good.received).toHaveLength(1)
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError.mock.calls[0][0].message).toMatch(/flaky.*db down/)
    expect(onError.mock.calls[0][1]).toMatchObject({ destination: 'flaky', event: { name: 'password_changed' } })
  })

  test('a retry that succeeds is not reported', async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error('blip')).mockResolvedValue(undefined)
    const { analytics, onError } = setup({ destinations: [{ name: 'flaky', send }] })
    await analytics.track('password_changed', {})
    expect(send).toHaveBeenCalledTimes(2)
    expect(onError).not.toHaveBeenCalled()
  })

  test('a destination slower than the timeout is given up on, and track still resolves', async () => {
    vi.useFakeTimers()
    const hang: Destination = { name: 'slow', send: () => new Promise(() => {}) }
    const { analytics, onError } = setup({ destinations: [hang], timeoutMs: 2000 })
    const done = analytics.track('password_changed', {})
    await vi.advanceTimersByTimeAsync(4000)
    await expect(done).resolves.toBeUndefined()
    expect(onError.mock.calls.at(-1)?.[0].message).toMatch(/slow.*timed out after 2000 ms/)
  })

  test('the retry also gets the same event id, so a store can ignore the duplicate', async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error('blip')).mockResolvedValue(undefined)
    const { analytics } = setup({ destinations: [{ name: 'flaky', send }] })
    await analytics.track('password_changed', {})
    expect(send.mock.calls[0][0][0].id).toBe(send.mock.calls[1][0][0].id)
  })

  test('onError itself throwing never reaches the caller', async () => {
    const { analytics } = setup({
      destinations: [{ name: 'x', send: vi.fn().mockRejectedValue(new Error('no')) }],
      onError: () => {
        throw new Error('logger broke')
      },
    })
    await expect(analytics.track('password_changed', {})).resolves.toBeUndefined()
  })

  test('the default onError is console.warn', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const analytics = createAnalytics({
      app: 'a',
      events,
      strict: false,
      destinations: [{ name: 'x', send: vi.fn().mockRejectedValue(new Error('no')) }],
    })
    await analytics.track('password_changed', {})
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/\[analytics\]/), expect.anything())
    warn.mockRestore()
  })
})

beforeEach(() => vi.clearAllMocks())

describe('forwarded events (from the browser)', () => {
  test('keep the id and time they were given', async () => {
    const { analytics, dest } = setup()
    const at = new Date('2026-12-05T09:00:00Z')
    await analytics.track('password_changed', {}, { id: '5b0e8f2a-3c1d-4e5f-9a7b-1c2d3e4f5a6b', occurredAt: at })
    expect(dest.received[0]).toMatchObject({ id: '5b0e8f2a-3c1d-4e5f-9a7b-1c2d3e4f5a6b', occurredAt: at })
  })

  test('an id that is not a UUID is replaced', async () => {
    const { analytics, dest } = setup()
    await analytics.track('password_changed', {}, { id: "x'; drop table" })
    expect(dest.received[0].id).toBe('evt-1')
  })
})

describe('browser-allowed events', () => {
  test('browserEvent marks a definition; isBrowserEvent reads it', async () => {
    const { browserEvent, isBrowserEvent } = await import('./defineEvents')
    const defs = defineEvents({ page_viewed: browserEvent(z.object({ path: z.string() })), quiz_submitted: z.object({}) })
    expect(isBrowserEvent(defs, 'page_viewed')).toBe(true)
    expect(isBrowserEvent(defs, 'quiz_submitted')).toBe(false)
    expect(isBrowserEvent(defs, 'nope')).toBe(false)
    expect(isBrowserEvent(defs, 'constructor')).toBe(false)
  })
})

describe('identify', () => {
  test('sends the link to destinations that store links', async () => {
    const identify = vi.fn(async () => {})
    const { analytics } = setup({ destinations: [{ name: 'pg', send: async () => {}, identify }, memory()] })
    await analytics.identify('anon-1', 'u1')
    expect(identify).toHaveBeenCalledWith({ app: 'quiz-app', anonymousId: 'anon-1', userId: 'u1' })
  })

  test('missing either id, or turned off: nothing', async () => {
    const identify = vi.fn(async () => {})
    const { analytics } = setup({ destinations: [{ name: 'pg', send: async () => {}, identify }] })
    await analytics.identify(null, 'u1')
    await analytics.identify('anon-1', null)
    const off = setup({ enabled: false, destinations: [{ name: 'pg', send: async () => {}, identify }] })
    await off.analytics.identify('anon-1', 'u1')
    expect(identify).not.toHaveBeenCalled()
  })

  test('a failing link is retried, then reported, never thrown', async () => {
    const identify = vi.fn().mockRejectedValue(new Error('db down'))
    const { analytics, onError } = setup({ destinations: [{ name: 'pg', send: async () => {}, identify }] })
    await expect(analytics.identify('anon-1', 'u1')).resolves.toBeUndefined()
    expect(identify).toHaveBeenCalledTimes(2)
    expect(onError.mock.calls[0][0].message).toMatch(/pg.*db down/)
  })
})

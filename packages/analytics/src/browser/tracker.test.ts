import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createBrowserTracker, newUuid, type TrackerDeps } from './tracker.ts'

function deps(overrides: Partial<TrackerDeps> = {}) {
  const store = new Map<string, string>()
  const jar = new Map<string, { value: string; maxAge: number }>()
  let n = 0
  const d = {
    storage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
    cookies: { get: (k: string) => jar.get(k)?.value ?? null, set: (k: string, value: string, maxAge: number) => void jar.set(k, { value, maxAge }) },
    beacon: vi.fn(() => true),
    fetch: vi.fn(async () => new Response(null, { status: 204 })),
    now: () => new Date('2026-12-05T10:00:00Z'),
    newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
    currentPath: () => '/quizzes',
    ...overrides,
  }
  return { d: d as TrackerDeps, store, jar }
}

const sent = (call: unknown[]) => JSON.parse((call[1] as RequestInit).body as string).events

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createBrowserTracker', () => {
  test('queues events with their own id, time and path; sends them every 5 s', async () => {
    const { d } = deps()
    const t = createBrowserTracker({}, d)
    t.start()
    t.track('page_viewed', { path: '/quizzes' })
    expect(d.fetch).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(5000)
    expect(d.fetch).toHaveBeenCalledTimes(1)
    const [url, init] = vi.mocked(d.fetch).mock.calls[0]
    expect(url).toBe('/api/analytics')
    expect(init).toMatchObject({ method: 'POST', keepalive: true })
    expect(sent(vi.mocked(d.fetch).mock.calls[0])).toEqual([
      { id: '00000000-0000-4000-8000-000000000003', name: 'page_viewed', props: { path: '/quizzes' }, occurredAt: '2026-12-05T10:00:00.000Z', path: '/quizzes' },
    ])
    t.stop()
  })

  test('sends straight away once 10 are waiting', async () => {
    const { d } = deps()
    const t = createBrowserTracker({}, d)
    for (let i = 0; i < 10; i++) t.track('clicked_thing', {})
    await vi.advanceTimersByTimeAsync(0)
    expect(d.fetch).toHaveBeenCalledTimes(1)
    expect(sent(vi.mocked(d.fetch).mock.calls[0])).toHaveLength(10)
  })

  test('sets the visitor cookie (1 year) once and renews the session cookie (30 min)', () => {
    const { d, jar } = deps()
    const t = createBrowserTracker({}, d)
    t.track('a_b', {})
    const visitor = jar.get('an_aid')
    t.track('a_b', {})
    expect(jar.get('an_aid')).toEqual(visitor)
    expect(visitor?.maxAge).toBe(31_536_000)
    expect(jar.get('an_sid')?.maxAge).toBe(1800)
  })

  test('failed send: events stay queued (and in storage) and go next time', async () => {
    const { d, store } = deps({ fetch: vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(new Response(null, { status: 204 })) })
    const t = createBrowserTracker({}, d)
    t.track('a_b', {})
    await t.flush()
    expect(JSON.parse(store.get('analytics:queue')!)).toHaveLength(1)
    await t.flush()
    expect(JSON.parse(store.get('analytics:queue')!)).toEqual([])
    expect(sent(vi.mocked(d.fetch).mock.calls[0])[0].id).toBe(sent(vi.mocked(d.fetch).mock.calls[1])[0].id)
  })

  test('a 5xx keeps the events; a 4xx drops them (resending would fail the same way)', async () => {
    const f = vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(new Response(null, { status: 400 }))
    const { d, store } = deps({ fetch: f })
    const t = createBrowserTracker({}, d)
    t.track('a_b', {})
    await t.flush()
    expect(JSON.parse(store.get('analytics:queue')!)).toHaveLength(1)
    await t.flush()
    expect(JSON.parse(store.get('analytics:queue')!)).toHaveLength(0)
  })

  test('events left from a previous page load are sent after start', async () => {
    const { d, store } = deps()
    store.set('analytics:queue', JSON.stringify([{ id: 'x1', name: 'a_b', props: {}, occurredAt: '2026-12-05T09:00:00Z', path: '/' }]))
    createBrowserTracker({}, d).start()
    await vi.advanceTimersByTimeAsync(5000)
    expect(sent(vi.mocked(d.fetch).mock.calls[0])[0].id).toBe('x1')
  })

  test('corrupt stored queue is ignored', () => {
    const { d, store } = deps()
    store.set('analytics:queue', '{not json')
    expect(() => createBrowserTracker({}, d).start()).not.toThrow()
  })

  test('the queue holds at most 100; the oldest are dropped', async () => {
    const { d, store } = deps({ fetch: vi.fn().mockRejectedValue(new Error('offline')) })
    const t = createBrowserTracker({ maxBatch: 1000 }, d)
    for (let i = 0; i < 105; i++) t.track('a_b', { i })
    const queue = JSON.parse(store.get('analytics:queue')!)
    expect(queue).toHaveLength(100)
    expect(queue[0].props).toEqual({ i: 5 })
  })

  test('leaving the page sends with sendBeacon', async () => {
    const { d, store } = deps()
    const t = createBrowserTracker({}, d)
    t.track('a_b', {})
    t.flushOnLeave()
    expect(d.beacon).toHaveBeenCalledTimes(1)
    expect(vi.mocked(d.beacon).mock.calls[0][0]).toBe('/api/analytics')
    expect(JSON.parse(store.get('analytics:queue')!)).toEqual([])
  })

  test('sendBeacon refused: the events stay for next time', () => {
    const { d, store } = deps({ beacon: vi.fn(() => false) })
    const t = createBrowserTracker({}, d)
    t.track('a_b', {})
    t.flushOnLeave()
    expect(JSON.parse(store.get('analytics:queue')!)).toHaveLength(1)
  })

  test('storage unavailable (private mode): still works in memory', async () => {
    const { d } = deps({ storage: { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } } })
    const t = createBrowserTracker({}, d)
    t.track('a_b', {})
    await t.flush()
    expect(d.fetch).toHaveBeenCalledTimes(1)
  })

  test('only one send at a time', async () => {
    let release!: () => void
    const f = vi.fn(() => new Promise<Response>((r) => { release = () => r(new Response(null, { status: 204 })) }))
    const { d } = deps({ fetch: f })
    const t = createBrowserTracker({}, d)
    t.track('a_b', {})
    const first = t.flush()
    await t.flush()
    expect(f).toHaveBeenCalledTimes(1)
    release()
    await first
  })
})

describe('newUuid', () => {
  const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

  test('uses crypto.randomUUID when the page has it', () => {
    const c = { randomUUID: () => 'from-random-uuid', getRandomValues: vi.fn() }
    expect(newUuid(c as never)).toBe('from-random-uuid')
    expect(c.getRandomValues).not.toHaveBeenCalled()
  })

  test('falls back to getRandomValues on plain-http pages (no randomUUID)', () => {
    const c = { getRandomValues: (a: Uint8Array) => globalThis.crypto.getRandomValues(a) }
    const a = newUuid(c as never)
    const b = newUuid(c as never)
    expect(a).toMatch(V4)
    expect(b).toMatch(V4)
    expect(a).not.toBe(b)
  })
})

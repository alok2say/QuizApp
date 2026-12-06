import { describe, expect, test, vi } from 'vitest'
import { createAnalyticsReader, decodeCursor, encodeCursor } from './reader.ts'

const row = (id: string, at: string, userId: string | null = 'u1') => ({
  id,
  app: 'quiz-app',
  name: 'page_viewed',
  user_id: userId,
  anonymous_id: 'anon-1',
  session_id: null,
  occurred_at: new Date(at),
  path: '/x',
  device: 'mobile',
  props: { path: '/x' },
  before_signup: userId === null,
})

function reader(rows: unknown[] = []) {
  const query = vi.fn().mockResolvedValue({ rows })
  return { query, r: createAnalyticsReader({ app: 'quiz-app', pool: { query } as never }) }
}

describe('cursor', () => {
  test('round-trips time and id', () => {
    const at = new Date('2026-12-05T10:00:00.123Z')
    expect(decodeCursor(encodeCursor(at, '5b0e8f2a-3c1d-4e5f-9a7b-1c2d3e4f5a6b'))).toEqual({ at, id: '5b0e8f2a-3c1d-4e5f-9a7b-1c2d3e4f5a6b' })
  })
  test('a tampered cursor is refused', () => {
    expect(() => decodeCursor('not-a-cursor')).toThrow(/cursor/i)
    expect(() => decodeCursor(Buffer.from('2026-12-05|nope').toString('base64url'))).toThrow(/cursor/i)
  })
})

describe('getUserEvents', () => {
  test('one user, in this app, newest first; includes linked visits from before sign-up', async () => {
    const { r, query } = reader()
    await r.getUserEvents('u1')
    const [sql, params] = query.mock.calls[0]
    expect(sql).toMatch(/e\.app = \$1/)
    expect(sql).toMatch(/e\.user_id = \$2/)
    // before sign-up: nobody logged in, same browser, and before it was first linked
    expect(sql).toMatch(/e\.user_id is null and exists[\s\S]*analytics\.identities[\s\S]*e\.occurred_at <= i\.first_linked_at/)
    // shared browser: a visit belongs to the nearest link after it, so another
    // person's link in between claims it
    expect(sql).toMatch(/not exists \(\s*select 1 from analytics\.identities o[\s\S]*o\.user_id <> \$2[\s\S]*o\.first_linked_at >= e\.occurred_at and o\.first_linked_at < i\.first_linked_at/)
    expect(sql).toMatch(/order by e\.occurred_at desc, e\.id desc/)
    expect(params.slice(0, 2)).toEqual(['quiz-app', 'u1'])
  })

  test('maps rows to events, marks before-sign-up ones', async () => {
    const { r } = reader([row('e2', '2026-12-05T10:00:00Z'), row('e1', '2026-12-05T09:00:00Z', null)])
    const { events } = await r.getUserEvents('u1')
    expect(events[0]).toEqual({
      id: 'e2', app: 'quiz-app', name: 'page_viewed', userId: 'u1', anonymousId: 'anon-1', sessionId: null,
      occurredAt: new Date('2026-12-05T10:00:00Z'), path: '/x', device: 'mobile', props: { path: '/x' }, beforeSignup: false,
    })
    expect(events[1].beforeSignup).toBe(true)
  })

  test('asks for one extra row to know if there is another page', async () => {
    const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
    const rows = [row(id(3), '2026-12-05T10:00:00Z'), row(id(2), '2026-12-05T09:00:00Z'), row(id(1), '2026-12-05T08:00:00Z')]
    const { r, query } = reader(rows)
    const page = await r.getUserEvents('u1', { limit: 2 })
    expect(query.mock.calls[0][1].at(-1)).toBe(3)
    expect(page.events.map((e) => e.id)).toEqual([id(3), id(2)])
    expect(decodeCursor(page.nextCursor!)).toEqual({ at: new Date('2026-12-05T09:00:00Z'), id: id(2) })
  })

  test('last page: no cursor', async () => {
    const { r } = reader([row('e1', '2026-12-05T08:00:00Z')])
    expect((await r.getUserEvents('u1', { limit: 2 })).nextCursor).toBeNull()
  })

  test('filters and cursor become parameters, never SQL text', async () => {
    const { r, query } = reader()
    const cursor = encodeCursor(new Date('2026-12-05T09:00:00Z'), '5b0e8f2a-3c1d-4e5f-9a7b-1c2d3e4f5a6b')
    await r.getUserEvents('u1', {
      from: new Date('2026-12-01T00:00:00Z'),
      to: new Date('2026-12-06T00:00:00Z'),
      names: ["quiz_submitted'; drop table x;--"],
      cursor,
    })
    const [sql, params] = query.mock.calls[0]
    expect(sql).not.toContain('drop table')
    expect(params).toEqual([
      'quiz-app', 'u1', new Date('2026-12-01T00:00:00Z'), new Date('2026-12-06T00:00:00Z'),
      ["quiz_submitted'; drop table x;--"], new Date('2026-12-05T09:00:00Z'), '5b0e8f2a-3c1d-4e5f-9a7b-1c2d3e4f5a6b', 51,
    ])
  })

  test('limit: default 50, at most 200, at least 1', async () => {
    const { r, query } = reader()
    await r.getUserEvents('u1', { limit: 5000 })
    await r.getUserEvents('u1', { limit: 0 })
    expect(query.mock.calls.map((c) => c[1].at(-1))).toEqual([201, 2])
  })
})

describe('getUserSummary', () => {
  test('totals, active days, counts per event, and before-sign-up count', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({
        rows: [{ first_seen: new Date('2026-12-01T08:00:00Z'), last_seen: new Date('2026-12-05T10:00:00Z'), total: 12, active_days: 3, before_signup: 2 }],
      })
      .mockResolvedValueOnce({ rows: [{ name: 'page_viewed', n: 8 }, { name: 'quiz_submitted', n: 4 }] })
    const r = createAnalyticsReader({ app: 'quiz-app', pool: { query } as never })
    expect(await r.getUserSummary('u1')).toEqual({
      firstSeen: new Date('2026-12-01T08:00:00Z'),
      lastSeen: new Date('2026-12-05T10:00:00Z'),
      totalEvents: 12,
      activeDays: 3,
      beforeSignupEvents: 2,
      countsByName: { page_viewed: 8, quiz_submitted: 4 },
    })
    expect(query.mock.calls[0][0]).toMatch(/count\(distinct \(e\.occurred_at at time zone \$3\)::date\)/)
    expect(query.mock.calls[0][1]).toEqual(['quiz-app', 'u1', 'UTC'])
  })

  test('no events: empty summary', async () => {
    const query = vi.fn().mockResolvedValueOnce({ rows: [{ first_seen: null, last_seen: null, total: 0, active_days: 0, before_signup: 0 }] }).mockResolvedValueOnce({ rows: [] })
    const r = createAnalyticsReader({ app: 'quiz-app', pool: { query } as never, timeZone: 'Asia/Kolkata' })
    expect(await r.getUserSummary('u1')).toEqual({ firstSeen: null, lastSeen: null, totalEvents: 0, activeDays: 0, beforeSignupEvents: 0, countsByName: {} })
    expect(query.mock.calls[0][1][2]).toBe('Asia/Kolkata')
  })
})

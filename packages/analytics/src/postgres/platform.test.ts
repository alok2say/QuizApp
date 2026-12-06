import { describe, expect, test, vi } from 'vitest'
import { createAnalyticsReader } from './reader.ts'
import { MIGRATIONS } from './migrations.ts'

const NOW = new Date('2026-12-06T10:00:00Z')
const FROM = new Date('2026-11-29T10:00:00Z')

function reader(...results: unknown[]) {
  const query = vi.fn()
  for (const r of results) {
    if (r instanceof Error) query.mockRejectedValueOnce(r)
    else query.mockResolvedValueOnce(r)
  }
  return { query, r: createAnalyticsReader({ app: 'quiz-app', pool: { query } as never, timeZone: 'Asia/Kolkata' }) }
}

describe('getPlatformStats', () => {
  test('DAU since local midnight, MAU over 30 days, visitors as distinct browsers', async () => {
    const { r, query } = reader({ rows: [{ dau: 4, mau: 11, visitors_total: 40, visitors_30d: 25, first_event_at: new Date('2026-12-05T14:19:25Z') }] })
    expect(await r.getPlatformStats(NOW)).toEqual({ dau: 4, mau: 11, visitorsTotal: 40, visitors30d: 25, firstEventAt: new Date('2026-12-05T14:19:25Z') })
    const [sql, params] = query.mock.calls[0]
    expect(sql).toMatch(/count\(distinct e\.user_id\) filter \(where e\.occurred_at >= date_trunc\('day', \$2::timestamptz at time zone \$3\) at time zone \$3\)/)
    expect(sql).toMatch(/count\(distinct e\.anonymous_id\)/)
    expect(params).toEqual(['quiz-app', NOW, 'Asia/Kolkata', new Date('2026-11-06T10:00:00Z')])
  })

  test('no events yet: zeros', async () => {
    const { r } = reader({ rows: [{ dau: 0, mau: 0, visitors_total: 0, visitors_30d: 0, first_event_at: null }] })
    expect(await r.getPlatformStats(NOW)).toEqual({ dau: 0, mau: 0, visitorsTotal: 0, visitors30d: 0, firstEventAt: null })
  })
})

describe('countEvents', () => {
  test('counts per event name in a window', async () => {
    const { r, query } = reader({ rows: [{ name: 'quiz_started', n: 9 }, { name: 'quiz_submitted', n: 6 }] })
    expect(await r.countEvents({ from: FROM, to: NOW })).toEqual({ quiz_started: 9, quiz_submitted: 6 })
    expect(query.mock.calls[0][1]).toEqual(['quiz-app', FROM, NOW])
  })
})

describe('topValues', () => {
  test('most common values of one detail, as parameters', async () => {
    const { r, query } = reader({ rows: [{ value: 'q1', n: 5 }, { value: 'q2', n: 2 }] })
    expect(await r.topValues({ name: 'quiz_started', key: 'quizId', from: FROM, to: NOW, limit: 3 })).toEqual([
      { value: 'q1', count: 5 },
      { value: 'q2', count: 2 },
    ])
    const [sql, params] = query.mock.calls[0]
    expect(sql).toMatch(/e\.props ->> \$3/)
    expect(sql).not.toContain('quizId')
    expect(params).toEqual(['quiz-app', 'quiz_started', 'quizId', FROM, NOW, 3])
  })
})

describe('sumValues', () => {
  test('count of events and sums of numeric details', async () => {
    const { r, query } = reader({ rows: [{ n: 6, sums: [21, 60] }] })
    expect(await r.sumValues({ name: 'quiz_submitted', keys: ['score', 'maxScore'], from: FROM, to: NOW })).toEqual({
      count: 6,
      sums: { score: 21, maxScore: 60 },
    })
    const [sql, params] = query.mock.calls[0]
    // non-numeric values are skipped, not a crash
    expect(sql).toMatch(/jsonb_typeof\(e\.props -> k\) = 'number'/)
    expect(params).toEqual(['quiz-app', 'quiz_submitted', ['score', 'maxScore'], FROM, NOW])
  })

  test('no events: zeros', async () => {
    const { r } = reader({ rows: [{ n: 0, sums: [null, null] }] })
    expect(await r.sumValues({ name: 'quiz_submitted', keys: ['score', 'maxScore'], from: FROM, to: NOW })).toEqual({
      count: 0,
      sums: { score: 0, maxScore: 0 },
    })
  })
})

describe('getHealth', () => {
  test('readable: last event time and no pending migrations', async () => {
    const { r } = reader({ rows: [{ last: new Date('2026-12-06T09:57:00Z') }] }, { rows: MIGRATIONS.map((m) => ({ id: m.id })) })
    expect(await r.getHealth()).toEqual({ readable: true, lastEventAt: new Date('2026-12-06T09:57:00Z'), pendingMigrations: [] })
  })

  test('migrations not yet applied are listed', async () => {
    const { r } = reader({ rows: [{ last: null }] }, { rows: [] })
    expect(await r.getHealth()).toEqual({ readable: true, lastEventAt: null, pendingMigrations: MIGRATIONS.map((m) => m.id) })
  })

  test('tables missing or database down: not readable, with the reason, never thrown', async () => {
    const { r } = reader(new Error('relation "analytics.events" does not exist'))
    expect(await r.getHealth()).toEqual({ readable: false, error: 'relation "analytics.events" does not exist' })
  })
})

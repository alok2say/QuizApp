import { afterEach, describe, expect, test, vi } from 'vitest'
import { postgresDestination } from './postgres.ts'
import type { AnalyticsEvent } from '../types.ts'

const event = (id: string): AnalyticsEvent => ({
  id,
  app: 'quiz-app',
  name: 'quiz_submitted',
  userId: 'u1',
  anonymousId: null,
  sessionId: 's1',
  occurredAt: new Date('2026-12-05T10:12:04Z'),
  path: '/q',
  device: 'mobile',
  props: { score: 7 },
})

afterEach(() => vi.unstubAllEnvs())

describe('postgresDestination', () => {
  test('inserts into analytics.events and ignores an id it already has', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [] })
    await postgresDestination({ pool: { query } as never }).send([event('e1')])
    const [sql, params] = query.mock.calls[0]
    expect(sql).toMatch(/insert into analytics\.events \(id, app, name, user_id, anonymous_id, session_id, occurred_at, path, device, props\)/)
    expect(sql).toMatch(/on conflict \(id\) do nothing/)
    expect(params).toEqual(['e1', 'quiz-app', 'quiz_submitted', 'u1', null, 's1', new Date('2026-12-05T10:12:04Z'), '/q', 'mobile', '{"score":7}'])
  })

  test('several events go in one statement', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [] })
    await postgresDestination({ pool: { query } as never }).send([event('e1'), event('e2')])
    expect(query).toHaveBeenCalledTimes(1)
    expect(query.mock.calls[0][0]).toMatch(/\(\$1, .*\$10\), \(\$11, .*\$20\)/)
    expect(query.mock.calls[0][1]).toHaveLength(20)
  })

  test('an empty list sends nothing', async () => {
    const query = vi.fn()
    await postgresDestination({ pool: { query } as never }).send([])
    expect(query).not.toHaveBeenCalled()
  })

  test('no database configured: send fails (reported by track), creating it does not', async () => {
    vi.stubEnv('ANALYTICS_DATABASE_URL', '')
    vi.stubEnv('DATABASE_URL', '')
    const destination = postgresDestination()
    await expect(destination.send([event('e1')])).rejects.toThrow(/ANALYTICS_DATABASE_URL or DATABASE_URL/)
  })
})

describe('postgresDestination.identify', () => {
  test('stores the link once', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [] })
    await postgresDestination({ pool: { query } as never }).identify!({ app: 'quiz-app', anonymousId: 'a1', userId: 'u1' })
    expect(query).toHaveBeenCalledWith(
      'insert into analytics.identities (app, anonymous_id, user_id) values ($1, $2, $3) on conflict do nothing',
      ['quiz-app', 'a1', 'u1'],
    )
  })
})

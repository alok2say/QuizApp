import type pg from 'pg'
import { createPool } from '../postgres/pool.ts'
import type { Destination } from '../types.ts'

const COLUMNS = ['id', 'app', 'name', 'user_id', 'anonymous_id', 'session_id', 'occurred_at', 'path', 'device', 'props']

type Queryable = Pick<pg.Pool, 'query'>

// Stores events in analytics.events (create it with `npx analytics migrate`).
// pool: an existing pg pool; otherwise one is opened on first use from
// ANALYTICS_DATABASE_URL or DATABASE_URL.
export function postgresDestination({ pool }: { pool?: Queryable } = {}): Destination {
  let own: Queryable | undefined = pool

  return {
    name: 'postgres',
    async send(events) {
      if (events.length === 0) return
      own ??= createPool()

      const params: unknown[] = []
      const rows = events.map((e) => {
        params.push(e.id, e.app, e.name, e.userId, e.anonymousId, e.sessionId, e.occurredAt, e.path, e.device, JSON.stringify(e.props))
        const start = params.length - COLUMNS.length
        return `(${COLUMNS.map((_, i) => `$${start + i + 1}`).join(', ')})`
      })

      // a retried event has the same id, so it is stored once
      await own.query(
        `insert into analytics.events (${COLUMNS.join(', ')}) values ${rows.join(', ')} on conflict (id) do nothing`,
        params,
      )
    },
    async identify({ app, anonymousId, userId }) {
      own ??= createPool()
      await own.query(
        'insert into analytics.identities (app, anonymous_id, user_id) values ($1, $2, $3) on conflict do nothing',
        [app, anonymousId, userId],
      )
    },
  }
}

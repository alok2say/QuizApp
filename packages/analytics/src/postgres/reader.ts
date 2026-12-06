import type pg from 'pg'
import type { AnalyticsEvent, Device } from '../types.ts'
import { createPool } from './pool.ts'
import { MIGRATIONS } from './migrations.ts'

export type UserEvent = AnalyticsEvent & {
  // recorded while nobody was logged in, in a browser later linked to this
  // user: likely theirs, not certain (shared computers)
  beforeSignup: boolean
}

export type UserEventsOptions = {
  from?: Date // inclusive
  to?: Date // exclusive
  names?: string[]
  limit?: number // default 50, max 200
  cursor?: string | null // nextCursor from the previous page
}

export type UserSummary = {
  firstSeen: Date | null
  lastSeen: Date | null
  totalEvents: number
  activeDays: number
  beforeSignupEvents: number
  countsByName: Record<string, number>
}

export type PlatformStats = {
  dau: number // logged-in users active since local midnight
  mau: number // logged-in users active in the last 30 days
  visitorsTotal: number // distinct browsers ever (anonymous id)
  visitors30d: number
  firstEventAt: Date | null
}

export type Window = { from: Date; to: Date } // from inclusive, to exclusive

export type AnalyticsHealth =
  | { readable: true; lastEventAt: Date | null; pendingMigrations: string[] }
  | { readable: false; error: string }

export type AnalyticsReader = {
  getUserEvents(userId: string, options?: UserEventsOptions): Promise<{ events: UserEvent[]; nextCursor: string | null }>
  getUserSummary(userId: string): Promise<UserSummary>
  getPlatformStats(now?: Date): Promise<PlatformStats>
  countEvents(window: Window): Promise<Record<string, number>>
  topValues(options: Window & { name: string; key: string; limit?: number }): Promise<{ value: string; count: number }[]>
  sumValues(options: Window & { name: string; keys: string[] }): Promise<{ count: number; sums: Record<string, number> }>
  // never throws: a broken analytics store is reported, not raised
  getHealth(): Promise<AnalyticsHealth>
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A page boundary: the time and id of the last row shown, so a page stays
// right even while new events arrive
export function encodeCursor(at: Date, id: string): string {
  return Buffer.from(`${at.toISOString()}|${id}`).toString('base64url')
}

export function decodeCursor(cursor: string): { at: Date; id: string } {
  const [iso, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|')
  const at = new Date(iso)
  if (!iso || Number.isNaN(at.getTime()) || !id || !UUID.test(id)) throw new Error('Invalid analytics cursor')
  return { at, id }
}

// This user's events ($2), plus visits from before sign-up: nobody logged in,
// a browser linked to this user, and earlier than that link was first made.
// On a shared browser a visit belongs to the nearest link after it, so a
// visit followed by someone else's link (before this user's) is theirs.
const BELONGS_TO_USER = `
  e.app = $1 and (
    e.user_id = $2
    or (e.user_id is null and exists (
      select 1 from analytics.identities i
      where i.app = e.app and i.user_id = $2 and i.anonymous_id = e.anonymous_id
        and e.occurred_at <= i.first_linked_at
        and not exists (
          select 1 from analytics.identities o
          where o.app = e.app and o.anonymous_id = e.anonymous_id and o.user_id <> $2
            and o.first_linked_at >= e.occurred_at and o.first_linked_at < i.first_linked_at
        )
    ))
  )`

type Row = {
  id: string
  app: string
  name: string
  user_id: string | null
  anonymous_id: string | null
  session_id: string | null
  occurred_at: Date
  path: string | null
  device: Device | null
  props: Record<string, unknown>
  before_signup: boolean
}

const toEvent = (r: Row): UserEvent => ({
  id: r.id,
  app: r.app,
  name: r.name,
  userId: r.user_id,
  anonymousId: r.anonymous_id,
  sessionId: r.session_id,
  occurredAt: r.occurred_at,
  path: r.path,
  device: r.device,
  props: r.props,
  beforeSignup: r.before_signup,
})

// Read-side API for one app's analytics. timeZone decides what counts as a
// day for activeDays (default UTC).
export function createAnalyticsReader({
  app,
  pool,
  timeZone = 'UTC',
}: {
  app: string
  pool?: Pick<pg.Pool, 'query'>
  timeZone?: string
}): AnalyticsReader {
  let db = pool
  const q = () => (db ??= createPool())

  return {
    async getUserEvents(userId, { from, to, names, limit = 50, cursor } = {}) {
      const size = Math.min(Math.max(Math.trunc(limit) || 1, 1), 200)
      const after = cursor ? decodeCursor(cursor) : null
      const { rows } = await q().query<Row>(
        `select e.id, e.app, e.name, e.user_id, e.anonymous_id, e.session_id, e.occurred_at, e.path, e.device, e.props,
                (e.user_id is null) as before_signup
         from analytics.events e
         where ${BELONGS_TO_USER}
           and ($3::timestamptz is null or e.occurred_at >= $3)
           and ($4::timestamptz is null or e.occurred_at < $4)
           and ($5::text[] is null or e.name = any($5))
           and ($6::timestamptz is null or (e.occurred_at, e.id) < ($6, $7::uuid))
         order by e.occurred_at desc, e.id desc
         limit $8`,
        [app, userId, from ?? null, to ?? null, names?.length ? names : null, after?.at ?? null, after?.id ?? null, size + 1],
      )
      const page = rows.slice(0, size).map(toEvent)
      const last = page.at(-1)
      return { events: page, nextCursor: rows.length > size && last ? encodeCursor(last.occurredAt, last.id) : null }
    },

    async getUserSummary(userId) {
      const [totals, byName] = await Promise.all([
        q().query<{ first_seen: Date | null; last_seen: Date | null; total: number; active_days: number; before_signup: number }>(
          `select min(e.occurred_at) as first_seen, max(e.occurred_at) as last_seen, count(*)::int as total,
                  count(distinct (e.occurred_at at time zone $3)::date)::int as active_days,
                  count(*) filter (where e.user_id is null)::int as before_signup
           from analytics.events e where ${BELONGS_TO_USER}`,
          [app, userId, timeZone],
        ),
        q().query<{ name: string; n: number }>(
          `select e.name, count(*)::int as n from analytics.events e where ${BELONGS_TO_USER} group by e.name order by n desc`,
          [app, userId],
        ),
      ])
      const t = totals.rows[0]
      return {
        firstSeen: t?.first_seen ?? null,
        lastSeen: t?.last_seen ?? null,
        totalEvents: t?.total ?? 0,
        activeDays: t?.active_days ?? 0,
        beforeSignupEvents: t?.before_signup ?? 0,
        countsByName: Object.fromEntries(byName.rows.map((r) => [r.name, r.n])),
      }
    },

    async getPlatformStats(now = new Date()) {
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      const { rows } = await q().query<{ dau: number; mau: number; visitors_total: number; visitors_30d: number; first_event_at: Date | null }>(
        `select
           count(distinct e.user_id) filter (where e.occurred_at >= date_trunc('day', $2::timestamptz at time zone $3) at time zone $3)::int as dau,
           count(distinct e.user_id) filter (where e.occurred_at >= $4)::int as mau,
           count(distinct e.anonymous_id)::int as visitors_total,
           count(distinct e.anonymous_id) filter (where e.occurred_at >= $4)::int as visitors_30d,
           min(e.occurred_at) as first_event_at
         from analytics.events e
         where e.app = $1 and e.occurred_at <= $2`,
        [app, now, timeZone, monthAgo],
      )
      const r = rows[0]
      return {
        dau: r?.dau ?? 0,
        mau: r?.mau ?? 0,
        visitorsTotal: r?.visitors_total ?? 0,
        visitors30d: r?.visitors_30d ?? 0,
        firstEventAt: r?.first_event_at ?? null,
      }
    },

    async countEvents({ from, to }) {
      const { rows } = await q().query<{ name: string; n: number }>(
        `select e.name, count(*)::int as n from analytics.events e
         where e.app = $1 and e.occurred_at >= $2 and e.occurred_at < $3 group by e.name`,
        [app, from, to],
      )
      return Object.fromEntries(rows.map((r) => [r.name, r.n]))
    },

    async topValues({ name, key, from, to, limit = 5 }) {
      const { rows } = await q().query<{ value: string; n: number }>(
        `select e.props ->> $3 as value, count(*)::int as n from analytics.events e
         where e.app = $1 and e.name = $2 and e.props ? $3 and e.occurred_at >= $4 and e.occurred_at < $5
         group by 1 order by n desc, value limit $6`,
        [app, name, key, from, to, limit],
      )
      return rows.map((r) => ({ value: r.value, count: r.n }))
    },

    async sumValues({ name, keys, from, to }) {
      const { rows } = await q().query<{ n: number; sums: (number | null)[] }>(
        `with w as (
           select e.props from analytics.events e
           where e.app = $1 and e.name = $2 and e.occurred_at >= $4 and e.occurred_at < $5
         )
         select (select count(*)::int from w) as n,
                array(
                  select (select sum(case when jsonb_typeof(e.props -> k) = 'number' then (e.props ->> k)::numeric end)::float8 from w e)
                  from unnest($3::text[]) with ordinality as t(k, ord) order by ord
                ) as sums`,
        [app, name, keys, from, to],
      )
      const r = rows[0]
      return { count: r?.n ?? 0, sums: Object.fromEntries(keys.map((k, i) => [k, Number(r?.sums?.[i] ?? 0)])) }
    },

    async getHealth() {
      try {
        const last = await q().query<{ last: Date | null }>(
          'select max(e.received_at) as last from analytics.events e where e.app = $1',
          [app],
        )
        const applied = await q().query<{ id: string }>('select id from analytics.schema_migrations')
        const done = new Set(applied.rows.map((r) => r.id))
        return {
          readable: true as const,
          lastEventAt: last.rows[0]?.last ?? null,
          pendingMigrations: MIGRATIONS.map((m) => m.id).filter((id) => !done.has(id)),
        }
      } catch (error) {
        return { readable: false as const, error: error instanceof Error ? error.message : String(error) }
      }
    },
  }
}

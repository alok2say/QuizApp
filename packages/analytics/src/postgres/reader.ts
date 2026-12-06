import type pg from 'pg'
import type { AnalyticsEvent, Device } from '../types.ts'
import { createPool } from './pool.ts'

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

export type AnalyticsReader = {
  getUserEvents(userId: string, options?: UserEventsOptions): Promise<{ events: UserEvent[]; nextCursor: string | null }>
  getUserSummary(userId: string): Promise<UserSummary>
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
// a browser linked to this user, and earlier than that link was first made
const BELONGS_TO_USER = `
  e.app = $1 and (
    e.user_id = $2
    or (e.user_id is null and exists (
      select 1 from analytics.identities i
      where i.app = e.app and i.user_id = $2 and i.anonymous_id = e.anonymous_id
        and e.occurred_at <= i.first_linked_at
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
  }
}

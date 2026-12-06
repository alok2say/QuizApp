import { events } from '@/lib/analytics/events'

// Groups for the event-type filter; every single event name works too
export const EVENT_GROUPS = {
  signup: ['signup_completed', 'signup_failed'],
  login: ['login_succeeded', 'login_failed'],
  quiz: ['quiz_started', 'quiz_resumed', 'quiz_submitted', 'leaderboard_viewed'],
  library: ['library_doc_opened', 'pdf_opened', 'pdf_progress', 'pdf_closed', 'pdf_load_failed'],
  profile: ['profile_updated', 'password_changed', 'password_change_failed'],
  pages: ['page_viewed'],
} as const

export const RANGES = { '7d': 7, '30d': 30, '90d': 90, all: null } as const
export type Range = keyof typeof RANGES

export type ActivityFilters = {
  type: string // 'all', a group, or an event name
  range: Range
  names: string[] | undefined
  from: Date | undefined
  cursor: string | null
}

type Params = Record<string, string | string[] | undefined>
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

// The page's query string → reader options. Anything unknown falls back to the default.
export function parseActivityFilters(params: Params, now = new Date()): ActivityFilters {
  const rawType = first(params.type) ?? 'all'
  // Object.hasOwn, not `in`: `in` also matches built-ins like constructor or toString
  const type = rawType === 'all' || Object.hasOwn(EVENT_GROUPS, rawType) || Object.hasOwn(events, rawType) ? rawType : 'all'
  const rawRange = first(params.range) ?? '30d'
  const range: Range = Object.hasOwn(RANGES, rawRange) ? (rawRange as Range) : '30d'
  const days = RANGES[range]

  return {
    type,
    range,
    names: type === 'all' ? undefined : Object.hasOwn(EVENT_GROUPS, type) ? [...EVENT_GROUPS[type as keyof typeof EVENT_GROUPS]] : [type],
    from: days === null ? undefined : new Date(now.getTime() - days * 24 * 60 * 60 * 1000),
    cursor: first(params.cursor) ?? null,
  }
}

// The page address for a set of filters; defaults are left out
export function activityHref(userId: string, { type, range, cursor }: { type: string; range: Range; cursor?: string | null }): string {
  const query = new URLSearchParams()
  if (type !== 'all') query.set('type', type)
  if (range !== '30d') query.set('range', range)
  if (cursor) query.set('cursor', cursor)
  const qs = query.toString()
  return `/admin/users/${encodeURIComponent(userId)}/activity${qs ? `?${qs}` : ''}`
}

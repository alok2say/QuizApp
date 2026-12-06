import type { AnalyticsHealth } from '@alok2say/analytics'

// Counts, usage and the summary change slowly, so the admin home keeps them
// this long; the health checks run on every load
export const STATS_TTL_MS = 180_000

// Pure rules for the admin home: health colours and the executive summary
export type HealthStatus = 'ok' | 'warn' | 'down'
export type HealthCheck = { name: string; status: HealthStatus; detail: string }

const SLOW_MS = 500
const QUIET_MS = 24 * 60 * 60 * 1000

export function databaseCheck(result: { ok: true; ms: number } | { ok: false }): HealthCheck {
  if (!result.ok) return { name: 'Database', status: 'down', detail: 'Not answering' }
  return result.ms < SLOW_MS
    ? { name: 'Database', status: 'ok', detail: `Answers in ${result.ms} ms` }
    : { name: 'Database', status: 'warn', detail: `Slow: ${result.ms} ms` }
}

export function analyticsChecks(health: AnalyticsHealth, now: Date): [HealthCheck, HealthCheck] {
  if (!health.readable) {
    return [
      { name: 'Analytics', status: 'down', detail: "Can't read the analytics tables" },
      { name: 'Analytics schema', status: 'warn', detail: "Can't check" },
    ]
  }
  const age = health.lastEventAt ? now.getTime() - health.lastEventAt.getTime() : null
  const events: HealthCheck =
    age === null
      ? { name: 'Analytics', status: 'warn', detail: 'No events yet' }
      : { name: 'Analytics', status: age < QUIET_MS ? 'ok' : 'warn', detail: `Last event ${formatAgo(age)}` }
  const n = health.pendingMigrations.length
  const schema: HealthCheck =
    n === 0
      ? { name: 'Analytics schema', status: 'ok', detail: 'Up to date' }
      : { name: 'Analytics schema', status: 'warn', detail: `${n} migration${n === 1 ? '' : 's'} waiting: run npx analytics migrate` }
  return [events, schema]
}

export function formatAgo(ms: number): string {
  const min = Math.floor(ms / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.floor(h / 24)
  return `${d} day${d === 1 ? '' : 's'} ago`
}

export function trend(current: number, previous: number): string {
  if (current > previous) return `↑ from ${previous}`
  if (current < previous) return `↓ from ${previous}`
  return 'same as the week before'
}

type Top = { value: string; count: number }

// One week of numbers, from the analytics reader
export type WeekStats = {
  counts: Record<string, number>
  signupMethods: Top[] // signup_completed by method
  scores: { count: number; sums: { score: number; maxScore: number } } // quiz_submitted
  topQuiz: Top | null // quiz_started by quizId
  topDoc: Top | null // library_doc_opened by slug
  loginRefusals: Top[] // login_failed by reason
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const pct = (part: number, whole: number) => `${Math.round((part / whole) * 100)}%`

// Short sentences, by fixed rules, for this week against the one before
export function buildExecutiveSummary(current: WeekStats, previous: WeekStats, quizTitles: Map<string, string>): string[] {
  const c = (name: string) => current.counts[name] ?? 0
  const p = (name: string) => previous.counts[name] ?? 0
  const lines: string[] = []

  const signups = c('signup_completed')
  if (signups === 0) {
    lines.push(`No sign-ups this week (${p('signup_completed')} the week before).`)
  } else {
    const by = (method: string) => current.signupMethods.find((m) => m.value === method)?.count ?? 0
    const parts = [by('code') && `${by('code')} with an access code`, by('open') && `${by('open')} with email`].filter(Boolean)
    lines.push(`${plural(signups, 'sign-up')} (${trend(signups, p('signup_completed'))})${parts.length ? `: ${parts.join(', ')}` : ''}.`)
  }

  const started = c('quiz_started')
  const submitted = c('quiz_submitted')
  if (started === 0 && submitted === 0) {
    lines.push('No quiz activity this week.')
  } else {
    const completion = started > 0 ? ` (${pct(Math.min(submitted, started), started)} completion)` : ''
    const { score, maxScore } = current.scores.sums
    const average = maxScore > 0 ? `; average score ${pct(score, maxScore)}` : ''
    lines.push(`${plural(started, 'quiz', 'quizzes')} started (${trend(started, p('quiz_started'))}), ${submitted} submitted${completion}${average}.`)
  }

  const most = [
    current.topQuiz && `Most taken: ${quizTitles.get(current.topQuiz.value) ?? `quiz ${current.topQuiz.value}`} (${current.topQuiz.count}).`,
    current.topDoc && `Most read: ${current.topDoc.value} (${current.topDoc.count}).`,
  ].filter(Boolean)
  if (most.length) lines.push(most.join(' '))

  const refused = c('login_failed')
  const limited = current.loginRefusals.find((r) => r.value === 'rate_limited')?.count ?? 0
  if (refused === 0) lines.push('No refused logins.')
  else {
    const flag = limited >= 3 ? ' Worth a look.' : ''
    lines.push(`${plural(refused, 'refused login')}, ${limited === 0 ? 'none' : limited} rate-limited.${flag}`)
  }
  return lines
}

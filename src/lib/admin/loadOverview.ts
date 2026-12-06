import type { PlatformStats, Window } from '@alok2say/analytics'
import { prisma } from '@/lib/prisma'
import { createTtlCache } from '@/lib/cache/ttlCache'
import { analyticsReader } from '@/lib/analytics/reader'
import { quizTitles } from '@/lib/admin/users'
import { analyticsChecks, buildExecutiveSummary, databaseCheck, STATS_TTL_MS, type HealthCheck, type WeekStats } from './overview'

export { STATS_TTL_MS }

export type AdminOverview = {
  // null when the database doesn't answer
  cards: { quizzes: number; codesUsed: number; codesTotal: number; users: number; usersNew7d: number } | null
  health: HealthCheck[]
  // null when analytics can't be read
  platform: PlatformStats | null
  summary: string[] | null
  // when the cards, usage and summary shown were read (the oldest of them);
  // null when none of them is shown
  statsAsOf: Date | null
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

async function pingDatabase(): Promise<{ ok: true; ms: number } | { ok: false }> {
  const start = performance.now()
  try {
    await prisma.$queryRaw`select 1`
    return { ok: true, ms: Math.round(performance.now() - start) }
  } catch {
    return { ok: false }
  }
}

async function weekStats(window: Window): Promise<WeekStats> {
  const [counts, signupMethods, scores, topQuiz, topDoc, loginRefusals] = await Promise.all([
    analyticsReader.countEvents(window),
    analyticsReader.topValues({ ...window, name: 'signup_completed', key: 'method' }),
    analyticsReader.sumValues({ ...window, name: 'quiz_submitted', keys: ['score', 'maxScore'] }),
    analyticsReader.topValues({ ...window, name: 'quiz_started', key: 'quizId', limit: 1 }),
    analyticsReader.topValues({ ...window, name: 'library_doc_opened', key: 'slug', limit: 1 }),
    analyticsReader.topValues({ ...window, name: 'login_failed', key: 'reason' }),
  ])
  return {
    counts,
    signupMethods,
    scores: { count: scores.count, sums: { score: scores.sums.score ?? 0, maxScore: scores.sums.maxScore ?? 0 } },
    topQuiz: topQuiz[0] ?? null,
    topDoc: topDoc[0] ?? null,
    loginRefusals,
  }
}

type Cards = NonNullable<AdminOverview['cards']>

async function countCards(now: Date): Promise<Cards> {
  const [quizzes, codesUsed, codesTotal, users, usersNew7d] = await Promise.all([
    prisma.quiz.count(),
    prisma.accessCode.count({ where: { claimedByUserId: { not: null } } }),
    prisma.accessCode.count(),
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: new Date(now.getTime() - WEEK_MS) } } }),
  ])
  return { quizzes, codesUsed, codesTotal, users, usersNew7d }
}

async function readSummary(now: Date, dbPing: ReturnType<typeof pingDatabase>): Promise<string[]> {
  const current = { from: new Date(now.getTime() - WEEK_MS), to: now }
  const previous = { from: new Date(now.getTime() - 2 * WEEK_MS), to: current.from }
  const [thisWeek, lastWeek] = await Promise.all([weekStats(current), weekStats(previous)])
  const db = await dbPing
  const titles = db.ok && thisWeek.topQuiz ? await quizTitles([thisWeek.topQuiz.value]).catch(() => new Map()) : new Map()
  return buildExecutiveSummary(thisWeek, lastWeek, titles)
}

// Everything the admin home shows. Each part fails on its own: a down
// database or analytics store turns its check red, the rest shows.
// Health is checked on every load; the counts and the analytics numbers
// come from memory for STATS_TTL_MS. What's read runs at the same time:
// the database side alongside the analytics side, the platform numbers
// alongside both weeks. A failed part is shown as unavailable and isn't
// kept, so the next load tries it again.
export function createAdminOverviewLoader({ statsTtlMs = STATS_TTL_MS } = {}) {
  const cardsCache = createTtlCache<Cards>(statsTtlMs)
  const platformCache = createTtlCache<PlatformStats>(statsTtlMs)
  const summaryCache = createTtlCache<string[]>(statsTtlMs)

  async function load(now = new Date()): Promise<AdminOverview> {
    const dbPing = pingDatabase()
    // started with the ping, not after it; not shown if the ping fails
    const cards = cardsCache.get(now, () => countCards(now)).catch(() => null)

    const analytics = analyticsReader.getHealth().then(async (health) => {
      // an unreadable store isn't queried
      if (!health.readable) return { health, platform: null, summary: null }
      const [platform, summary] = await Promise.all([
        platformCache.get(now, () => analyticsReader.getPlatformStats(now)).catch(() => null),
        summaryCache.get(now, () => readSummary(now, dbPing)).catch(() => null),
      ])
      return { health, platform, summary }
    })

    const [db, cached, { health: analyticsHealth, platform, summary }] = await Promise.all([dbPing, cards, analytics])
    const shownCards = db.ok ? cached : null
    const times = [shownCards?.at, platform?.at, summary?.at].filter((t): t is Date => t !== undefined)

    return {
      cards: shownCards?.value ?? null,
      health: [databaseCheck(db), ...analyticsChecks(analyticsHealth, now)],
      platform: platform?.value ?? null,
      summary: summary?.value ?? null,
      statsAsOf: times.length ? new Date(Math.min(...times.map((t) => t.getTime()))) : null,
    }
  }

  // Whether load() would take every number from memory, so the page can
  // render at once; otherwise it shows a skeleton while they're read
  function statsFresh(now = new Date()): boolean {
    return cardsCache.isFresh(now) && platformCache.isFresh(now) && summaryCache.isFresh(now)
  }

  // "Refresh now": forget every cached number, so the next load reads them all
  function forget() {
    cardsCache.clear()
    platformCache.clear()
    summaryCache.clear()
  }

  return { load, statsFresh, forget }
}

// The one the admin page uses: its memory lives as long as the server process
const adminOverview = createAdminOverviewLoader()
export const loadAdminOverview = adminOverview.load
export const adminStatsFresh = adminOverview.statsFresh
export const forgetAdminStats = adminOverview.forget

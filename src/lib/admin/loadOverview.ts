import type { PlatformStats, Window } from '@alok2say/analytics'
import { prisma } from '@/lib/prisma'
import { analyticsReader } from '@/lib/analytics/reader'
import { quizTitles } from '@/lib/admin/users'
import { analyticsChecks, buildExecutiveSummary, databaseCheck, type HealthCheck, type WeekStats } from './overview'

export type AdminOverview = {
  // null when the database doesn't answer
  cards: { quizzes: number; codesUsed: number; codesTotal: number; users: number; usersNew7d: number } | null
  health: HealthCheck[]
  // null when analytics can't be read
  platform: PlatformStats | null
  summary: string[] | null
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

// Everything the admin home shows, computed on load. Each part fails on its
// own: a down database or analytics store turns its check red, the rest shows.
export async function loadAdminOverview(now = new Date()): Promise<AdminOverview> {
  const [db, analyticsHealth] = await Promise.all([pingDatabase(), analyticsReader.getHealth()])

  const cards = db.ok
    ? await Promise.all([
        prisma.quiz.count(),
        prisma.accessCode.count({ where: { claimedByUserId: { not: null } } }),
        prisma.accessCode.count(),
        prisma.user.count(),
        prisma.user.count({ where: { createdAt: { gte: new Date(now.getTime() - WEEK_MS) } } }),
      ])
        .then(([quizzes, codesUsed, codesTotal, users, usersNew7d]) => ({ quizzes, codesUsed, codesTotal, users, usersNew7d }))
        .catch(() => null)
    : null

  let platform: PlatformStats | null = null
  let summary: string[] | null = null
  if (analyticsHealth.readable) {
    const current = { from: new Date(now.getTime() - WEEK_MS), to: now }
    const previous = { from: new Date(now.getTime() - 2 * WEEK_MS), to: current.from }
    platform = await analyticsReader.getPlatformStats(now).catch(() => null)
    try {
      const [thisWeek, lastWeek] = await Promise.all([weekStats(current), weekStats(previous)])
      const titles = db.ok && thisWeek.topQuiz ? await quizTitles([thisWeek.topQuiz.value]).catch(() => new Map()) : new Map()
      summary = buildExecutiveSummary(thisWeek, lastWeek, titles)
    } catch {
      summary = null
    }
  }

  return { cards, health: [databaseCheck(db), ...analyticsChecks(analyticsHealth, now)], platform, summary }
}

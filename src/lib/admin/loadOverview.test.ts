import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
    quiz: { count: vi.fn(async () => 5) },
    accessCode: { count: vi.fn(async (args?: { where?: unknown }) => (args?.where ? 3 : 20)) },
    user: { count: vi.fn(async (args?: { where?: unknown }) => (args?.where ? 2 : 12)) },
  },
}))
vi.mock('@/lib/admin/users', () => ({ quizTitles: vi.fn(async () => new Map([['q1', 'Sample Quiz']])) }))
vi.mock('@/lib/analytics/reader', () => ({
  analyticsReader: {
    getHealth: vi.fn(),
    getPlatformStats: vi.fn(async () => ({ dau: 1, mau: 2, visitorsTotal: 2, visitors30d: 2, firstEventAt: new Date('2026-12-05T14:19:25Z') })),
    countEvents: vi.fn(async () => ({ quiz_started: 1, quiz_submitted: 1 })),
    topValues: vi.fn(async ({ key }: { key: string }) => (key === 'quizId' ? [{ value: 'q1', count: 1 }] : [])),
    sumValues: vi.fn(async () => ({ count: 1, sums: { score: 0, maxScore: 70 } })),
  },
}))

import { prisma } from '@/lib/prisma'
import { analyticsReader } from '@/lib/analytics/reader'
import { createAdminOverviewLoader, STATS_TTL_MS } from './loadOverview'

const NOW = new Date('2026-12-06T10:00:00Z')
const healthy = { readable: true as const, lastEventAt: new Date('2026-12-06T09:57:00Z'), pendingMigrations: [] }

const later = (ms: number) => new Date(NOW.getTime() + ms)

// a fresh cache per test, so one test's numbers never leak into the next
let loader: ReturnType<typeof createAdminOverviewLoader>
let loadAdminOverview: ReturnType<typeof createAdminOverviewLoader>['load']
beforeEach(() => {
  vi.clearAllMocks()
  loader = createAdminOverviewLoader()
  loadAdminOverview = loader.load
})

describe('loadAdminOverview', () => {
  test('everything up: cards, three green checks, numbers and summary', async () => {
    vi.mocked(analyticsReader.getHealth).mockResolvedValue(healthy)
    const o = await loadAdminOverview(NOW)
    expect(o.cards).toEqual({ quizzes: 5, codesUsed: 3, codesTotal: 20, users: 12, usersNew7d: 2 })
    expect(o.health.map((h) => [h.name, h.status])).toEqual([
      ['Database', 'ok'],
      ['Analytics', 'ok'],
      ['Analytics schema', 'ok'],
    ])
    expect(o.platform?.mau).toBe(2)
    expect(o.summary).toContain('Most taken: Sample Quiz (1).')
    // this week, then the week before
    const windows = vi.mocked(analyticsReader.countEvents).mock.calls.map((c) => c[0])
    expect(windows).toEqual([
      { from: new Date('2026-11-29T10:00:00Z'), to: NOW },
      { from: new Date('2026-11-22T10:00:00Z'), to: new Date('2026-11-29T10:00:00Z') },
    ])
  })

  test('database down: red, no card counts, the analytics part still shown', async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValueOnce(new Error('connection refused'))
    vi.mocked(analyticsReader.getHealth).mockResolvedValue(healthy)
    const o = await loadAdminOverview(NOW)
    expect(o.cards).toBeNull()
    expect(o.health[0]).toMatchObject({ name: 'Database', status: 'down' })
    expect(o.platform).not.toBeNull()
  })

  test('analytics unreadable: red, no numbers or summary, the rest still shown', async () => {
    vi.mocked(analyticsReader.getHealth).mockResolvedValue({ readable: false, error: 'no table' })
    const o = await loadAdminOverview(NOW)
    expect(o.health[1]).toMatchObject({ name: 'Analytics', status: 'down' })
    expect(o.platform).toBeNull()
    expect(o.summary).toBeNull()
    expect(o.cards).not.toBeNull()
    expect(analyticsReader.getPlatformStats).not.toHaveBeenCalled()
  })

  test('an analytics query failing after the health check: numbers left out, page still loads', async () => {
    vi.mocked(analyticsReader.getHealth).mockResolvedValue(healthy)
    vi.mocked(analyticsReader.countEvents).mockRejectedValueOnce(new Error('timeout'))
    const o = await loadAdminOverview(NOW)
    expect(o.summary).toBeNull()
    expect(o.cards).not.toBeNull()
  })

  test('counts, platform numbers and weekly numbers load together, not one after another', async () => {
    vi.clearAllMocks()
    vi.mocked(analyticsReader.getHealth).mockResolvedValue(healthy)
    // hold the database ping and the platform stats open
    let releasePing!: () => void
    vi.mocked(prisma.$queryRaw).mockImplementationOnce((() => new Promise((resolve) => { releasePing = () => resolve([{ '?column?': 1 }]) })) as never)
    let releasePlatform!: () => void
    vi.mocked(analyticsReader.getPlatformStats).mockImplementationOnce(
      () => new Promise((resolve) => { releasePlatform = () => resolve({ dau: 1, mau: 2, visitorsTotal: 2, visitors30d: 2, firstEventAt: NOW }) }),
    )
    const loading = loadAdminOverview(NOW)
    await new Promise((resolve) => setTimeout(resolve, 0))
    // neither waits for the ping, and the weekly numbers don't wait for the platform stats
    expect(prisma.quiz.count).toHaveBeenCalled()
    expect(analyticsReader.countEvents).toHaveBeenCalled()
    releasePing()
    releasePlatform()
    const o = await loading
    expect(o.cards).not.toBeNull()
    expect(o.platform?.mau).toBe(2)
    expect(o.summary).toContain('Most taken: Sample Quiz (1).')
  })
})

describe('loadAdminOverview caching', () => {
  test('numbers are kept for 3 minutes', () => {
    expect(STATS_TTL_MS).toBe(180_000)
  })

  test('within 3 minutes counts, usage and summary come from memory; health is checked every time', async () => {
    vi.mocked(analyticsReader.getHealth).mockResolvedValue(healthy)
    const first = await loadAdminOverview(NOW)
    const second = await loadAdminOverview(later(STATS_TTL_MS - 1))
    expect(second.cards).toEqual(first.cards)
    expect(second.summary).toEqual(first.summary)
    expect(second.statsAsOf).toEqual(NOW)
    expect(prisma.quiz.count).toHaveBeenCalledTimes(1)
    expect(analyticsReader.getPlatformStats).toHaveBeenCalledTimes(1)
    expect(analyticsReader.countEvents).toHaveBeenCalledTimes(2) // this week and last, once
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2)
    expect(analyticsReader.getHealth).toHaveBeenCalledTimes(2)
  })

  test('after 3 minutes everything is read again', async () => {
    vi.mocked(analyticsReader.getHealth).mockResolvedValue(healthy)
    await loadAdminOverview(NOW)
    const o = await loadAdminOverview(later(STATS_TTL_MS))
    expect(prisma.quiz.count).toHaveBeenCalledTimes(2)
    expect(analyticsReader.countEvents).toHaveBeenCalledTimes(4)
    expect(o.statsAsOf).toEqual(later(STATS_TTL_MS))
  })

  test('a part that failed is not kept: the next load tries it again', async () => {
    vi.mocked(analyticsReader.getHealth).mockResolvedValue(healthy)
    vi.mocked(prisma.quiz.count).mockRejectedValueOnce(new Error('timeout'))
    vi.mocked(analyticsReader.countEvents).mockRejectedValueOnce(new Error('timeout'))
    const first = await loadAdminOverview(NOW)
    expect(first.cards).toBeNull()
    expect(first.summary).toBeNull()
    const second = await loadAdminOverview(later(10_000))
    expect(second.cards).not.toBeNull()
    expect(second.summary).not.toBeNull()
  })

  test('database down: no counts, even ones still in memory', async () => {
    vi.mocked(analyticsReader.getHealth).mockResolvedValue(healthy)
    await loadAdminOverview(NOW)
    vi.mocked(prisma.$queryRaw).mockRejectedValueOnce(new Error('connection refused'))
    const o = await loadAdminOverview(later(10_000))
    expect(o.cards).toBeNull()
    expect(o.health[0]).toMatchObject({ name: 'Database', status: 'down' })
  })

  test('nothing shown, nothing dated: statsAsOf is null', async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValueOnce(new Error('connection refused'))
    vi.mocked(analyticsReader.getHealth).mockResolvedValue({ readable: false, error: 'no table' })
    expect((await loadAdminOverview(NOW)).statsAsOf).toBeNull()
  })

  test('usage and summary fail on their own: one failing still shows the other', async () => {
    vi.mocked(analyticsReader.getHealth).mockResolvedValue(healthy)
    vi.mocked(analyticsReader.getPlatformStats).mockRejectedValueOnce(new Error('timeout'))
    const o = await loadAdminOverview(NOW)
    expect(o.platform).toBeNull()
    expect(o.summary).toContain('Most taken: Sample Quiz (1).')
  })

  test('statsFresh: true only while every number the page shows is in memory', async () => {
    vi.mocked(analyticsReader.getHealth).mockResolvedValue(healthy)
    expect(loader.statsFresh(NOW)).toBe(false)
    await loadAdminOverview(NOW)
    expect(loader.statsFresh(later(STATS_TTL_MS - 1))).toBe(true)
    expect(loader.statsFresh(later(STATS_TTL_MS))).toBe(false)
  })

  test('statsFresh: a part that failed (so it is read again next time) means not fresh', async () => {
    vi.mocked(analyticsReader.getHealth).mockResolvedValue(healthy)
    vi.mocked(analyticsReader.getPlatformStats).mockRejectedValueOnce(new Error('timeout'))
    await loadAdminOverview(NOW)
    expect(loader.statsFresh(later(1))).toBe(false)
  })

  test('forget: everything is read again on the next load', async () => {
    vi.mocked(analyticsReader.getHealth).mockResolvedValue(healthy)
    await loadAdminOverview(NOW)
    loader.forget()
    expect(loader.statsFresh(later(1))).toBe(false)
    await loadAdminOverview(later(1))
    expect(prisma.quiz.count).toHaveBeenCalledTimes(2)
    expect(analyticsReader.getPlatformStats).toHaveBeenCalledTimes(2)
  })
})

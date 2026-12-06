import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/lib/admin/users', () => ({ getUserForAdmin: vi.fn(), quizTitles: vi.fn(async () => new Map([['q1', 'Sample Quiz']])) }))
vi.mock('@/lib/profile/history', () => ({ getQuizHistory: vi.fn(async () => []) }))
vi.mock('@/lib/analytics/reader', () => ({ analyticsReader: { getUserEvents: vi.fn(), getUserSummary: vi.fn(async () => ({})) } }))
vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
  redirect: vi.fn((to: string) => { throw new Error(`NEXT_REDIRECT ${to}`) }),
}))

import { getCurrentUser } from '@/lib/session'
import { getUserForAdmin } from '@/lib/admin/users'
import { analyticsReader } from '@/lib/analytics/reader'
import UserActivityPage from './page'

const admin = { id: 'a1', role: 'ADMIN' as const, email: 'admin@x.com' }
const target = { id: 'u1', email: 'asha@x.com', name: 'Asha', role: 'USER', createdAt: new Date('2026-12-01'), mobile: null, institution: null }
const open = (search: Record<string, string> = {}) =>
  UserActivityPage({ params: Promise.resolve({ id: 'u1' }), searchParams: Promise.resolve(search) })

const event = {
  id: '00000000-0000-4000-8000-000000000001', app: 'quiz-app', name: 'quiz_started', userId: 'u1', anonymousId: null,
  sessionId: null, occurredAt: new Date('2026-12-05T14:19:40Z'), path: null, device: 'desktop', props: { quizId: 'q1' }, beforeSignup: false,
}

describe('admin user activity page', () => {
  test('logged out → login; not an admin → 404', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null)
    await expect(open()).rejects.toThrow(/NEXT_REDIRECT \/login/)
    vi.mocked(getCurrentUser).mockResolvedValue({ ...admin, role: 'USER' })
    await expect(open()).rejects.toThrow('NEXT_NOT_FOUND')
    expect(analyticsReader.getUserEvents).not.toHaveBeenCalled()
  })

  test('unknown user → 404', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(admin)
    vi.mocked(getUserForAdmin).mockResolvedValue(null)
    await expect(open()).rejects.toThrow('NEXT_NOT_FOUND')
  })

  test('reads this user with the filters from the address; quiz ids become titles', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(admin)
    vi.mocked(getUserForAdmin).mockResolvedValue(target as never)
    vi.mocked(analyticsReader.getUserEvents).mockResolvedValue({ events: [event as never], nextCursor: null })
    const element = await open({ type: 'quiz', range: '7d' })
    const call = vi.mocked(analyticsReader.getUserEvents).mock.calls.find((c) => c[1]?.limit === 50)!
    expect(call[0]).toBe('u1')
    expect(call[1]).toMatchObject({ names: ['quiz_started', 'quiz_resumed', 'quiz_submitted', 'leaderboard_viewed'], cursor: null })
    expect(element.props.items[0]).toMatchObject({ label: 'Started Sample Quiz', at: '5 Dec 2026, 7:49 pm' })
  })

  test('library progress: all of the user\'s PDF events, a page at a time, summarised per document', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(admin)
    vi.mocked(getUserForAdmin).mockResolvedValue(target as never)
    const pdf = (name: string, props: object) => ({ ...event, name, props })
    vi.mocked(analyticsReader.getUserEvents).mockImplementation(async (_id, options) => {
      if (options?.names?.includes('pdf_closed')) {
        return options.cursor
          ? { events: [pdf('pdf_opened', { slug: 'cardio-algo', pageCount: 22 })] as never, nextCursor: null }
          : { events: [pdf('pdf_closed', { slug: 'cardiology-chap-2', pageCount: 8, furthestPage: 8, pagesViewed: 8, percent: 100, seconds: 300, status: 'completed' })] as never, nextCursor: 'c2' }
      }
      return { events: [], nextCursor: null }
    })
    const element = await open()
    const pdfCalls = vi.mocked(analyticsReader.getUserEvents).mock.calls.filter((c) => c[1]?.names?.includes('pdf_closed'))
    expect(pdfCalls.map((c) => [c[1]?.limit, c[1]?.cursor ?? null])).toEqual([[200, null], [200, 'c2']])
    expect(element.props.reading.map((r: { slug: string; status: string }) => [r.slug, r.status])).toEqual([
      ['cardiology-chap-2', 'completed'],
      ['cardio-algo', 'opened'],
    ])
  })

  test('a tampered cursor sends the admin back to the first page, filters kept', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(admin)
    vi.mocked(getUserForAdmin).mockResolvedValue(target as never)
    vi.mocked(analyticsReader.getUserEvents).mockRejectedValue(new Error('Invalid analytics cursor'))
    // exactly the first page: keeping the bad cursor would redirect forever
    await expect(open({ type: 'quiz', cursor: 'junk' })).rejects.toThrow(/^NEXT_REDIRECT \/admin\/users\/u1\/activity\?type=quiz$/)
  })

  test('the user lookup and every analytics read start together, not one after another', async () => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUser).mockResolvedValue(admin)
    let releaseUser!: () => void
    vi.mocked(getUserForAdmin).mockImplementationOnce(() => new Promise((resolve) => { releaseUser = () => resolve(target as never) }))
    vi.mocked(analyticsReader.getUserEvents).mockResolvedValue({ events: [], nextCursor: null })
    const loading = open()
    await new Promise((resolve) => setTimeout(resolve, 0))
    // the first page, the signup lookup and the PDF events
    expect(vi.mocked(analyticsReader.getUserEvents).mock.calls).toHaveLength(3)
    expect(analyticsReader.getUserSummary).toHaveBeenCalled()
    releaseUser()
    await expect(loading).resolves.toBeTruthy()
  })
})

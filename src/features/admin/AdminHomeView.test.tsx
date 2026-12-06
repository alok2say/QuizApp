import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/admin/refreshStats', () => ({ refreshAdminStats: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
import { AdminHomeStreamed, AdminHomeView } from './AdminHomeView'
import type { AdminOverview } from '@/lib/admin/loadOverview'

const overview: AdminOverview = {
  cards: { quizzes: 5, codesUsed: 3, codesTotal: 20, users: 12, usersNew7d: 2 },
  health: [
    { name: 'Database', status: 'ok', detail: 'Answers in 42 ms' },
    { name: 'Analytics', status: 'warn', detail: 'Last event 2 days ago' },
    { name: 'Analytics schema', status: 'ok', detail: 'Up to date' },
  ],
  platform: { dau: 4, mau: 11, visitorsTotal: 40, visitors30d: 25, firstEventAt: new Date('2026-12-05T14:19:25Z') },
  summary: ['3 sign-ups (↑ from 1): 2 with an access code, 1 with email.', 'No refused logins.'],
  statsAsOf: new Date('2026-12-05T14:19:25Z'),
}
const html = (o: AdminOverview = overview) => renderToStaticMarkup(<AdminHomeView overview={o} />)

describe('AdminHomeView', () => {
  test('three big links with live counts', () => {
    const out = html()
    expect(out).toMatch(/<a[^>]*href="\/admin\/quizzes"[\s\S]*?Manage Quizzes[\s\S]*?5 quizzes/)
    expect(out).toMatch(/<a[^>]*href="\/admin\/codes"[\s\S]*?Manage Codes[\s\S]*?3 of 20 used/)
    expect(out).toMatch(/<a[^>]*href="\/admin\/users"[\s\S]*?User Analytics[\s\S]*?12 registered users/)
  })

  test('health checks with their status in words, not only colour', () => {
    const out = html()
    expect(out).toContain('Database')
    expect(out).toContain('Answers in 42 ms')
    expect(out).toMatch(/Needs attention[\s\S]*Last event 2 days ago/)
  })

  test('usage numbers, with visitors explained as browsers', () => {
    const out = html()
    expect(out).toMatch(/DAU[\s\S]*?>4</)
    expect(out).toMatch(/MAU[\s\S]*?>11</)
    expect(out).toContain('36%')
    expect(out).toMatch(/12[\s\S]*\+2 this week/)
    expect(out).toMatch(/browsers, since 5 Dec 2026/)
  })

  test('the executive summary lines', () => {
    expect(html()).toContain('3 sign-ups (↑ from 1): 2 with an access code, 1 with email.')
  })

  test('database down and analytics unreadable: the page still renders and says so', () => {
    const out = html({ ...overview, cards: null, platform: null, summary: null })
    expect(out).toContain('Manage Quizzes')
    expect(out).toMatch(/count unavailable/i)
    expect(out).toMatch(/usage numbers are unavailable/i)
  })

  test('no MAU yet: no division by zero', () => {
    expect(html({ ...overview, platform: { ...overview.platform!, dau: 0, mau: 0 } })).toMatch(/DAU\/MAU[\s\S]*?>—</)
  })

  test('a Refresh now button right after the "Numbers from" line, inside the paragraph without a form', () => {
    expect(html()).not.toContain('<form')
    expect(html()).toMatch(/refreshed every 3 minutes\.[\s\S]{0,400}<button[^>]*type="button"[^>]*>[\s\S]*?Refresh now/)
  })

  test('says when the numbers were read and that they refresh every 3 minutes; nothing when none are shown', () => {
    expect(html()).toContain('Numbers from 7:49 pm, refreshed every 3 minutes.')
    expect(html({ ...overview, cards: null, platform: null, summary: null, statsAsOf: null })).not.toContain('Numbers from')
  })
})

describe('AdminHomeStreamed', () => {
  test('while the numbers are being read: the skeleton, not the page', () => {
    const out = renderToString(<AdminHomeStreamed overview={new Promise<AdminOverview>(() => {})} />)
    expect(out).toContain('role="status"')
    expect(out).toContain('Loading…')
    expect(out).not.toContain('Manage Quizzes')
  })
})

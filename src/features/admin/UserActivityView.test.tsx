import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { UserActivityView } from './UserActivityView'

const base = {
  user: { id: 'u1', email: 'asha@x.com', name: 'Asha R.', createdAt: new Date('2026-11-02T06:00:00Z'), institution: 'AIIMS' },
  signupMethod: 'code' as const,
  summary: { firstSeen: null, lastSeen: new Date('2026-12-05T14:19:41Z'), totalEvents: 8, activeDays: 1, beforeSignupEvents: 1, countsByName: { quiz_started: 2, quiz_submitted: 1 } },
  history: [{ quizId: 'q1', title: 'Sample Quiz', status: 'completed' as const, attempts: 1, bestScore: 0, lastAttemptedAt: new Date('2026-12-05T14:19:40Z') }],
  filters: { type: 'all', range: '30d' as const },
  items: [
    { id: 'e2', at: '5 Dec 2026, 7:49 pm', iso: '2026-12-05T14:19:40Z', label: 'Submitted Sample Quiz: 0/70 in 0:01', beforeSignup: false, device: 'desktop' },
    { id: 'e1', at: '5 Dec 2026, 7:49 pm', iso: '2026-12-05T14:19:25Z', label: 'Viewed /signup/code', beforeSignup: true, device: 'mobile' },
  ],
  olderHref: '/admin/users/u1/activity?cursor=c1',
}

describe('UserActivityView', () => {
  test('header, tiles, quiz progress and the activity list', () => {
    const out = renderToStaticMarkup(<UserActivityView {...base} />)
    expect(out).toContain('Asha R.')
    expect(out).toMatch(/asha@x\.com · joined 2 Nov 2026 · code sign-up · AIIMS/)
    expect(out).toContain('2 / 1')
    expect(out).toContain('Sample Quiz')
    expect(out).toContain('Submitted Sample Quiz: 0/70 in 0:01')
    expect(out).toContain('before sign-up (same browser)')
    expect(out).toContain('India time (IST)')
    expect(out).toContain('href="/admin/users/u1/activity?cursor=c1"')
  })

  test('the filters keep their choice; no older link on the last page; empty states', () => {
    const out = renderToStaticMarkup(
      <UserActivityView {...base} filters={{ type: 'quiz', range: '7d' }} items={[]} history={[]} olderHref={null} />,
    )
    expect(out).toMatch(/<option value="quiz" selected="">Quizzes<\/option>/)
    expect(out).toMatch(/<option value="7d" selected="">Last 7 days<\/option>/)
    expect(out).not.toContain('Load older')
    expect(out).toContain('Nothing recorded for these filters.')
    expect(out).toContain('No quiz attempts yet.')
  })
})

import { describe, expect, test } from 'vitest'
import { analyticsChecks, buildExecutiveSummary, databaseCheck, formatAgo, trend, type WeekStats } from './overview'

const NOW = new Date('2026-12-06T10:00:00Z')

describe('databaseCheck', () => {
  test('green under 500 ms, amber slower, red when it does not answer', () => {
    expect(databaseCheck({ ok: true, ms: 42 })).toEqual({ name: 'Database', status: 'ok', detail: 'Answers in 42 ms' })
    expect(databaseCheck({ ok: true, ms: 812 })).toEqual({ name: 'Database', status: 'warn', detail: 'Slow: 812 ms' })
    expect(databaseCheck({ ok: false })).toEqual({ name: 'Database', status: 'down', detail: 'Not answering' })
  })
})

describe('analyticsChecks', () => {
  test('recent event and nothing pending: both green', () => {
    expect(analyticsChecks({ readable: true, lastEventAt: new Date('2026-12-06T09:57:00Z'), pendingMigrations: [] }, NOW)).toEqual([
      { name: 'Analytics', status: 'ok', detail: 'Last event 3 min ago' },
      { name: 'Analytics schema', status: 'ok', detail: 'Up to date' },
    ])
  })
  test('no event for over a day, or none yet: amber', () => {
    expect(analyticsChecks({ readable: true, lastEventAt: new Date('2026-12-04T10:00:00Z'), pendingMigrations: [] }, NOW)[0]).toEqual({
      name: 'Analytics', status: 'warn', detail: 'Last event 2 days ago',
    })
    expect(analyticsChecks({ readable: true, lastEventAt: null, pendingMigrations: [] }, NOW)[0]).toMatchObject({ status: 'warn', detail: 'No events yet' })
  })
  test('migrations waiting: amber, with what to run', () => {
    expect(analyticsChecks({ readable: true, lastEventAt: NOW, pendingMigrations: ['002_x'] }, NOW)[1]).toEqual({
      name: 'Analytics schema', status: 'warn', detail: '1 migration waiting: run npx analytics migrate',
    })
  })
  test('tables unreadable: red, and the schema cannot be checked', () => {
    expect(analyticsChecks({ readable: false, error: 'boom' }, NOW)).toEqual([
      { name: 'Analytics', status: 'down', detail: "Can't read the analytics tables" },
      { name: 'Analytics schema', status: 'warn', detail: "Can't check" },
    ])
  })
})

describe('formatAgo', () => {
  test.each([
    [20_000, 'just now'],
    [3 * 60_000, '3 min ago'],
    [5 * 3600_000, '5 h ago'],
    [26 * 3600_000, '1 day ago'],
    [3 * 86400_000, '3 days ago'],
  ])('%i ms → %s', (ms, text) => expect(formatAgo(ms)).toBe(text))
})

describe('trend', () => {
  test('up, down, same', () => {
    expect(trend(3, 1)).toBe('↑ from 1')
    expect(trend(1, 3)).toBe('↓ from 3')
    expect(trend(2, 2)).toBe('same as the week before')
  })
})

const week = (over: Partial<WeekStats> = {}): WeekStats => ({
  counts: {},
  signupMethods: [],
  scores: { count: 0, sums: { score: 0, maxScore: 0 } },
  topQuiz: null,
  topDoc: null,
  loginRefusals: [],
  ...over,
})
const titles = new Map([['q1', 'Sample Quiz']])

describe('buildExecutiveSummary', () => {
  test('a busy week, compared with the one before', () => {
    const current = week({
      counts: { signup_completed: 3, quiz_started: 9, quiz_submitted: 6, login_failed: 2 },
      signupMethods: [{ value: 'code', count: 2 }, { value: 'open', count: 1 }],
      scores: { count: 6, sums: { score: 35, maxScore: 60 } },
      topQuiz: { value: 'q1', count: 5 },
      topDoc: { value: 'cardiology-chap-2', count: 4 },
      loginRefusals: [{ value: 'mismatch', count: 2 }],
    })
    const previous = week({ counts: { signup_completed: 1, quiz_started: 4 } })
    expect(buildExecutiveSummary(current, previous, titles)).toEqual([
      '3 sign-ups (↑ from 1): 2 with an access code, 1 with email.',
      '9 quizzes started (↑ from 4), 6 submitted (67% completion); average score 58%.',
      'Most taken: Sample Quiz (5). Most read: cardiology-chap-2 (4).',
      '2 refused logins, none rate-limited.',
    ])
  })

  test('a quiet week says so plainly', () => {
    expect(buildExecutiveSummary(week(), week({ counts: { signup_completed: 2 } }), titles)).toEqual([
      'No sign-ups this week (2 the week before).',
      'No quiz activity this week.',
      'No refused logins.',
    ])
  })

  test('many rate-limited logins are flagged', () => {
    const current = week({ counts: { login_failed: 5 }, loginRefusals: [{ value: 'rate_limited', count: 3 }, { value: 'mismatch', count: 2 }] })
    expect(buildExecutiveSummary(current, week(), titles).at(-1)).toBe('5 refused logins, 3 rate-limited. Worth a look.')
  })

  test('one of each reads in the singular; a deleted quiz shows its id', () => {
    const current = week({
      counts: { signup_completed: 1, quiz_started: 1, quiz_submitted: 1, login_failed: 1 },
      signupMethods: [{ value: 'code', count: 1 }],
      scores: { count: 1, sums: { score: 0, maxScore: 70 } },
      topQuiz: { value: 'gone', count: 1 },
      loginRefusals: [{ value: 'rate_limited', count: 1 }],
    })
    expect(buildExecutiveSummary(current, week(), titles)).toEqual([
      '1 sign-up (↑ from 0): 1 with an access code.',
      '1 quiz started (↑ from 0), 1 submitted (100% completion); average score 0%.',
      'Most taken: quiz gone (1).',
      '1 refused login, 1 rate-limited.',
    ])
  })
})

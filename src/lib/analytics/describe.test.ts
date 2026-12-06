import { describe, expect, test } from 'vitest'
import { describeEvent } from './describe'

const titles = new Map([['q1', 'Sample Quiz']])
const d = (name: string, props: Record<string, unknown> = {}, path: string | null = null) => describeEvent({ name, props, path }, titles)

describe('describeEvent', () => {
  test.each([
    [d('signup_completed', { method: 'code', ownPassword: true }), 'Signed up with an access code (chose own password)'],
    [d('signup_completed', { method: 'open' }), 'Signed up with email'],
    [d('signup_failed', { method: 'code', reason: 'code_used' }), 'Sign-up refused: code already used'],
    [d('login_succeeded', { method: 'email' }), 'Logged in with email'],
    [d('login_failed', { method: 'code', reason: 'rate_limited' }), 'Login refused (access code): too many attempts'],
    [d('quiz_started', { quizId: 'q1' }), 'Started Sample Quiz'],
    [d('quiz_resumed', { quizId: 'q1' }), 'Resumed Sample Quiz'],
    [d('quiz_submitted', { quizId: 'q1', score: 7, maxScore: 10, seconds: 412, trigger: 'timer' }), 'Submitted Sample Quiz: 7/10 in 6:52 (time ran out)'],
    [d('quiz_submitted', { quizId: 'q1', score: 0, maxScore: 70, seconds: 1, trigger: 'manual' }), 'Submitted Sample Quiz: 0/70 in 0:01'],
    [d('leaderboard_viewed', { quizId: 'q1' }), 'Viewed the Sample Quiz leaderboard'],
    [d('library_doc_opened', { slug: 'cardiology-chap-2' }), 'Opened cardiology-chap-2'],
    [d('profile_updated', { fields: ['mobile', 'institution'] }), 'Updated profile: phone number, institution'],
    [d('password_changed'), 'Changed password'],
    [d('password_change_failed', { reason: 'wrong_current' }), 'Password change refused: wrong current password'],
    [d('page_viewed', { path: '/quizzes' }, '/quizzes'), 'Viewed /quizzes'],
    [d('pdf_opened', { slug: 'cardiology-chap-2', pageCount: 8 }), 'Opened the PDF Cardiology, chapter 2 (8 pages)'],
    [d('pdf_progress', { slug: 'cardiology-chap-2', percent: 50, page: 4, pageCount: 8 }), 'Reached 50% of Cardiology, chapter 2 (page 4 of 8)'],
    [d('pdf_closed', { slug: 'cardiology-chap-2', pageCount: 8, furthestPage: 6, pagesViewed: 4, percent: 75, seconds: 240, status: 'in_progress' }), 'Read Cardiology, chapter 2 to page 6 of 8 (75%) in 4:00'],
    [d('pdf_closed', { slug: 'cardiology-chap-2', pageCount: 8, furthestPage: 8, pagesViewed: 8, percent: 100, seconds: 600, status: 'completed' }), 'Read Cardiology, chapter 2 to page 8 of 8 (100%) in 10:00, completed'],
    [d('pdf_load_failed', { slug: 'cardio-algo', kind: 'timeout' }), "Couldn't load the PDF Cardiology algorithms (timed out)"],
  ])('%s', (actual, expected) => expect(actual).toBe(expected))

  test('a quiz that no longer exists: its id is shown', () => {
    expect(d('quiz_started', { quizId: 'gone' })).toBe('Started quiz gone')
  })

  test('an event with no label yet: its name and details as they are', () => {
    expect(d('library_doc_downloaded', { slug: 'x' })).toBe('library_doc_downloaded {"slug":"x"}')
  })
})

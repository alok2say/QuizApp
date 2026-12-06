import { describe, expect, test } from 'vitest'
import { isBrowserEvent } from '@alok2say/analytics'
import { events } from './events'

describe('quiz app events', () => {
  test('only page_viewed may come from the browser', () => {
    expect(Object.keys(events).filter((name) => isBrowserEvent(events, name))).toEqual(['page_viewed'])
  })

  test('no detail is named like personal data', () => {
    const keys = Object.values(events).flatMap((schema) => Object.keys(schema.shape))
    // ownPassword is only a yes/no flag ("chose their own password"), not a password
    expect(keys.filter((k) => /email|name$|phone|mobile|password|\bip/i.test(k))).toEqual(['ownPassword'])
    expect(events.signup_completed.shape.ownPassword.unwrap().type).toBe('boolean')
  })

  test('quiz_submitted carries what the reports need', () => {
    expect(
      events.quiz_submitted.safeParse({ quizId: 'q', attemptId: 'a', score: 7, maxScore: 10, seconds: 412, trigger: 'timer' }).success,
    ).toBe(true)
  })

  test('profile_updated names fields, never values', () => {
    expect(events.profile_updated.safeParse({ fields: ['mobile'] }).success).toBe(true)
    expect(events.profile_updated.safeParse({ fields: ['+91 98765 43210'] }).success).toBe(false)
  })
})

describe('page_viewed path', () => {
  test('a query string or fragment is removed before storing', () => {
    expect(events.page_viewed.parse({ path: '/login?callbackUrl=%2Fquizzes&email=a@b.com' })).toEqual({ path: '/login' })
    expect(events.page_viewed.parse({ path: '/library/doc#page=3' })).toEqual({ path: '/library/doc' })
    expect(events.page_viewed.parse({ path: '/quizzes' })).toEqual({ path: '/quizzes' })
  })
})

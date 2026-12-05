import { describe, expect, test } from 'vitest'
import { createAnalytics, defineEvents, z } from './index'

// Checked by `tsc`: each @ts-expect-error line must really be a type error
describe('typed track', () => {
  test('wrong names and wrong details are compile errors', async () => {
    const events = defineEvents({ quiz_submitted: z.object({ quizId: z.string(), score: z.number() }) })
    const analytics = createAnalytics({ app: 'a', events, destinations: [], enabled: false })

    await analytics.track('quiz_submitted', { quizId: 'q1', score: 7 })
    // @ts-expect-error unknown event name
    await analytics.track('quiz_submited', { quizId: 'q1', score: 7 })
    // @ts-expect-error missing score
    await analytics.track('quiz_submitted', { quizId: 'q1' })
    // @ts-expect-error score must be a number
    await analytics.track('quiz_submitted', { quizId: 'q1', score: '7' })
    // @ts-expect-error device must be mobile | desktop | tablet
    await analytics.track('quiz_submitted', { quizId: 'q1', score: 7 }, { device: 'watch' })
    expect(true).toBe(true)
  })
})

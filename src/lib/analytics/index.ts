// Server only: the quiz app's analytics. Browser code uses
// '@alok2say/analytics/next-client' instead (it posts to /api/analytics).
import { consoleDestination, createAnalytics, postgresDestination, type EventContext } from '@alok2say/analytics'
import { identifyAfter, trackAfter } from '@alok2say/analytics/next'
import type { z } from 'zod'
import { events, type QuizEvents } from './events'

export { events }

export const analytics = createAnalytics({
  app: 'quiz-app',
  events,
  destinations:
    process.env.NODE_ENV === 'production' ? [postgresDestination()] : [postgresDestination(), consoleDestination()],
})

// Record a server event after the response is sent; never throws
export function record<N extends keyof QuizEvents & string>(
  name: N,
  props: z.input<QuizEvents[N]>,
  context?: EventContext,
): void {
  trackAfter(analytics, name, props, context)
}

// At sign-up and login: earlier anonymous visits now belong to this user
export function linkVisitor(userId: string): void {
  identifyAfter(analytics, userId)
}

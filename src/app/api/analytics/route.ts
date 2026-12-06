import { createAnalyticsRoute } from '@alok2say/analytics/next'
import { analytics, events } from '@/lib/analytics'
import { getCurrentUser } from '@/lib/session'

// Browser events (page views) arrive here from the tracker in the root layout.
// Only browserEvent(...) events are accepted; the user id comes from the session.
export const POST = createAnalyticsRoute({
  analytics,
  events,
  getUserId: async () => (await getCurrentUser())?.id ?? null,
})

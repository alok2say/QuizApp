import { createAnalyticsReader } from '@alok2say/analytics'
import { APP_TIME_ZONE } from '@/lib/format'

// Server only: reading analytics for the admin pages. Days count in IST.
export const analyticsReader = createAnalyticsReader({ app: 'quiz-app', timeZone: APP_TIME_ZONE })

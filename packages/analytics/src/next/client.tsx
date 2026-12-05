'use client'
// @alok2say/analytics/next-client — browser side for Next.js (App Router)
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { getBrowserTracker, type TrackerOptions } from '../browser/tracker.ts'

// Put once in the root layout. Starts the tab's tracker and records a
// page view on every navigation (App Router changes pages without a reload).
export function AnalyticsPageViews({ eventName = 'page_viewed', ...options }: TrackerOptions & { eventName?: string }) {
  const pathname = usePathname()

  useEffect(() => {
    const tracker = getBrowserTracker(options)
    tracker.start()
    return () => tracker.stop()
    // options are read once, when the tracker is first created
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (pathname) getBrowserTracker(options).track(eventName, { path: pathname })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, eventName])

  return null
}

// For other browser events (clicks etc.): const track = useTrack(); track('leaderboard_viewed', { quizId })
export function useTrack() {
  return getBrowserTracker().track
}

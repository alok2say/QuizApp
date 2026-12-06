// @alok2say/analytics/next — server helpers for Next.js (App Router)
import { cookies, headers } from 'next/headers'
import { after } from 'next/server'
import type { Analytics } from '../createAnalytics.ts'
import { ANONYMOUS_COOKIE, SESSION_COOKIE } from '../shared/ids.ts'
import { cleanId, deviceFromUserAgent } from '../shared/request.ts'
import type { EventContext, EventDefinitions } from '../types.ts'
import type { z } from 'zod'

export { createAnalyticsRoute, type AnalyticsRouteOptions } from './route.ts'

// The visitor, session and device of the current request (route handlers,
// server components, server actions). Empty outside a request.
export async function requestContext(): Promise<EventContext> {
  try {
    const [jar, head] = await Promise.all([cookies(), headers()])
    return {
      anonymousId: cleanId(jar.get(ANONYMOUS_COOKIE)?.value),
      sessionId: cleanId(jar.get(SESSION_COOKIE)?.value),
      device: deviceFromUserAgent(head.get('user-agent')),
    }
  } catch {
    return {}
  }
}

// Record a server event once the response has been sent, so the user never waits.
// The request's visitor/session/device are read now; context overrides them.
export function trackAfter<E extends EventDefinitions, N extends keyof E & string>(
  analytics: Analytics<E>,
  name: N,
  props: z.input<E[N]>,
  context: EventContext = {},
): void {
  const base = requestContext()
  runAfter(async () => {
    await analytics.track(name, props, { ...(await base), ...context })
  })
}

// Link this request's visitor cookie to the user (call at sign-up and login)
export function identifyAfter<E extends EventDefinitions>(analytics: Analytics<E>, userId: string): void {
  const base = requestContext()
  runAfter(async () => {
    await analytics.identify((await base).anonymousId, userId)
  })
}

// after() only works inside a Next request; elsewhere (scripts) run it now.
// Either way a failure (e.g. a strict-mode error in development) is reported,
// never left as an unhandled rejection that would kill a script.
function runAfter(task: () => Promise<void>): void {
  const safe = () =>
    task().catch((error: unknown) => {
      console.warn(`[analytics] ${error instanceof Error ? error.message : String(error)}`)
    })
  try {
    after(safe)
  } catch {
    void safe()
  }
}

import type { Analytics } from '../createAnalytics.ts'
import { isBrowserEvent } from '../defineEvents.ts'
import { ANONYMOUS_COOKIE, SESSION_COOKIE } from '../shared/ids.ts'
import { clampTime, cleanId, deviceFromUserAgent, readCookie, stripQuery } from '../shared/request.ts'
import type { EventDefinitions } from '../types.ts'

const MAX_BYTES = 32 * 1024
const MAX_EVENTS = 20

export type AnalyticsRouteOptions<E extends EventDefinitions> = {
  analytics: Analytics<E>
  events: E
  // the logged-in user's id from the app's own session; never trusted from the body
  getUserId: (request: Request) => Promise<string | null> | string | null
  now?: () => Date
}

type Incoming = { name: string; props: Record<string, unknown>; id?: unknown; occurredAt?: unknown; path?: unknown }

function isIncoming(item: unknown): item is Incoming {
  if (!item || typeof item !== 'object') return false
  const { name, props } = item as Record<string, unknown>
  return typeof name === 'string' && !!props && typeof props === 'object' && !Array.isArray(props)
}

// The endpoint the browser tracker posts to. Accepts only events marked with
// browserEvent(); who (user id) and what device come from the server side.
export function createAnalyticsRoute<E extends EventDefinitions>({
  analytics,
  events,
  getUserId,
  now = () => new Date(),
}: AnalyticsRouteOptions<E>) {
  return async function POST(request: Request): Promise<Response> {
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return new Response(null, { status: 413 })
    // sendBeacon posts text/plain, so read text and parse it ourselves
    const text = await request.text()
    if (text.length > MAX_BYTES) return new Response(null, { status: 413 })

    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      return new Response(null, { status: 400 })
    }
    const list = (body as { events?: unknown })?.events
    if (!Array.isArray(list)) return new Response(null, { status: 400 })
    if (list.length > MAX_EVENTS) return new Response(null, { status: 413 })

    let userId: string | null = null
    try {
      userId = (await getUserId(request)) ?? null
    } catch {
      // still record the event, just without a user
    }

    const cookie = request.headers.get('cookie')
    const shared = {
      userId,
      anonymousId: cleanId(readCookie(cookie, ANONYMOUS_COOKIE)),
      sessionId: cleanId(readCookie(cookie, SESSION_COOKIE)),
      device: deviceFromUserAgent(request.headers.get('user-agent')),
    }
    const at = now()

    await Promise.all(
      list.filter(isIncoming).filter((item) => isBrowserEvent(events, item.name)).map(async (item) => {
        try {
          await analytics.track(item.name as keyof E & string, item.props as never, {
            id: cleanId(item.id) ?? undefined,
            occurredAt: clampTime(item.occurredAt, at),
            ...shared,
            path: stripQuery(typeof item.path === 'string' ? item.path : null),
          })
        } catch {
          // strict mode throws on a malformed event; a browser can't fix that, so skip it
        }
      }),
    )
    return new Response(null, { status: 204 })
  }
}

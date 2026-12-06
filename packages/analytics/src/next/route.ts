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
  // requests per IP per window; default 60 a minute; false turns it off.
  // Kept in memory per server instance: it stops a runaway script, not a
  // determined attacker spread over many instances.
  rateLimit?: { max: number; windowMs: number } | false
  now?: () => Date
}

// Fixed-window counter per key, in memory
function windowLimiter({ max, windowMs }: { max: number; windowMs: number }) {
  const hits = new Map<string, { start: number; count: number }>()
  return (key: string, at: number): boolean => {
    if (hits.size > 10_000) {
      for (const [k, v] of hits) if (at - v.start >= windowMs) hits.delete(k)
    }
    const entry = hits.get(key)
    if (!entry || at - entry.start >= windowMs) {
      hits.set(key, { start: at, count: 1 })
      return true
    }
    entry.count += 1
    return entry.count <= max
  }
}

// Reads at most maxBytes; null if the body is bigger (stops reading there)
async function readCapped(request: Request, maxBytes: number): Promise<string | null> {
  if (!request.body) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel().catch(() => {})
      return null
    }
    chunks.push(value)
  }
  const all = new Uint8Array(size)
  let offset = 0
  for (const c of chunks) {
    all.set(c, offset)
    offset += c.byteLength
  }
  return new TextDecoder().decode(all)
}

const clientIp = (request: Request) =>
  request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip')?.trim() || 'unknown'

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
  rateLimit = { max: 60, windowMs: 60_000 },
  now = () => new Date(),
}: AnalyticsRouteOptions<E>) {
  const allow = rateLimit ? windowLimiter(rateLimit) : () => true

  return async function POST(request: Request): Promise<Response> {
    if (!allow(clientIp(request), now().getTime())) return new Response(null, { status: 429 })
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return new Response(null, { status: 413 })
    // sendBeacon posts text/plain, so read the bytes and parse them ourselves;
    // capped in bytes even when no content-length was sent
    const text = await readCapped(request, MAX_BYTES)
    if (text === null) return new Response(null, { status: 413 })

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

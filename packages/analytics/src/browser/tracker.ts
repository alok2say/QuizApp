// @alok2say/analytics/browser — store-and-forward queue for browser events.
// Events wait in the tab (and localStorage, so a reload doesn't lose them), go
// to the app's endpoint every few seconds, and by sendBeacon when the tab is left.
import { ANONYMOUS_COOKIE, ANONYMOUS_MAX_AGE_S, SESSION_COOKIE, SESSION_MAX_AGE_S } from '../shared/ids.ts'

export type QueuedEvent = { id: string; name: string; props: Record<string, unknown>; occurredAt: string; path: string | null }

export type TrackerOptions = {
  endpoint?: string // default /api/analytics
  flushIntervalMs?: number // default 5000
  maxBatch?: number // send straight away at this many; default 10
  maxQueue?: number // oldest dropped beyond this; default 100
}

export type TrackerDeps = {
  storage: { getItem(key: string): string | null; setItem(key: string, value: string): void }
  cookies: { get(name: string): string | null; set(name: string, value: string, maxAgeS: number): void }
  beacon: (url: string, body: string) => boolean
  fetch: (url: string, init: RequestInit) => Promise<Response>
  now: () => Date
  newId: () => string
  currentPath: () => string | null
}

export type BrowserTracker = {
  track(name: string, props?: Record<string, unknown>): void
  flush(): Promise<void>
  flushOnLeave(): void
  start(): void
  stop(): void
}

const STORAGE_KEY = 'analytics:queue'
const SEND_LIMIT = 20 // the endpoint accepts at most 20 per request

export function createBrowserTracker(options: TrackerOptions = {}, deps: TrackerDeps = browserDeps()): BrowserTracker {
  const { endpoint = '/api/analytics', flushIntervalMs = 5000, maxBatch = 10, maxQueue = 100 } = options
  let queue: QueuedEvent[] = []
  let sending = false
  let timer: ReturnType<typeof setInterval> | undefined
  let started = false

  const save = () => {
    try {
      deps.storage.setItem(STORAGE_KEY, JSON.stringify(queue))
    } catch {
      // storage blocked (private mode): the queue lives in memory only
    }
  }

  const load = () => {
    try {
      const stored = JSON.parse(deps.storage.getItem(STORAGE_KEY) ?? '[]')
      if (Array.isArray(stored)) queue = [...stored, ...queue].slice(-maxQueue)
    } catch {
      // corrupt or blocked: start empty
    }
  }

  const ensureIds = () => {
    if (!deps.cookies.get(ANONYMOUS_COOKIE)) deps.cookies.set(ANONYMOUS_COOKIE, deps.newId(), ANONYMOUS_MAX_AGE_S)
    // renewed on every event, so it ends after 30 minutes without activity
    deps.cookies.set(SESSION_COOKIE, deps.cookies.get(SESSION_COOKIE) ?? deps.newId(), SESSION_MAX_AGE_S)
  }

  const remove = (sent: QueuedEvent[]) => {
    const ids = new Set(sent.map((e) => e.id))
    queue = queue.filter((e) => !ids.has(e.id))
    save()
  }

  async function flush(): Promise<void> {
    if (sending || queue.length === 0) return
    sending = true
    const batch = queue.slice(0, SEND_LIMIT)
    try {
      const res = await deps.fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: batch }),
        keepalive: true,
      })
      // 4xx would fail the same way again, so drop; 5xx: keep and retry later
      if (res.status < 500) remove(batch)
    } catch {
      // offline: keep for the next try
    } finally {
      sending = false
    }
  }

  function flushOnLeave(): void {
    if (queue.length === 0) return
    const batch = queue.slice(0, SEND_LIMIT)
    let accepted = false
    try {
      accepted = deps.beacon(endpoint, JSON.stringify({ events: batch }))
    } catch {
      // keep for the next page load
    }
    if (accepted) remove(batch)
  }

  const onHidden = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') flushOnLeave()
  }

  return {
    track(name, props = {}) {
      ensureIds()
      queue.push({ id: deps.newId(), name, props, occurredAt: deps.now().toISOString(), path: deps.currentPath() })
      if (queue.length > maxQueue) queue = queue.slice(-maxQueue)
      save()
      if (queue.length >= maxBatch) void flush()
    },
    flush,
    flushOnLeave,
    start() {
      if (started) return
      started = true
      load()
      timer = setInterval(() => void flush(), flushIntervalMs)
      if (typeof window !== 'undefined') {
        document.addEventListener('visibilitychange', onHidden)
        window.addEventListener('pagehide', flushOnLeave)
      }
    },
    stop() {
      started = false
      clearInterval(timer)
      if (typeof window !== 'undefined') {
        document.removeEventListener('visibilitychange', onHidden)
        window.removeEventListener('pagehide', flushOnLeave)
      }
    },
  }
}

// The real browser; a no-op outside one (server rendering)
function browserDeps(): TrackerDeps {
  const inBrowser = typeof window !== 'undefined'
  return {
    storage: inBrowser ? window.localStorage : { getItem: () => null, setItem: () => {} },
    cookies: {
      get(name) {
        if (!inBrowser) return null
        const match = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))
        return match ? decodeURIComponent(match.slice(name.length + 1)) : null
      },
      set(name, value, maxAgeS) {
        if (!inBrowser) return
        const secure = location.protocol === 'https:' ? '; secure' : ''
        document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeS}; samesite=lax${secure}`
      },
    },
    beacon: (url, body) => (inBrowser && navigator.sendBeacon ? navigator.sendBeacon(url, body) : false),
    fetch: (url, init) => (inBrowser ? fetch(url, init) : Promise.reject(new Error('not in a browser'))),
    now: () => new Date(),
    newId: () => crypto.randomUUID(),
    currentPath: () => (inBrowser ? location.pathname : null),
  }
}

// One tracker per tab
let shared: BrowserTracker | undefined
export function getBrowserTracker(options?: TrackerOptions): BrowserTracker {
  shared ??= createBrowserTracker(options)
  return shared
}

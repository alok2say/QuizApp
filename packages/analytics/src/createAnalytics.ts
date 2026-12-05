import type { z } from 'zod'
import type { AnalyticsEvent, Destination, ErrorInfo, EventContext, EventDefinitions, OnError } from './types'

export type CreateAnalyticsOptions<E extends EventDefinitions> = {
  app: string
  events: E
  destinations: Destination[]
  // default: on, unless ANALYTICS_ENABLED is false / 0 / off / no
  enabled?: boolean
  // default: true outside production. Strict = a malformed event throws.
  strict?: boolean
  // default: console.warn. Never reaches the caller, even if it throws.
  onError?: OnError
  // per destination attempt; default 2000
  timeoutMs?: number
  // extra attempts per destination after a failure; default 1
  retries?: number
  // for tests
  now?: () => Date
  newId?: () => string
}

export type Analytics<E extends EventDefinitions> = {
  track<N extends keyof E & string>(name: N, props: z.input<E[N]>, context?: EventContext): Promise<void>
  // link a visitor's anonymous id to the user they turned out to be; never throws
  identify(anonymousId: string | null | undefined, userId: string | null | undefined): Promise<void>
}

const env = (key: string): string | undefined =>
  typeof process !== 'undefined' ? process.env?.[key] : undefined

function enabledFromEnv(): boolean {
  const value = env('ANALYTICS_ENABLED')?.trim().toLowerCase()
  return !['false', '0', 'off', 'no'].includes(value ?? '')
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const defaultOnError: OnError = (error, info) => console.warn(`[analytics] ${error.message}`, info)

function withTimeout(promise: Promise<void>, ms: number, label: string): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms} ms`)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

export function createAnalytics<E extends EventDefinitions>(options: CreateAnalyticsOptions<E>): Analytics<E> {
  const {
    app,
    events,
    destinations,
    enabled = enabledFromEnv(),
    strict = env('NODE_ENV') !== 'production',
    onError = defaultOnError,
    timeoutMs = 2000,
    retries = 1,
    now = () => new Date(),
    newId = () => crypto.randomUUID(),
  } = options

  const report: OnError = (error, info) => {
    try {
      onError(error, info)
    } catch {
      // a broken logger must not break the app
    }
  }

  // malformed: throw when strict, otherwise report and drop
  function reject(message: string, name: string): void {
    const error = new Error(message)
    if (strict) throw error
    report(error, { name })
  }

  // one destination call with retry + timeout; failures are reported, never thrown
  async function attempt(destination: Destination, run: () => Promise<void>, info: ErrorInfo): Promise<void> {
    let lastError: unknown
    for (let i = 0; i <= retries; i++) {
      try {
        await withTimeout(run(), timeoutMs, `destination "${destination.name}"`)
        return
      } catch (error) {
        lastError = error
      }
    }
    const message = lastError instanceof Error ? lastError.message : String(lastError)
    report(new Error(`destination "${destination.name}" failed: ${message}`), { destination: destination.name, ...info })
  }

  return {
    async track(name, props, context = {}) {
      if (!enabled) return

      const schema = Object.hasOwn(events, name) ? events[name] : undefined
      if (!schema) return reject(`Unknown event "${name}". Add it to defineEvents first.`, name)

      const parsed = schema.safeParse(props)
      if (!parsed.success) {
        const issues = parsed.error.issues.map((i) => `${i.path.join('.') || '(props)'}: ${i.message}`).join('; ')
        return reject(`Event "${name}" has wrong details: ${issues}`, name)
      }

      const event: AnalyticsEvent = {
        id: context.id && UUID.test(context.id) ? context.id : newId(),
        app,
        name,
        userId: context.userId ?? null,
        anonymousId: context.anonymousId ?? null,
        sessionId: context.sessionId ?? null,
        occurredAt: context.occurredAt ?? now(),
        path: context.path ?? null,
        device: context.device ?? null,
        props: parsed.data as Record<string, unknown>,
      }

      await Promise.all(destinations.map((d) => attempt(d, () => d.send([event]), { event })))
    },

    async identify(anonymousId, userId) {
      if (!enabled || !anonymousId || !userId) return
      const link = { app, anonymousId, userId }
      await Promise.all(
        destinations.filter((d) => d.identify).map((d) => attempt(d, () => d.identify!(link), {})),
      )
    },
  }
}

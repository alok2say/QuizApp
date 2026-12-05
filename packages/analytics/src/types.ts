import type { z } from 'zod'

export type Device = 'mobile' | 'desktop' | 'tablet'

// One stored event: the envelope the package fills in, plus the event's own props
export type AnalyticsEvent = {
  id: string
  app: string
  name: string
  userId: string | null
  anonymousId: string | null
  sessionId: string | null
  occurredAt: Date
  path: string | null
  device: Device | null
  props: Record<string, unknown>
}

// Who and where, supplied by the caller (all optional)
export type EventContext = {
  userId?: string | null
  anonymousId?: string | null
  sessionId?: string | null
  path?: string | null
  device?: Device | null
  // forwarded events (e.g. from the browser) keep their own id and time,
  // so a resend is stored once. An id that is not a UUID is replaced.
  id?: string
  occurredAt?: Date
}

// Anything that can store or forward events. Takes a list so a destination
// can batch; send may be called again with the same events (same ids) on retry.
export type Destination = {
  name: string
  send(events: AnalyticsEvent[]): Promise<void>
  // optional: store "this anonymous visitor is this user" (sign-up, login)
  identify?(link: IdentityLink): Promise<void>
}

export type IdentityLink = { app: string; anonymousId: string; userId: string }

export type EventDefinitions = Record<string, z.ZodObject>

export type ErrorInfo = { destination?: string; event?: AnalyticsEvent; name?: string }
export type OnError = (error: Error, info: ErrorInfo) => void

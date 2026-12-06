import type { z } from 'zod'
import type { EventDefinitions } from './types'

// definitions the browser endpoint may accept; everything else is server-only
const browserAllowed = new WeakSet<object>()

// Mark an event the browser may send (page views, clicks). Server-only events
// (quiz_submitted, login_succeeded, …) must not be wrapped, so a browser can't fake them.
export function browserEvent<T extends z.ZodObject>(schema: T): T {
  browserAllowed.add(schema)
  return schema
}

export function isBrowserEvent(events: EventDefinitions, name: string): boolean {
  return Object.hasOwn(events, name) && browserAllowed.has(events[name])
}

// thing_action: lower-case words joined by single underscores, at least two
// words; a trailing version word like _v2 is allowed
const NAME = /^[a-z]+(_[a-z]+)+(_v\d+)?$/

// An app's full list of events and the details each one carries
export function defineEvents<const E extends EventDefinitions>(events: E): E {
  for (const name of Object.keys(events)) {
    if (!NAME.test(name)) {
      throw new Error(`Event name "${name}" must be snake_case thing_action, e.g. quiz_submitted`)
    }
  }
  return events
}

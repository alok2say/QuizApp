import type { EventDefinitions } from './types'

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

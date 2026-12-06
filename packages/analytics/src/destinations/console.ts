import type { Destination } from '../types'

// For local development: one readable line per event
export function consoleDestination({ log = console.log }: { log?: (line: string) => void } = {}): Destination {
  return {
    name: 'console',
    async send(events) {
      for (const e of events) {
        log(`[analytics] ${e.occurredAt.toISOString()} ${e.app} ${e.name} user=${e.userId ?? '-'} ${JSON.stringify(e.props)}`)
      }
    },
  }
}

// @alok2say/analytics — public entry point.
// Everything an app may use is exported from here; nothing else is public.
export const PACKAGE_NAME = '@alok2say/analytics'

// Re-exported so apps define events with the same zod the package checks with
export { z } from 'zod'
export { browserEvent, defineEvents, isBrowserEvent } from './defineEvents'
export { createAnalytics, type Analytics, type CreateAnalyticsOptions } from './createAnalytics'
export { consoleDestination } from './destinations/console'
export { postgresDestination } from './destinations/postgres.ts'
export { createPool, resolveConnectionString } from './postgres/pool.ts'
export { runMigrations } from './postgres/migrate.ts'
export { MIGRATIONS, type Migration } from './postgres/migrations.ts'
export {
  createAnalyticsReader,
  type AnalyticsHealth,
  type AnalyticsReader,
  type PlatformStats,
  type Window,
  type UserEvent,
  type UserEventsOptions,
  type UserSummary,
} from './postgres/reader.ts'
export type { AnalyticsEvent, Destination, Device, EventContext, EventDefinitions, ErrorInfo, IdentityLink, OnError } from './types'

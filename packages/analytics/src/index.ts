// @alok2say/analytics — public entry point.
// Everything an app may use is exported from here; nothing else is public.
export const PACKAGE_NAME = '@alok2say/analytics'

// Re-exported so apps define events with the same zod the package checks with
export { z } from 'zod'
export { defineEvents } from './defineEvents'
export { createAnalytics, type Analytics, type CreateAnalyticsOptions } from './createAnalytics'
export { consoleDestination } from './destinations/console'
export type { AnalyticsEvent, Destination, Device, EventContext, EventDefinitions, ErrorInfo, OnError } from './types'

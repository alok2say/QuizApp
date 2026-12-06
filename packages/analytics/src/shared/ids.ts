// First-party cookies, set by the browser tracker and read on the server.
// Random ids linked to nothing personal.
export const ANONYMOUS_COOKIE = 'an_aid' // one per browser, kept a year
export const SESSION_COOKIE = 'an_sid' // renewed while active, ends after 30 min idle
export const ANONYMOUS_MAX_AGE_S = 60 * 60 * 24 * 365
export const SESSION_MAX_AGE_S = 30 * 60

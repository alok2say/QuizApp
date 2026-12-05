import type { Device } from '../types.ts'

// Only the device kind is kept, never the user-agent string itself
export function deviceFromUserAgent(ua: string | null | undefined): Device | null {
  if (!ua) return null
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet'
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'mobile'
  return 'desktop'
}

const MAX_PATH = 512

// The path only: query strings and fragments can carry personal or sensitive values
export function stripQuery(value: string | null | undefined): string | null {
  if (!value) return null
  let url: URL
  try {
    url = new URL(value, 'http://placeholder.invalid')
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  return url.pathname.slice(0, MAX_PATH)
}

export function readCookie(header: string | null | undefined, name: string): string | null {
  if (!header) return null
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return decodeURIComponent(rest.join('='))
  }
  return null
}

// visitor / session / event ids from the browser: short and id-like, or nothing
export function cleanId(value: unknown): string | null {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value) ? value : null
}

const FUTURE_MS = 5 * 60 * 1000
const PAST_MS = 7 * 24 * 60 * 60 * 1000

// A browser's clock can be wrong: keep its time only if believable
export function clampTime(value: unknown, now: Date): Date {
  if (typeof value !== 'string') return now
  const at = new Date(value)
  const t = at.getTime()
  if (Number.isNaN(t) || t > now.getTime() + FUTURE_MS || t < now.getTime() - PAST_MS) return now
  return at
}

import { describe, expect, test } from 'vitest'
import { clampTime, cleanId, deviceFromUserAgent, readCookie, stripQuery } from './request.ts'

describe('deviceFromUserAgent', () => {
  test.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148', 'mobile'],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit Chrome/120 Mobile Safari/537.36', 'mobile'],
    ['Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 'tablet'],
    ['Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit Chrome/120 Safari/537.36', 'tablet'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit Safari/605.1.15', 'desktop'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120', 'desktop'],
  ])('%s → %s', (ua, device) => expect(deviceFromUserAgent(ua)).toBe(device))

  test('no user agent: unknown', () => expect(deviceFromUserAgent(null)).toBeNull())
})

describe('stripQuery', () => {
  test('keeps only the path', () => {
    expect(stripQuery('/login?callbackUrl=%2Fquizzes')).toBe('/login')
    expect(stripQuery('/library/doc#page=3')).toBe('/library/doc')
    expect(stripQuery('https://x.com/a?b=1')).toBe('/a')
  })
  test('not a path: dropped', () => {
    expect(stripQuery('javascript:alert(1)')).toBeNull()
    expect(stripQuery('')).toBeNull()
    expect(stripQuery(undefined)).toBeNull()
  })
  test('very long paths are cut to 512 characters', () => {
    expect(stripQuery('/' + 'a'.repeat(1000))?.length).toBe(512)
  })
})

describe('readCookie', () => {
  test('finds one cookie in the header', () => {
    expect(readCookie('a=1; an_aid=abc-123; b=2', 'an_aid')).toBe('abc-123')
    expect(readCookie('a=1', 'an_aid')).toBeNull()
    expect(readCookie(null, 'an_aid')).toBeNull()
  })
})

describe('cleanId', () => {
  test('accepts short id-like values only', () => {
    expect(cleanId('5b0e8f2a-3c1d-4e5f-9a7b-1c2d3e4f5a6b')).toBe('5b0e8f2a-3c1d-4e5f-9a7b-1c2d3e4f5a6b')
    expect(cleanId('<script>')).toBeNull()
    expect(cleanId('a'.repeat(65))).toBeNull()
    expect(cleanId(42)).toBeNull()
  })
})

describe('clampTime', () => {
  const now = new Date('2026-12-05T10:00:00Z')
  test('a believable browser time is kept', () => {
    expect(clampTime('2026-12-05T09:58:00Z', now)).toEqual(new Date('2026-12-05T09:58:00Z'))
  })
  test('in the future (beyond 5 min), over 7 days old, or not a date: the server time is used', () => {
    expect(clampTime('2026-12-05T10:10:00Z', now)).toEqual(now)
    expect(clampTime('2026-11-01T10:00:00Z', now)).toEqual(now)
    expect(clampTime('yesterday', now)).toEqual(now)
    expect(clampTime(undefined, now)).toEqual(now)
  })
})
